"""Sender: how the engine talks to lights.

Owns Light Manager's contexts (`ours`: the last 500 context ids, so our own state reports are recognised), the
expectations (`expect`: what each light should report after a command, with a grace deadline), the last brightness
sent to each light (`level`), and the batched, light-group-aware `light.turn_on` / `turn_off` calls.

Every call is a tracked blocking call in its own task (the caller never waits): the network health monitor
(`health`, network_health.py) gets its time and error, and each light's confirmation is awaited. Calls are split
per network. Changing-scene steps go through `send_dynamic`: sent at once while their network is healthy; while it
is throttled they wait in a per-light slot (a newer step replaces a waiting one) that `drain` sends at the
network's throttle rate, only while earlier commands have come back. A held step is re-checked (`DynStep.valid`),
gets its expectation and a fade shortened by its lateness (a late Flicker step is dropped) only when it goes out.
Any other command to a light drops its waiting step.
"""

from __future__ import annotations

from collections import deque
from collections.abc import Callable, Iterable
from dataclasses import dataclass
import logging
import time
from typing import Any

from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE
from homeassistant.core import CALLBACK_TYPE, Context, HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError, ServiceNotFound
from homeassistant.helpers.event import async_call_later

from .light_groups import group_members
from .light_logic import buckets, expectation, targets
from .network_health import HealthMonitor, error_kind

_LOGGER = logging.getLogger(__name__)


@dataclass
class DynStep:
    """A changing-scene step: whose it is, what kind, when it was due, and the re-check made when it goes out."""

    room_id: str
    scene_id: str
    kind: str  # "colour" | "breathe" | "flicker"
    due: float  # monotonic
    valid: Callable[[str], bool]  # still wanted for this light (dyn_gen, room on, light not changed by hand)

    @property
    def key(self) -> tuple[str, str]:
        return (self.room_id, self.scene_id)


class Sender:
    def __init__(self, hass: HomeAssistant, keep: int = 500, health: HealthMonitor | None = None) -> None:
        self.hass = hass
        self._ours: deque[str] = deque(maxlen=keep)  # our recent context ids, oldest first
        self._ours_set: set[str] = set()  # the same ids, for quick lookups
        self.expect: dict[str, dict[str, Any]] = {}
        self.level: dict[str, int] = {}  # last brightness % sent to each light
        self.health = health or HealthMonitor()
        # whether a light's state already shows an expectation (then no report will come); set by the engine
        self.matches: Callable[[State, dict[str, Any]], bool] | None = None
        # throttled networks: network id -> {light: (params, transition, step)} waiting, oldest first
        self._slots: dict[str, dict[str, tuple[dict[str, Any], float | None, DynStep]]] = {}
        self._drain_unsub: dict[str, CALLBACK_TYPE] = {}
        self._next_at: dict[str, float] = {}  # network id -> earliest next throttled send (monotonic)
        self.stopped = False

    # ------------------------------------------------------------------ contexts
    def ctx(self) -> Context:
        """A new Light Manager context (remembered as ours)."""
        ctx = Context()
        if len(self._ours) == self._ours.maxlen:
            self._ours_set.discard(self._ours[0])
        self._ours.append(ctx.id)
        self._ours_set.add(ctx.id)
        return ctx

    def is_ours(self, ctx: Context) -> bool:
        return ctx.id in self._ours_set or (ctx.parent_id is not None and ctx.parent_id in self._ours_set)

    # ------------------------------------------------------------------ expectations
    def expect_set(self, entity_id: str, params: dict[str, Any] | None, transition: float | None) -> None:
        """Record what a light should report after this command (None = off) and the level sent."""
        if params is not None and params.get("brightness_pct") is not None:
            self.level[entity_id] = params["brightness_pct"]
        self.expect[entity_id] = expectation(params, transition, time.monotonic())

    def expect_any(self, entity_id: str, seconds: float) -> None:
        """Accept any report from the light for `seconds` (relays, Hue/HA scenes, undo)."""
        self.expect[entity_id] = {"until": time.monotonic() + seconds}

    def prune(self, lights: set[str]) -> None:
        """Forget lights no longer managed (expectations still running are kept)."""
        now = time.monotonic()
        self.expect = {e: x for e, x in self.expect.items() if e in lights or x["until"] > now}
        self.level = {e: v for e, v in self.level.items() if e in lights}

    # ------------------------------------------------------------------ sending
    def group_candidates(self) -> list[tuple[str, frozenset[str]]]:
        """Light groups (Hue, ZHA and HA light groups) with their members, largest first."""
        out = []
        for st in self.hass.states.async_all("light"):
            members = group_members(st)
            if len(members) > 1:
                out.append((st.entity_id, members))
        return sorted(out, key=lambda x: -len(x[1]))

    def _batch_targets(self) -> Callable[[list[str]], list[str]]:
        """Discover groups at most once per send, and only for a batch that can use one."""
        groups = None

        def resolve(ids: list[str]) -> list[str]:
            nonlocal groups
            if len(ids) == 1:
                return ids
            if groups is None:
                groups = self.group_candidates()
            return targets(ids, groups)

        return resolve

    def _by_net(self, items: Iterable[tuple[str, Any]]) -> dict[str, list[tuple[str, Any]]]:
        out: dict[str, list[tuple[str, Any]]] = {}
        for item in items:
            out.setdefault(self.health.net_id(item[0]), []).append(item)
        return out

    def _drop_waiting(self, entity_ids: Iterable[str]) -> None:
        """Another command to these lights wins over a changing-scene step still waiting for them."""
        if not self._slots:
            return
        for e in entity_ids:
            if (slots := self._slots.get(self.health.net_id(e))) is not None:
                slots.pop(e, None)

    async def send_on(self, items: Iterable[tuple[str, dict[str, Any]]], transition: float | None, ctx: Context) -> None:
        """One light.turn_on per network and distinct set of parameters; groups used where all their members get it.
        Never held back (scene applies, cards, controls, plan changes); the caller doesn't wait for the call."""
        items = list(items)
        self._drop_waiting(e for e, _ in items)
        resolve = self._batch_targets()
        for nid, net_items in self._by_net(items).items():
            for params, entity_ids in buckets(net_items):
                data: dict[str, Any] = {"entity_id": resolve(entity_ids), **params}
                if transition:
                    data["transition"] = transition
                # A group service context confirms dispatch, not each lamp's level.
                for member in set(entity_ids).difference(data["entity_id"]):
                    exp = self.expect.get(member)
                    if exp and exp.get("bri") is not None and self.hass.states.is_state(member, STATE_OFF):
                        exp["group_start"] = True
                self._fire("turn_on", data, ctx, nid, entity_ids, None)

    async def send_off(self, entity_ids: list[str], transition: float | None, ctx: Context) -> None:
        if not entity_ids:
            return
        self._drop_waiting(entity_ids)
        resolve = self._batch_targets()
        for nid, net_items in self._by_net((e, None) for e in entity_ids).items():
            ids = [e for e, _ in net_items]
            data: dict[str, Any] = {"entity_id": resolve(ids)}
            if transition:
                data["transition"] = transition
            self._fire("turn_off", data, ctx, nid, ids, None)

    def send_dynamic(self, items: Iterable[tuple[str, dict[str, Any]]], transition: float | None, step: DynStep) -> None:
        """A changing-scene step: at once on a healthy network (expectations set here), else into the network's
        per-light slots (newest look only), sent by `drain` at the throttle rate."""
        now = time.monotonic()
        resolve = self._batch_targets()
        for nid, net_items in self._by_net(items).items():
            if self.health.throttled(nid):
                slots = self._slots.setdefault(nid, {})
                for e, params in net_items:
                    if e in slots:
                        self.health.backlog(nid, now)
                    slots[e] = (params, transition, step)
                self._arm(nid, max(0.0, self._next_at.get(nid, 0.0) - now))
                continue
            for e, params in net_items:
                self.expect_set(e, params, transition)
            for params, entity_ids in buckets(net_items):
                data: dict[str, Any] = {"entity_id": resolve(entity_ids), **params}
                if transition:
                    data["transition"] = transition
                self._fire("turn_on", data, self.ctx(), nid, entity_ids, step.key)

    # ------------------------------------------------------------------ throttled networks
    def _arm(self, nid: str, delay: float) -> None:
        if nid in self._drain_unsub or self.stopped:
            return

        @callback
        def fire(_: Any) -> None:
            self._drain_unsub.pop(nid, None)
            self.drain(nid)

        self._drain_unsub[nid] = async_call_later(self.hass, delay, fire)

    @staticmethod
    def _ready(entity_id: str, params: dict[str, Any], transition: float | None, step: DynStep,
               now: float) -> tuple[dict[str, Any], float | None] | None:
        """A waiting step as it should go out now: None if no longer wanted or a late flicker; a colour or Breathe
        step's fade is shortened by its lateness so it lands on time."""
        if not step.valid(entity_id):
            return None
        late = max(0.0, now - step.due)
        if step.kind == "flicker":
            return None if late > max(0.2, (transition or 0) * 0.5) else (params, transition)
        if late > 0.05 and transition:
            transition = round(max(0.0, transition - late), 2)
        return params, transition

    def drain(self, nid: str, now: float | None = None) -> None:
        """Send the oldest waiting step of a throttled network (with any others showing the same look, in one call),
        if earlier commands have come back; then wait 1/rate. A network no longer throttled sends all it holds."""
        slots = self._slots.get(nid)
        if not slots or self.stopped:
            return
        now = time.monotonic() if now is None else now
        rate = self.health.throttle_rate(nid)
        if rate is not None and self.health.busy(nid, now):
            self.health.backlog(nid, now)
            self._arm(nid, min(0.25, 1 / rate))
            return
        resolve = self._batch_targets()
        while slots:
            first = next(iter(slots))
            params, transition, step = slots.pop(first)
            ready = self._ready(first, params, transition, step, now)
            if ready is None:
                continue
            params, transition = ready
            batch = [first]
            for other, (p2, t2, s2) in list(slots.items()):
                if p2 == params and s2.kind == step.kind and (r := self._ready(other, p2, t2, s2, now)) and r[1] == transition:
                    batch.append(other)
                    del slots[other]
            for e in batch:
                self.expect_set(e, params, transition)
            data: dict[str, Any] = {"entity_id": resolve(batch), **params}
            if transition:
                data["transition"] = transition
            self._fire("turn_on", data, self.ctx(), nid, batch, step.key)
            if rate is not None:
                break
        if rate is None:
            self._next_at.pop(nid, None)
            return
        self._next_at[nid] = now + 1 / rate
        if slots:
            self.health.backlog(nid, now)
            self._arm(nid, 1 / rate)

    def stop(self) -> None:
        """Unload: cancel the drain timers and forget waiting steps."""
        self.stopped = True
        for cancel in self._drain_unsub.values():
            cancel()
        self._drain_unsub.clear()
        self._slots.clear()

    def waiting(self, nid: str) -> int:
        return len(self._slots.get(nid) or {})

    # ------------------------------------------------------------------ tracked calls
    def _track(self, entity_id: str, nid: str, now: float, dynamic: bool) -> None:
        """Wait for the light's report, unless it already shows what we sent (HA reports nothing then)."""
        exp = self.expect.get(entity_id)
        if exp is None or "fade_end" not in exp:
            return
        st = self.hass.states.get(entity_id)
        if st is None or st.state == STATE_UNAVAILABLE:
            return
        if exp.get("off"):
            if st.state == STATE_OFF:
                return
        elif st.state == STATE_ON and self.matches is not None and self.matches(st, exp):
            return
        self.health.expect(entity_id, nid, now, exp["until"], dynamic)

    def _fire(self, service: str, data: dict[str, Any], ctx: Context, nid: str, entity_ids: list[str], key: Any) -> None:
        now = time.monotonic()
        self.health.sent(nid, now, key, entity_ids)
        for e in entity_ids:
            self._track(e, nid, now, key is not None)
        self.hass.async_create_task(self._call(service, data, ctx, nid, key is not None, now), eager_start=True)

    async def _call(self, service: str, data: dict[str, Any], ctx: Context, nid: str, dynamic: bool, start: float) -> None:
        """A blocking light call, timed; its error (if any) goes to the health monitor instead of the log's
        "Error executing service" (ordinary commands still log a warning)."""
        kind: str | None = None
        self.health.call_started(nid)
        try:
            await self.hass.services.async_call("light", service, data, blocking=True, context=ctx)
        except ServiceNotFound:
            _LOGGER.debug("light.%s is not available", service)
        except HomeAssistantError as err:
            kind = error_kind(str(err))
            (_LOGGER.debug if dynamic else _LOGGER.warning)("light.%s for %s failed: %s", service, data.get("entity_id"), err)
        except Exception:  # noqa: BLE001 - a broken light integration must not break the engine
            kind = "other"
            _LOGGER.exception("light.%s for %s failed", service, data.get("entity_id"))
        finally:
            end = time.monotonic()
            self.health.call_done(nid, end, end - start, kind, dynamic)
