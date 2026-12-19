"""Order room work across waits and retries, then dispatch actions to the engine."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
import logging
from typing import Any

from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.const import STATE_ON
from homeassistant.core import Context
from homeassistant.exceptions import Unauthorized

from .const import (
    ACTION_AUTO,
    ACTION_CYCLE,
    ACTION_BRIGHTNESS,
    ACTION_DIM_DOWN,
    ACTION_DIM_UP,
    ACTION_EXTERNAL,
    ACTION_NONE,
    ACTION_OFF,
    ACTION_ON,
    ACTION_SCENE,
    ACTION_TOGGLE,
)
from .engine_shared import GRACE_SECONDS, HOLD_UNTIL_OFF, RoomRuntime
from .external import REF, is_ref, ref_entity

_LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class RoomCommand:
    """Ownership of one room at a point in time. A recreated room may reuse its ID."""

    room_id: str
    runtime: RoomRuntime
    generation: int


class RoomCommandsMixin:
    """Keep room ordering separate from clock ticks, motion timers and snapshot revisions."""

    @staticmethod
    def _invalidate_command(rt: RoomRuntime) -> None:
        # Adjusting brightness or cancelling a motion start supersedes relay
        # retries without taking ownership of the running scene's clocks.
        rt.command_generation += 1

    def _capture_command(self, room_id: str) -> RoomCommand:
        rt = self.runtime[room_id]
        return RoomCommand(room_id, rt, rt.command_generation)

    def _command_current(self, command: RoomCommand) -> bool:
        return (
            not self._stopped
            and self.runtime.get(command.room_id) is command.runtime
            and command.runtime.command_generation == command.generation
            and self.room_enabled(command.room_id)
        )

    def _begin_command(self, room_id: str, *, preview: bool = False) -> RoomCommand:
        """Replace the whole room's scene. Preview edits keep their original snapshot."""
        if not preview:
            self._abandon_preview(room_id)
        rt = self.runtime.get(room_id)
        if rt is None:
            rt = self.runtime[room_id] = RoomRuntime()
        self._invalidate_command(rt)
        self._stop_dynamic(room_id)
        return self._capture_command(room_id)

    def _end_room_command(self, room_id: str) -> RoomRuntime:
        """Off, disable and the last observed Off also retire motion ownership."""
        rt = self._begin_command(room_id).runtime
        self._cancel_motion(rt)
        rt.media_owner = None
        rt.adjusted = False
        rt.manual_revision += 1
        return rt

    def current_targets(self, room_ids: list[str]) -> Iterator[tuple[str, RoomRuntime]]:
        """Capture every target before the first wait. Skip only rooms that lost ownership."""
        targets = [self._capture_command(rid) for rid in dict.fromkeys(room_ids) if rid in self.runtime]
        for target in targets:
            if self._command_current(target):
                yield target.room_id, target.runtime

    async def async_check_control(
        self, context: Context | None, rooms: list[str], *, entities: tuple[str, ...] = (),
    ) -> None:
        """Check the full selection before changing any room or starting a relay.

        HA checks native entity services against the selected entity. Light Manager
        can also address the other lamps, relays and scenes of a room. System calls
        (including the engine's own timers) have no user attached.
        """
        if not context or not context.user_id:
            return
        user = await self.hass.auth.async_get_user(context.user_id)
        if not user or not user.is_active:
            raise Unauthorized(context=context)
        if user.is_admin:
            return
        targets = set(entities)
        for rid in rooms:
            room = self.store.get("rooms", rid) or {}
            targets.update(self.room_lights(rid))
            targets.update(r["entity_id"] for r in room.get("relays", []) if r.get("entity_id"))
            for ref in (self.current_scene_id(rid), self.scheduled_scene_id(rid)):
                if is_ref(ref):
                    targets.add(ref_entity(ref))
        if any(not user.permissions.check_entity(e, POLICY_CONTROL) for e in targets):
            raise Unauthorized(context=context)

    # ------------------------------------------------------------------ actions
    async def async_run_action(
        self, room_ids: list[str], action: dict[str, Any], explicit: bool = True, reason: str | None = None,
        source: str | None = None, media_owner: str | None = None, context: Context | None = None,
    ) -> None:
        """Run an action. explicit=True means a person asked (switch, panel), so external
        changes are cleared; automatic sources (motion, media, schedule) leave them alone. source: the control
        that ran it, named in a logbook line on each light it turned on or off or gave another scene."""
        await self._wait_settled()
        room_ids = [r for r in room_ids if self.room_enabled(r)]
        kind = action.get("type", ACTION_TOGGLE)
        if kind == ACTION_NONE or not room_ids:
            return
        if context and context.user_id:
            refs = [action.get("scene_id"), *action.get("scenes", [])]
            entities = [ref_entity(ref) for ref in refs if is_ref(ref)]
            if kind == ACTION_EXTERNAL and action.get("entity_id"):
                entities.append(action["entity_id"].removeprefix(REF))
            await self.async_check_control(context, room_ids, entities=tuple(entities))
        if kind == ACTION_TOGGLE:
            # Treat the bound rooms as one group: any on -> all off.
            kind = ACTION_OFF if any(self.room_is_on(r) for r in room_ids) else ACTION_ON
        for room_id, rt in self.current_targets(room_ids):
            before = (self.room_is_on(room_id), rt.last_scene_id)
            await self._run_one(room_id, rt, kind, action, explicit, reason, media_owner)
            if source and kind not in (ACTION_BRIGHTNESS, ACTION_DIM_UP, ACTION_DIM_DOWN):
                self._log_control_change(room_id, source, *before)
        self._notify()

    async def _run_one(self, room_id: str, rt: RoomRuntime, kind: str, action: dict[str, Any], explicit: bool,
                       reason: str | None, media_owner: str | None = None) -> None:
        respect = not explicit
        if explicit:
            rt.manual_revision += 1
            self._cancel_motion(rt)
            self.clear_external(room_id)
            rt.media_owner = None
        if kind == ACTION_ON:
            chosen = self.usable_scene(room_id, action.get("scene_id"))
            applied = await self.async_apply_scene(
                room_id, chosen or self.current_scene_id(room_id),
                respect_external=respect, fade=action.get("fade"), reason=reason,
            )
            if chosen and applied:  # a newer run that took over while relays settled decides the scene
                rt.override_scene_id = chosen
        elif kind == ACTION_OFF:
            await self.async_room_off(room_id, respect_external=respect, fade=action.get("fade"), reason=reason)
        elif kind == ACTION_SCENE:
            if action.get("scene_id") and not self.usable_scene(room_id, action["scene_id"]):
                _LOGGER.warning("%s can't show %s (not starred there); left as it is", self.room_name(room_id), action["scene_id"])
                return
            if explicit:
                await self.async_set_override(
                    room_id, action.get("scene_id"), fade=action.get("fade"), reason=reason,
                    hold=action.get("hold", HOLD_UNTIL_OFF), duration=action.get("duration"),
                )
            else:
                self._cancel_hold(rt)
                rt.override_scene_id = action.get("scene_id")
                self._cancel_motion(rt)
                rt.media_owner = media_owner
                rt.hold = action.get("hold", HOLD_UNTIL_OFF)
                await self.async_apply_scene(room_id, action.get("scene_id"), respect_external=True, reason=reason)
        elif kind == ACTION_AUTO:
            if explicit:
                await self.async_set_override(room_id, None, reason=reason)
            else:
                self._invalidate_command(rt)  # retire any media start still waiting for a relay
                self._cancel_hold(rt)
                rt.override_scene_id = None
                rt.hold = HOLD_UNTIL_OFF
                if self.room_is_on(room_id):
                    await self.async_apply_scene(
                        room_id, self.scheduled_scene_id(room_id), only_on=True, respect_external=True,
                        reason=reason,
                    )
        elif kind == ACTION_EXTERNAL:
            ref = action.get("entity_id", "")
            ref = ref if is_ref(ref) else REF + ref
            if not self.external_starred(room_id, ref):
                _LOGGER.warning("%s isn't a favourite of %s; add it to the room's favourites first", ref, self.room_name(room_id))
                return
            await self.async_set_override(room_id, ref, fade=action.get("fade"), reason=reason)
        elif kind == ACTION_CYCLE:
            candidates = action.get("scenes") or self.store.items("scenes")
            scenes = [s for s in candidates if self.usable_scene(room_id, s)]
            if not scenes:
                return
            current = rt.last_scene_id if self.room_is_on(room_id) else None
            idx = (scenes.index(current) + 1) % len(scenes) if current in scenes else 0
            await self.async_set_override(room_id, scenes[idx], reason=reason)
        elif kind == ACTION_BRIGHTNESS:
            await self._set_brightness(room_id, rt, action, reason)
        elif kind in (ACTION_DIM_UP, ACTION_DIM_DOWN):
            await self._step_brightness(room_id, rt, int(action.get("step", 20)), up=kind == ACTION_DIM_UP)

    async def _set_brightness(
        self, room_id: str, rt: RoomRuntime, action: dict[str, Any], reason: str | None,
    ) -> None:
        level = max(1, min(100, int(action.get("level", 100))))
        if not self.room_is_on(room_id):
            scene_id = self.current_scene_id(room_id)
            if not is_ref(scene_id):
                await self.async_apply_scene(room_id, scene_id, reason=reason, slider_level=level)
                return
            # An external scene has no per-light parameters to merge. Wait for
            # its service to finish and abandon the follow-up if Off won.
            if not await self.async_apply_external(room_id, scene_id, reason=reason, wait_for_completion=True):
                return
        # A new adjustment invalidates an earlier relay retry.
        self._invalidate_command(rt)
        rt.adjusted = True
        items = [(e, {"brightness_pct": self.level(room_id, level, e, 0.0)})
                 for e in self.room_lights(room_id) if e.startswith("light.")]
        for e, params in items:
            self.sender.expect_any(e, GRACE_SECONDS)
            self._level[e] = params["brightness_pct"]
        await self._send_on(items, None, self._ctx())

    async def _step_brightness(self, room_id: str, rt: RoomRuntime, step: int, *, up: bool) -> None:
        lights = [
            e for e in self.room_lights(room_id)
            if e.startswith("light.") and (s := self.hass.states.get(e)) and s.state == STATE_ON
        ]
        if lights:
            self._invalidate_command(rt)
            rt.adjusted = True
            for e in lights:
                self.sender.expect_any(e, GRACE_SECONDS)
                self._level.pop(e, None)
            await self.hass.services.async_call(
                "light", "turn_on", {"entity_id": lights, "brightness_step_pct": step if up else -step},
                blocking=False, context=self._ctx(),
            )
        elif up:
            await self.async_apply_scene(room_id, self.current_scene_id(room_id))
