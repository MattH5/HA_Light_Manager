"""Controls (bindings) and wall-switch relays: attaching switch, device trigger, event, state, motion and media sources,
and the relay listeners for power return and keep-on.

Everything here is attached by LightManagerEngine._async_reload into engine._unsubs and torn down on the next reload
or unload; media return timers live in engine._media_timers so they survive reloads.

Mixed into LightManagerEngine (engine.py): it uses the engine's state (hass, store, runtime, external, ...)
and helpers.
"""

from __future__ import annotations

from collections.abc import Callable
from copy import deepcopy
from datetime import datetime
import logging
import time
from typing import Any

from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, callback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event
from homeassistant.helpers.trigger import async_initialize_triggers, async_validate_trigger_config

from .const import (
    ACTION_NONE,
    ACTION_TOGGLE,
    KIND_DEVICE,
    KIND_EVENT,
    KIND_MEDIA,
    KIND_MOTION,
    KIND_STATE,
    KIND_TRIGGER,
    DOMAIN,
    RELAY_KEEP_ON,
)
from .engine_shared import MEDIA_GROUPS, RoomRuntime

_LOGGER = logging.getLogger(__name__)


class ControlsMixin:
    """Attaches controls and relay listeners for enabled rooms."""

    # ------------------------------------------------------------------ relays
    def _attach_relays(self, room_id: str) -> None:
        room = self.store.get("rooms", room_id) or {}
        for relay in room.get("relays", []):
            relay_id = relay.get("entity_id")
            if relay_id:
                self._unsubs.append(
                    async_track_state_change_event(self.hass, [relay_id], self._make_power_return(room_id, relay))
                )
            if relay_id and relay.get("mode") == RELAY_KEEP_ON:
                self._unsubs.append(
                    async_track_state_change_event(self.hass, [relay_id], self._make_keep_on(relay_id))
                )
            detach = relay.get("detach_entity")
            if detach and relay.get("keep_detached"):
                self._unsubs.append(
                    async_track_state_change_event(self.hass, [detach], self._make_keep_on(detach))
                )

    def _make_power_return(self, room_id: str, relay: dict[str, Any]) -> Callable[[Event], None]:
        """Relay switched on by someone else (wall switch in fallback mode, HA restart, power
        cut): the bulbs restart at their power-on default, so put the room's scene back.
        ZHA often never marks the bulb unavailable, so we can't rely on that alone."""

        @callback
        def on_change(event: Event) -> None:
            old, new = event.data.get("old_state"), event.data.get("new_state")
            if not old or not new or old.state != STATE_OFF or new.state != STATE_ON:
                return
            if self._is_ours(new.context):
                return  # we switched it on; async_apply_scene handles it
            if self._stopped or room_id not in self.runtime or not self.room_enabled(room_id):
                return  # a queued event outlived its binding
            settle = float(relay.get("settle", 3))
            first = {"v": True}
            lights = [e for e in self.room_lights(room_id) if e.startswith("light.")]
            for e in lights:
                self.external.discard(e)
                self.sender.expect_any(e, settle + 20)

            command = self._capture_command(room_id)

            @callback
            def apply() -> None:
                # the room was switched off or given another scene since the power came back: leave it
                if not self._command_current(command) or not self.room_is_on(room_id):
                    return
                scene_id = command.runtime.override_scene_id or self.current_scene_id(room_id)
                _LOGGER.debug("Relay %s powered on: restoring %s", relay.get("entity_id"), self.room_name(room_id))
                if first["v"]:
                    first["v"] = False
                    self._log(room_id, f"power restored by {self._friendly(relay.get('entity_id', ''))}; scene re-applied")
                self._spawn(self.async_apply_scene(room_id, scene_id, transition=0, skip_relays=True, lights=lights))

            self._later(settle, apply)
            self._later(settle + 5, apply)  # resend: first can be lost while rejoining

        return on_change

    def _make_keep_on(self, entity_id: str) -> Callable[[Event], None]:
        @callback
        def on_change(event: Event) -> None:
            new = event.data.get("new_state")
            if not new or new.state != STATE_OFF:
                return

            @callback
            def restore() -> None:
                st = self.hass.states.get(entity_id)
                if st and st.state == STATE_OFF:
                    _LOGGER.info("Turning %s back on (keep on)", entity_id)
                    self._spawn(
                        self.hass.services.async_call(
                            "switch", "turn_on", {"entity_id": entity_id}, context=self._ctx()
                        )
                    )

            self._later(3, restore)

        return on_change

    # ------------------------------------------------------------------ bindings
    def _control_source(self, binding: dict[str, Any]) -> str:
        """How the logbook names a control: its name, else its sensor's or switch's name."""
        cfg = binding.get("config", {})
        entity = cfg.get("entity_id") or next(iter(cfg.get("entities") or []), None)
        return binding.get("name") or (self._friendly(entity) if entity else "a control")

    async def _attach_binding(self, binding: dict[str, Any]) -> None:
        kind = binding.get("kind")
        cfg = binding.get("config", {})
        rooms = self._binding_rooms(binding)
        action = binding.get("action", {"type": ACTION_TOGGLE})

        reason = binding.get("name") or "switch"
        source = self._control_source(binding)

        async def run(_: Any = None, __: Any = None) -> None:
            await self.async_run_action(rooms, action, reason=reason, source=source)

        if kind in (KIND_DEVICE, KIND_TRIGGER):
            triggers = [cfg["trigger"]] if kind == KIND_DEVICE else cfg.get("triggers", [])
            triggers = await async_validate_trigger_config(self.hass, triggers)
            unsub = await async_initialize_triggers(
                self.hass, triggers, run, DOMAIN, binding.get("name", binding["id"]), _LOGGER.log
            )
            if unsub:
                self._unsubs.append(unsub)

        elif kind == KIND_EVENT:
            event_types = set(cfg.get("event_types") or [])

            @callback
            def on_event(event: Event) -> None:
                old, new = event.data.get("old_state"), event.data.get("new_state")
                if not new or new.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
                    return
                if old is None or old.state == STATE_UNAVAILABLE:
                    return
                if event_types and new.attributes.get("event_type") not in event_types:
                    return
                self._spawn(run())

            self._unsubs.append(async_track_state_change_event(self.hass, [cfg["entity_id"]], on_event))

        elif kind == KIND_STATE:
            to_state = cfg.get("to")

            @callback
            def on_state(event: Event) -> None:
                old, new = event.data.get("old_state"), event.data.get("new_state")
                if not new or not old or new.state == old.state:
                    return
                if new.state in (STATE_UNAVAILABLE, STATE_UNKNOWN) or old.state == STATE_UNAVAILABLE:
                    return
                if to_state and new.state != to_state:
                    return
                self._spawn(run())

            self._unsubs.append(async_track_state_change_event(self.hass, [cfg["entity_id"]], on_state))

        elif kind == KIND_MOTION:
            self._attach_motion(binding, rooms)

        elif kind == KIND_MEDIA:
            self._attach_media(binding, rooms)

    @staticmethod
    def _cancel_motion(rt: RoomRuntime) -> None:
        if rt.motion_off_cancel:
            rt.motion_off_cancel()
            rt.motion_off_cancel = None
        rt.motion_on = False
        rt.motion_request = rt.motion_cleared = rt.motion_binding = None

    def _reconcile_controls(self) -> None:
        """Preserve timers through unrelated edits only while their control and targets match."""
        current = {
            bid: (binding, self._binding_rooms(binding))
            for bid, binding in self.store.items("bindings").items()
            if binding.get("enabled", True) and binding.get("kind") in (KIND_MEDIA, KIND_MOTION)
        }
        for bid, previous in self._control_config.items():
            if current.get(bid) == previous:
                continue
            timer = self._media_timers.pop(bid, None)
            if timer and timer["cancel"]:
                timer["cancel"]()
            for rt in self.runtime.values():
                if rt.media_owner == bid:
                    rt.media_owner = None
                if rt.motion_binding == bid:
                    if rt.motion_request is not None:
                        self._invalidate_command(rt)
                    self._cancel_motion(rt)
        # Older runtime snapshots stored only the motion flag. Adopt the first matching
        # control once, so closing a door after an upgrade still turns its lights off.
        for rid, rt in self.runtime.items():
            if not rt.motion_on:
                continue
            owners = [bid for bid, (binding, targets) in current.items()
                      if binding["kind"] == KIND_MOTION and rid in targets]
            if rt.motion_binding is None and owners:
                rt.motion_binding = owners[0]
            if rt.motion_binding not in owners:
                self._cancel_motion(rt)
        self._control_config = deepcopy(current)

    def _attach_media(self, binding: dict[str, Any], rooms: list[str]) -> None:
        cfg = binding.get("config", {})
        state_actions: dict[str, dict[str, Any]] = cfg.get("states", {})
        only_if_on = cfg.get("only_if_on", True)
        return_after = float(cfg.get("return_after") or 0) * 60  # minutes -> seconds
        reason = f"{binding.get('name') or 'media'}"
        source = self._control_source(binding)
        # Survives config reloads (saving anything reloads listeners).
        timer = self._media_timers.setdefault(binding["id"], {"cancel": None})

        def cancel_timer() -> None:
            if timer["cancel"]:
                timer["cancel"]()
                timer["cancel"] = None

        @callback
        def back_to_plan(_: datetime) -> None:
            timer["cancel"] = None
            for r in rooms:
                rt = self.runtime.get(r)
                if rt and rt.media_owner == binding["id"] and self.room_enabled(r):
                    self._spawn(self.async_release(r, f"{reason} stopped"))


        @callback
        def on_state(event: Event) -> None:
            old, new = event.data.get("old_state"), event.data.get("new_state")
            if not new:
                return
            new_group = MEDIA_GROUPS.get(new.state)
            old_group = MEDIA_GROUPS.get(old.state) if old else None
            if not new_group or new_group == old_group:
                return
            if new_group == "playing":
                cancel_timer()
            elif return_after and not timer["cancel"]:
                timer["cancel"] = async_call_later(self.hass, return_after, back_to_plan)
            action = state_actions.get(new_group)
            if not action or action.get("type", ACTION_NONE) == ACTION_NONE:
                return
            targets = [r for r in rooms if self.room_is_on(r)] if only_if_on else rooms
            if targets:
                self._spawn(self.async_run_action(targets, action, explicit=False, reason=f"{reason} {new_group}",
                                                  source=source, media_owner=binding["id"]))

        if cfg.get("entity_id"):
            self._unsubs.append(async_track_state_change_event(self.hass, [cfg["entity_id"]], on_state))

    async def _motion_room_off(self, room_id: str, reason: str, source: str) -> None:
        was_on = self.room_is_on(room_id)
        await self.async_room_off(room_id, respect_external=True, reason=reason)
        self._log_control_change(room_id, source, was_on, None)

    def _lux_ok(self, cfg: dict[str, Any]) -> bool:
        lux_entity, lux_below = cfg.get("lux_entity"), cfg.get("lux_below")
        if not lux_entity or lux_below in (None, ""):
            return True
        state = self.hass.states.get(lux_entity)
        try:
            return float(state.state) < float(lux_below)  # type: ignore[union-attr]
        except (AttributeError, ValueError):
            return True

    def _attach_motion(self, binding: dict[str, Any], rooms: list[str]) -> None:
        cfg = binding.get("config", {})
        off_delay = float(cfg.get("off_delay", 120))
        entities = cfg.get("entities") or ([cfg["entity_id"]] if cfg.get("entity_id") else [])
        action = binding.get("action", {})
        source = self._control_source(binding)

        def any_motion() -> bool:
            return any((s := self.hass.states.get(e)) and s.state == STATE_ON for e in entities)

        def schedule_off(room_id: str, rt: RoomRuntime) -> None:
            if rt.motion_off_cancel:
                rt.motion_off_cancel()
            if rt.motion_cleared is None:
                rt.motion_cleared = time.monotonic()
            remaining = max(0.0, off_delay - (time.monotonic() - rt.motion_cleared))

            @callback
            def fire(_: datetime) -> None:
                rt.motion_off_cancel = None
                if (self.runtime.get(room_id) is rt and rt.motion_on and self.room_enabled(room_id)
                        and rt.motion_binding == binding["id"] and not any_motion()):
                    self._cancel_motion(rt)
                    self._spawn(self._motion_room_off(room_id, f"{binding.get('name') or 'motion'} cleared", source))

            rt.motion_off_cancel = async_call_later(self.hass, remaining, fire)

        async def motion_on(room_id: str, rt: RoomRuntime) -> None:
            if rt.motion_binding not in (None, binding["id"]):
                return
            if rt.motion_off_cancel:
                rt.motion_off_cancel()
                rt.motion_off_cancel = None
            rt.motion_cleared = None
            if rt.motion_request is not None or self.room_is_on(room_id) or not self._lux_ok(cfg):
                return
            last = rt.last_scene_id
            request = rt.motion_request = object()
            rt.motion_binding = binding["id"]
            try:
                applied = await self.async_apply_scene(
                    room_id, self.usable_scene(room_id, action.get("scene_id")) or self.current_scene_id(room_id),
                    fade=action.get("fade"), reason=binding.get("name") or "motion",
                )
                if applied and rt.motion_request is request:
                    rt.motion_on = True
                    self._log_control_change(room_id, source, False, last)
                    if not any_motion():
                        schedule_off(room_id, rt)
            finally:
                if rt.motion_request is request:
                    rt.motion_request = None
                    if not rt.motion_on:
                        rt.motion_binding = rt.motion_cleared = None

        @callback
        def motion_off() -> None:
            for room_id in rooms:
                rt = self.runtime.get(room_id)
                if rt is None or rt.motion_binding != binding["id"]:
                    continue
                if rt.motion_request is not None:
                    rt.motion_cleared = time.monotonic()
                elif rt.motion_on:
                    schedule_off(room_id, rt)

        @callback
        def on_state(event: Event) -> None:
            new = event.data.get("new_state")
            if not new:
                return
            if new.state == STATE_ON:
                # Start each room immediately. A slow relay in one room must not hide
                # the clear event from another room on the same sensor.
                for room_id, rt in self.current_targets(rooms):
                    self._spawn(motion_on(room_id, rt))
            elif new.state == STATE_OFF and not any_motion():
                motion_off()

        if entities:
            self._unsubs.append(async_track_state_change_event(self.hass, entities, on_state))
