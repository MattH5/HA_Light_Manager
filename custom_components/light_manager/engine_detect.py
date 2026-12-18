"""Recognising changes made outside Light Manager: our own commands vs. HA calls, the Hue app, remotes and power returns.

Our commands carry a Light Manager context and leave an expectation (engine._expect): any report is tolerated during
the fade plus a short settle, then only matching ones until the grace deadline; anything else
that changes a light marks it external until it is off or handed back. Plain switch-ons get the room's scene (or are
left, per the switch_on_* settings); switch-ons with no HA call wait for the light to settle first.

Mixed into LightManagerEngine (engine.py): it uses the engine's state (hass, store, runtime, external, ...)
and helpers.
"""

from __future__ import annotations

import colorsys
from datetime import datetime
import logging
import time
from typing import Any

from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Context, Event, State, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.helpers.entity_component import async_update_entity
from homeassistant.helpers.event import async_call_later

from .engine_commands import RoomCommand
from .engine_shared import (
    COLOR_MODES_RGB,
    PLAIN_CALL_KEYS,
    CALL_MEMORY_SECONDS,
    HOLD_UNTIL_OFF,
    HOLD_RELEASED,
    RoomRuntime,
)
from .external import REF

_LOGGER = logging.getLogger(__name__)


def _hue_of(rgb: list[int]) -> float:
    """Hue (0-360 degrees) of an RGB colour."""
    h, _, _ = colorsys.rgb_to_hsv(*(c / 255 for c in rgb))
    return h * 360


class OutsideChangesMixin:
    """Light state handling: external detection, settling switch-ons and power returns."""

    # ------------------------------------------------------------------ external change detection
    def _in_grace(self, exp: dict[str, Any] | None, ctx: Context, ours: bool) -> bool:
        """Whether a report not carrying our context is tolerated whatever it shows: while our command's fade runs
        plus a short settle (for "accept anything" expectations: until their deadline). An outside HA call's report
        after the fade is never covered."""
        if exp is None:
            return False
        now = time.monotonic()
        if now >= min(exp.get("settle", exp["until"]), exp["until"]):
            return False
        return not ("fade_end" in exp and now >= exp["fade_end"] and not ours and ctx.id in self._calls)

    def _matches_expected(self, state: State, exp: dict[str, Any] | None) -> bool:
        if not exp or exp.get("off"):
            return False
        attrs = state.attributes
        if exp.get("bri") is not None and attrs.get("brightness") is not None:
            if abs(round(attrs["brightness"] / 2.55) - exp["bri"]) > 8:
                return False
        mode = attrs.get("color_mode")
        if exp.get("kelvin") and mode == "color_temp" and attrs.get("color_temp_kelvin"):
            if abs(attrs["color_temp_kelvin"] - exp["kelvin"]) > 250:
                return False
        if exp.get("rgb"):
            if mode == "color_temp":
                return False
            hs = attrs.get("hs_color")
            if hs:
                _, sat, _ = colorsys.rgb_to_hsv(*(c / 255 for c in exp["rgb"]))
                if sat < 0.3:
                    # Near-white colours: hue is unstable, compare saturation instead.
                    if abs(hs[1] - sat * 100) > 20:
                        return False
                else:
                    diff = abs(hs[0] - _hue_of(exp["rgb"])) % 360
                    if min(diff, 360 - diff) > 25:
                        return False
        if exp.get("kelvin") and mode in COLOR_MODES_RGB and "color_temp" in (attrs.get("supported_color_modes") or []):
            return False
        return True

    def _check_group_member(self, command: RoomCommand, entity_id: str, exp: dict[str, Any]) -> None:
        """Ask HA once for a missing report. A push-only bridge may still return its cache."""
        async def refresh() -> None:
            if (self._command_current(command) and self._expect.get(entity_id) is exp
                    and entity_id in self.health.pending and entity_id not in self.external
                    and entity_id in self.room_lights(command.room_id)
                    and not exp.get("cancelled") and time.monotonic() < exp["until"]):
                try:
                    await async_update_entity(self.hass, entity_id)
                except Exception:  # A failed read must never cause a write.
                    _LOGGER.debug("Group member refresh unavailable")

        self._later(max(0, exp["settle"] - time.monotonic()), lambda: self._spawn(refresh()))

    def _held_state_update(self, old: State | None, new: State) -> bool:
        """An already-on held lamp can fill in missing attributes after HA restores it."""
        ctx = new.context
        if (old is None or old.state != STATE_ON or ctx.user_id or ctx.id in self._calls
                or ctx.parent_id in self._calls or self._hue_recalled_for(new.entity_id)):
            return False
        if not any(rt.override_scene_id and rt.hold == HOLD_UNTIL_OFF
                   for rid in self.rooms_of(new.entity_id, enabled_only=True) if (rt := self.runtime.get(rid))):
            return False
        return all(old.attributes[k] == new.attributes[k]
                   for k in ("brightness", "color_mode", "color_temp_kelvin", "hs_color",
                             "rgb_color", "rgbw_color", "rgbww_color", "xy_color", "effect")
                   if old.attributes.get(k) is not None and new.attributes.get(k) is not None)

    @callback
    def _schedule_power_return(self, entity_id: str) -> None:
        """A bulb came back (power cut / wall switch): put it back to its room's scene."""

        @callback
        def restore() -> None:
            if self._expect.get(entity_id) is not previous:
                return
            st = self.hass.states.get(entity_id)
            if not st or st.state != STATE_ON or entity_id in self.external:
                return
            for rid in self.rooms_of(entity_id, enabled_only=True)[:1]:
                rt = self.runtime.setdefault(rid, RoomRuntime())
                scene_id = rt.last_scene_id or self.current_scene_id(rid)
                self._spawn(self.async_apply_scene(rid, scene_id, transition=0, lights=[entity_id], skip_relays=True))

        previous = self._expect.get(entity_id)
        self._later(3, restore)

    @callback
    def _on_call_service(self, event: Event) -> None:
        """Remember recent calls by context, and whether they only switch on/toggle."""
        data = event.data
        service_data = data.get("service_data") or {}
        plain = (
            data.get("domain") in ("light", "homeassistant")
            and data.get("service") in ("turn_on", "toggle")
            and set(service_data) <= PLAIN_CALL_KEYS
        )
        now = time.monotonic()
        if len(self._calls) > 200:
            self._calls = {k: v for k, v in self._calls.items() if now - v[0] < CALL_MEMORY_SECONDS}
        self._calls[event.context.id] = (now, plain)

    def _turn_on_kind(self, ctx: Context, entity_id: str, new: State) -> str:
        """How a light that someone else turned on should be treated: "plain" or "changed", or "settle" when no
        HA call explains it (Hue app, bridge-bound remote): then wait for the light to settle before deciding.

        A call seen on HA's bus decides it (plain turn_on/toggle vs. brightness/colour/scene).
        For changes made outside HA (Hue app, remotes bound to bulbs) compare with how the light
        looked when it went off: the same look means it was simply switched back on.
        """
        now = time.monotonic()
        for cid in (ctx.id, ctx.parent_id):
            call = self._calls.get(cid or "")
            if call and now - call[0] < CALL_MEMORY_SECONDS:
                return "plain" if call[1] else "changed"
        return "settle"

    def _same_as_off(self, entity_id: str, new: State) -> bool:
        """The light looks the way it did when it went off (a plain switch-on)."""
        before = self._last_off.get(entity_id)
        if before is None:
            return False
        attrs = new.attributes
        same_bri = abs((attrs.get("brightness") or 0) - (before.get("brightness") or 0)) <= 8
        same_ct = abs((attrs.get("color_temp_kelvin") or 0) - (before.get("color_temp_kelvin") or 0)) <= 150
        hs_new, hs_old = attrs.get("hs_color"), before.get("hs_color")
        same_hs = hs_new is None or hs_old is None or (abs(hs_new[0] - hs_old[0]) <= 15 and abs(hs_new[1] - hs_old[1]) <= 15)
        return same_bri and same_ct and same_hs

    def _save_last_off(self) -> None:
        """Keep the off looks across restarts (lights no longer in a room are dropped); saved 10 s after the last off."""
        lights = {e for rid in self.store.items("rooms") for e in self.room_lights(rid)}
        self.store.cache["last_off"] = {e: v for e, v in self._last_off.items() if e in lights}
        self.store.async_delay_save_cache(10)

    # ------------------------------------------------------------------ Hue app scenes, settling turn-ons
    def _area_of(self, entity_id: str) -> str | None:
        entry = er.async_get(self.hass).async_get(entity_id)
        if entry is None:
            return None
        if entry.area_id:
            return entry.area_id
        dev = dr.async_get(self.hass).async_get(entry.device_id) if entry.device_id else None
        return dev.area_id if dev else None

    @callback
    def _on_hue_recall(self, event: Event) -> None:
        """A Hue scene entity or a Hue room/zone scene select changed: a Hue scene was recalled in that area. Any
        scene entity's state change is a recall: rooms where it's starred capture its colours."""
        entity_id = event.data["entity_id"]
        new = event.data.get("new_state")
        old = event.data.get("old_state")
        if (entity_id.startswith("scene.") and new is not None and old is not None and new.state != old.state
                and new.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN) and old.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)):
            self._capture_soon(REF + entity_id)
        entry = er.async_get(self.hass).async_get(entity_id)
        if entry is None or entry.platform != "hue" or new is None or new.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return
        now = time.monotonic()
        area = self._area_of(entity_id)
        self._hue_recalls[area] = now
        group = (new.attributes.get("group_name") or "").casefold()
        if group:  # Hue room name -> the HA area with the same name
            for a in ar.async_get(self.hass).async_list_areas():
                if a.name.casefold() == group:
                    self._hue_recalls[a.id] = now

    def _hue_recalled_for(self, entity_id: str, within: float = 5) -> bool:
        """A Hue scene was recalled in this light's area (or its room's area) in the last few seconds."""
        now = time.monotonic()
        areas = {self._area_of(entity_id)}
        for rid in self.rooms_of(entity_id):
            areas.add((self.store.get("rooms", rid) or {}).get("area_id"))
        return any(now - self._hue_recalls.get(a, -1e9) < within for a in areas if a)

    def _settle(self, entity_id: str, ctx: Context) -> None:
        """Wait until a light switched on outside HA stops changing (1.75 s quiet, at most 3 s), then decide."""
        now = time.monotonic()
        st = self._settling.get(entity_id)
        if st is None:
            st = self._settling[entity_id] = {"start": now, "ctx": ctx, "expected": self._expect.get(entity_id)}
        if st.get("cancel"):
            st["cancel"]()
        delay = max(0.05, min(1.75, st["start"] + 3 - now))

        @callback
        def decide(_: datetime) -> None:
            self._settling.pop(entity_id, None)
            if self._expect.get(entity_id) is not st["expected"]:
                return  # A newer command replaced this switch-on while it was settling.
            state = self.hass.states.get(entity_id)
            if state is None or state.state != STATE_ON or entity_id in self.external:
                return
            if not self._hue_recalled_for(entity_id) and self._same_as_off(entity_id, state):
                self._log_room(entity_id, f"{self._friendly(entity_id)} switched on elsewhere; following the plan")
                self._apply_to_turned_on(entity_id)
            else:
                self._mark_external(entity_id, st["ctx"])
            self._notify()

        st["cancel"] = async_call_later(self.hass, delay, decide)

    def _log_room(self, entity_id: str, message: str) -> None:
        """A logbook line on the (first enabled) room that holds this light."""
        for rid in self.rooms_of(entity_id, enabled_only=True)[:1]:
            self._log(rid, message)

    def _mark_external(self, entity_id: str, ctx: Context, log: bool = True) -> None:
        """Leave a light alone until it's off or taken back: it was changed outside Light Manager."""
        cause = self._cause(ctx)
        if entity_id not in self.external and log:
            _LOGGER.debug("%s changed externally; leaving it alone until off/reset", entity_id)
            self._log_room(entity_id, f"{self._friendly(entity_id)} changed outside Light Manager" + (f" (by {cause})" if cause else ""))
        self._forget_motion_target(entity_id)
        self.external.add(entity_id)
        if cause:
            self.external_cause[entity_id] = cause
        else:  # don't keep naming the automation from an earlier change
            self.external_cause.pop(entity_id, None)

    def _forget_motion_target(self, entity_id: str) -> None:
        for rid in self.rooms_of(entity_id):
            rt = self.runtime.get(rid)
            if rt and rt.motion_targets is not None:
                rt.motion_targets.discard(entity_id)

    def _cause(self, ctx: Context) -> str | None:
        """Name the automation or script whose run produced this context, if any."""
        ids = {ctx.id, ctx.parent_id}
        for st in self.hass.states.async_all(("automation", "script")):
            if st.context.id in ids:
                kind = "automation" if st.domain == "automation" else "script"
                return f"{kind}: {st.attributes.get('friendly_name', st.entity_id)}"
        return None

    @callback
    def _apply_to_turned_on(self, entity_id: str) -> None:
        """Give a light that was simply switched on the room's current scene (quick fade)."""
        for rid in self.rooms_of(entity_id, enabled_only=True)[:1]:
            rt = self.runtime.setdefault(rid, RoomRuntime())
            scene_id = rt.last_scene_id or self.current_scene_id(rid)
            if scene_id:
                self._spawn(self.async_apply_scene(rid, scene_id, transition=0.4, lights=[entity_id], skip_relays=True))
                if rt.last_scene_id is None:
                    rt.last_scene_id = scene_id

    @callback
    def _on_light_change(self, event: Event) -> None:
        entity_id = event.data["entity_id"]
        old: State | None = event.data.get("old_state")
        new: State | None = event.data.get("new_state")
        if new is None:
            return
        exp = self._expect.get(entity_id)
        restoring = entity_id in self._restoring_lights
        if new.state in (STATE_ON, STATE_OFF):
            self._restoring_lights.discard(entity_id)
        group_start = bool(exp and exp.get("group_start"))
        if group_start and new.state == STATE_OFF and old and old.state == STATE_ON:
            exp["cancelled"] = True
        if entity_id in self.health.pending and exp:
            matched = (new.state == STATE_OFF if exp.get("off")
                       else new.state == STATE_ON and self._matches_expected(new, exp))
            if group_start:
                level = new.attributes.get("brightness")
                matched = (matched and not exp.get("cancelled") and isinstance(level, (int, float))
                           and abs(level - 2.55 * exp["bri"]) <= 2)
            elif self._is_ours(new.context):
                matched = True
            if matched:
                self.health.report(entity_id, time.monotonic())
        # Most reports only change attributes (brightness, colour); entities and panels only need an update when
        # a light goes on/off or in or out of "changed outside" (they read the light states themselves).
        was_external = entity_id in self.external
        on_changed = old is None or old.state != new.state
        if new.state == STATE_ON:
            self._scene_off.discard(entity_id)
            ctx = new.context
            ours = self._is_ours(ctx)
            exp = self._expect.get(entity_id)
            in_grace = self._in_grace(exp, ctx, ours)
            from_unavailable = old is None or old.state in (STATE_UNAVAILABLE, STATE_UNKNOWN)
            if restoring and from_unavailable and exp is None:
                # Initial discovery of an already-lit held lamp is not a power return.
                if ctx.user_id or ctx.id in self._calls or ctx.parent_id in self._calls:
                    self._mark_external(entity_id, ctx)
                self._notify()
                return
            if exp is None and self._held_state_update(old, new):
                return
            # A delayed first report from the group is not a new wall switch-on.
            if (group_start and old and old.state == STATE_OFF and not exp.get("cancelled")
                    and time.monotonic() < exp["until"] and not ctx.user_id
                    and ctx.id not in self._calls and ctx.parent_id not in self._calls
                    and not self._hue_recalled_for(entity_id)):
                in_grace = True
            if (from_unavailable and not (group_start and time.monotonic() < exp["until"])
                    and not ours and not in_grace and entity_id not in self.external):
                self._schedule_power_return(entity_id)
            # Switched on from elsewhere: an HA call decides at once; without one (Hue app, bridge remotes) wait for
            # the light to settle, since Hue reports the old look first and a recalled scene's look a moment later.
            if entity_id in self._settling and not ours and not in_grace:
                self._settle(entity_id, ctx)  # still changing: keep waiting; nothing applied or marked meanwhile
                return
            if (not ours and not in_grace and not from_unavailable and old is not None and old.state == STATE_OFF
                    and entity_id not in self.external):
                kind = self._turn_on_kind(ctx, entity_id, new)
                # the switch_on_* settings decide what a plain switch-on gets: the room's scene, or left as it comes on
                if kind == "plain" and self.settings.get("switch_on_ha") == "leave":
                    self._log_room(entity_id, f"{self._friendly(entity_id)} switched on from Home Assistant; left as it came on")
                    self._mark_external(entity_id, ctx, log=False)
                    self._notify()
                    return
                if kind == "settle" and self.settings.get("switch_on_outside") == "leave":
                    self._log_room(entity_id, f"{self._friendly(entity_id)} switched on outside Home Assistant; left as it came on")
                    self._mark_external(entity_id, ctx, log=False)
                    self._notify()
                    return
                if kind == "plain":
                    self._log_room(entity_id, f"{self._friendly(entity_id)} switched on elsewhere; following the plan")
                    self._apply_to_turned_on(entity_id)
                    self._notify()
                    return
                if kind == "settle":
                    self._settle(entity_id, ctx)
                    return
            own_fx = self._native_fx.get(entity_id)
            if own_fx and str(new.attributes.get("effect") or "").casefold() == own_fx.casefold():
                ours = True  # the bulb's own candle/fire effect moving
            if not ours and not in_grace and not from_unavailable and not self._matches_expected(new, exp) and not self._shows_smart_scene(entity_id):
                self._mark_external(entity_id, ctx)
        else:
            if not restoring or new.state == STATE_OFF:
                self.external.discard(entity_id)
                self.external_cause.pop(entity_id, None)
            pending = self._settling.pop(entity_id, None)
            if pending and pending.get("cancel"):
                pending["cancel"]()
            if new.state == STATE_OFF and old is not None and old.state == STATE_ON:
                self._forget_motion_target(entity_id)
                self._last_off[entity_id] = {
                    k: old.attributes.get(k) for k in ("brightness", "color_temp_kelvin", "hs_color")
                }
                self._save_last_off()

        # Only a real "off" ends a room's session; unavailable (power cut) keeps it so
        # the scene can be restored when the bulb comes back.
        if new.state != STATE_OFF:
            if on_changed or (entity_id in self.external) != was_external:
                self._notify()
            return
        if not on_changed and not was_external:
            return
        for room_id in self.rooms_of(entity_id):
            if not self.room_is_on(room_id) and not self._restoring_lights.intersection(self.room_lights(room_id)):
                rt = self._end_room_command(room_id)
                self._scene_off.difference_update(self.room_lights(room_id))
                if rt.hold != HOLD_RELEASED:
                    self._cancel_hold(rt)
                    rt.override_scene_id = None
                    rt.hold = HOLD_UNTIL_OFF
                rt.last_scene_id = None
        self._notify()
