"""Daily plans and the twilight update: period start times, the timer for the next plan change, applying it to rooms on
Auto, and once-a-minute brightness moves through dusk and dawn.

One timer (engine._schedule_unsub) is armed for the earliest next period start across plans and re-armed after each
change and each reload; the twilight tick is attached per reload.

Mixed into LightManagerEngine (engine.py): it uses the engine's state (hass, store, runtime, external, ...)
and helpers.
"""

from __future__ import annotations

from datetime import datetime, timedelta
import logging
import time
from typing import Any

from homeassistant.const import STATE_OFF, STATE_ON
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_point_in_time
from homeassistant.helpers.sun import get_astral_event_date
from homeassistant.util import dt as dt_util

from .engine_shared import (
    COLOR_MODES_RGB,
    COLOR_MODES_DIM,
    TWILIGHT_FADE,
    TWILIGHT_STAGGER,
    PLAN_SOON,
    PREVIEW_ID,
    HOLD_UNTIL_OFF,
    HOLD_NEXT_PERIOD,
    RoomRuntime,
)
from .external import is_ref

_LOGGER = logging.getLogger(__name__)


class PlansMixin:
    """Plan timing, plan changes and the twilight brightness update."""

    # ------------------------------------------------------------------ twilight update
    @callback
    def _twilight_tick(self, _: Any = None) -> None:
        """Once a minute near sunset and sunrise: move rooms that show a static scene to the blended level."""
        elevation = self.sun_elevation()
        if elevation is None or not -7 <= elevation <= 1:
            return
        rooms = [r for r in self.store.items("rooms") if self.room_enabled(r) and self.room_is_on(r)]
        gap = min(TWILIGHT_STAGGER, 50 / max(1, len(rooms)))
        for i, rid in enumerate(rooms):
            if i == 0:
                self._spawn(self._twilight_room(rid))
            else:
                self._later(i * gap, lambda rid=rid: self._spawn(self._twilight_room(rid)))

    def _relay_cut(self, room_id: str) -> bool:
        room = self.store.get("rooms", room_id) or {}
        return any((st := self.hass.states.get(x.get("entity_id", ""))) and st.state == STATE_OFF for x in room.get("relays", []))

    async def _twilight_room(self, room_id: str) -> int:
        """Send the blended level to one room's lights (brightness only, a long fade, registered as ours).

        Left alone: rooms that are off or whose power is cut, set by hand, fading in a scene, about to change plan,
        showing a Hue/HA scene or a Try in preview; and lights that changed outside Light Manager, run their own steps
        (changing colours, Breathe) or are switched off by the scene. Returns how many lights were sent to."""
        if not self.room_enabled(room_id) or not self.room_is_on(room_id) or self._relay_cut(room_id):
            return 0
        rt = self.runtime.get(room_id)
        if rt is None or rt.adjusted or time.monotonic() < rt.fade_until:
            return 0
        scene_id = rt.last_scene_id
        if not scene_id or is_ref(scene_id) or scene_id == PREVIEW_ID or self._previewing_room(room_id):
            return 0
        scene = self._scene(scene_id)
        if not scene:
            return 0
        sched = self.schedule_for_room(room_id)
        if sched and not rt.override_scene_id:
            nxt = self.next_boundary(sched)
            if nxt and (nxt - dt_util.now()).total_seconds() < PLAN_SOON:
                return 0
        stepping = self._dynamic_parts(scene)
        adjust = self.scene_adjust(room_id, scene)
        items: list[tuple[str, dict[str, Any]]] = []
        for entity_id in self.room_lights(room_id):
            st = self.hass.states.get(entity_id)
            if not entity_id.startswith("light.") or entity_id in self.external or not st or st.state != STATE_ON:
                continue
            modes = self._modes(entity_id)
            if modes and not modes & COLOR_MODES_DIM:
                continue
            role = self.part_role(room_id, entity_id, scene)
            part = self.scene_part(scene, role)
            wo = self.white_only(scene, entity_id, role)
            if not wo and role in stepping and entity_id not in self._native_fx and (
                    self.part_breathe(part) or self.part_flicker(part) or (modes & COLOR_MODES_RGB and part.get("type") == "dynamic")):
                continue  # its own next step picks up the adjustment
            target = self.light_level(room_id, scene, role, entity_id, adjust)
            if target is None:
                continue
            last = self._level.get(entity_id)
            if last is None and st.attributes.get("brightness") is not None:
                last = round(st.attributes["brightness"] / 2.55)
            if last is not None and abs(target - last) < 1:
                continue
            items.append((entity_id, {"brightness_pct": target}))
        if items:
            for entity_id, params in items:
                self._expect_set(entity_id, params, TWILIGHT_FADE)
            await self._send_on(items, TWILIGHT_FADE, self._ctx())
        return len(items)

    # ------------------------------------------------------------------ schedules
    def period_start(self, period: dict[str, Any], day: datetime) -> datetime | None:
        """Local datetime a period starts on the given local day (None if it can't be worked out)."""
        try:
            trig = period.get("trigger", "time")
            if trig == "time":
                hh, mm = (int(x) for x in str(period.get("time", "00:00")).split(":")[:2])
                if not (0 <= hh < 24 and 0 <= mm < 60):
                    return None
                # offset only applies to sun-based periods
                return dt_util.start_of_local_day(day.date()) + timedelta(hours=hh, minutes=mm)
            if trig not in ("sunrise", "sunset", "dawn", "dusk", "noon", "midnight"):
                return None
            offset = timedelta(minutes=int(period.get("offset", 0) or 0))
            event = get_astral_event_date(self.hass, trig, day.date())
        except (TypeError, ValueError, AttributeError):
            _LOGGER.debug("Skipping a plan period that can't be read: %s", period)
            return None
        if event is None:
            return None
        return dt_util.as_local(event) + offset

    def _period_times(
        self, sched: dict[str, Any], day: datetime,
    ) -> list[tuple[datetime | None, dict[str, Any]]]:
        """Resolve today's periods in saved order. None means explicitly skipped today."""
        everyday = sched.get("default") == "Everyday" and not sched.get("edited")
        following_fixed = None
        times = []
        # Only the original preset has a known sequence. Custom plans can be
        # stored in edit order. Compare full dates so offsets past midnight lose too.
        for p in reversed(sched.get("periods") or []):
            if not isinstance(p, dict) or not p.get("scene_id"):
                continue
            start = self.period_start(p, day)
            if everyday and p.get("trigger") == "sunset":
                if following_fixed and start and start >= following_fixed:
                    start = None
            elif start is None:
                continue
            elif p.get("trigger", "time") == "time":
                following_fixed = start
            times.append((start, p))
        times.reverse()
        return times

    def _starts(self, sched: dict[str, Any], day: datetime) -> list[tuple[datetime, dict[str, Any]]]:
        starts = [(start, p) for start, p in self._period_times(sched, day) if start is not None]
        return sorted(starts, key=lambda x: x[0])

    def active_period(self, sched: dict[str, Any], now: datetime | None = None) -> dict[str, Any] | None:
        now = now or dt_util.now()
        today = self._starts(sched, now)
        past = [p for s, p in today if s <= now]
        if past:
            return past[-1]
        yesterday = self._starts(sched, now - timedelta(days=1))
        return yesterday[-1][1] if yesterday else None

    def next_boundary(self, sched: dict[str, Any], now: datetime | None = None) -> datetime | None:
        now = now or dt_util.now()
        for day_offset in (0, 1):
            for start, _ in self._starts(sched, now + timedelta(days=day_offset)):
                if start > now:
                    return start
        return None

    @callback
    def _schedule_next_boundary(self, now: datetime | None = None) -> None:
        """Arm one timer for the earliest next period start across enabled plans (none once the engine stopped)."""
        if self._schedule_unsub:
            self._schedule_unsub()
            self._schedule_unsub = None
        if self._stopped:  # a plan change still running when the integration unloaded
            return
        now = now or dt_util.now()
        boundaries = {}
        for sid, sched in self.store.items("schedules").items():
            try:  # one bad plan must not stop the others
                if sched.get("enabled", True) and (b := self.next_boundary(sched, now)):
                    boundaries[sid] = b
            except Exception:  # noqa: BLE001
                _LOGGER.exception("Can't work out the next change of plan %s", sched.get("name"))
        if boundaries:
            first = min(boundaries.values())

            async def on_change(now: datetime) -> None:
                # Catch ties and late callbacks without ending a film in the lounge
                # just because the bedroom changed period.
                # HA can supply the scheduled timestamp even when the loop ran late.
                cutoff = max(first, now, dt_util.now())
                await self._on_boundary(cutoff, [sid for sid, when in boundaries.items() if when <= cutoff])

            self._schedule_unsub = async_track_point_in_time(self.hass, on_change, first)

    async def _on_boundary(self, now: datetime, due: list[str]) -> None:
        self._schedule_unsub = None
        # A nearby solar or fixed change may fall during a slow light command.
        self._schedule_next_boundary(now)
        for sid in due:
            sched = self.store.get("schedules", sid)
            if not sched or not sched.get("enabled", True):
                continue
            period = self.active_period(sched, now)
            if not period:
                continue
            for room_id in sched.get("rooms", []):
                if not self.room_enabled(room_id) or self.schedule_for_room(room_id) is not sched:
                    continue
                rt = self.runtime.setdefault(room_id, RoomRuntime())
                if self._restoring_room(room_id):
                    continue  # just undone; the restore may not have reached the lights yet
                if rt.override_scene_id and rt.hold == HOLD_NEXT_PERIOD:
                    self._cancel_hold(rt)
                    rt.override_scene_id = None
                    rt.hold = HOLD_UNTIL_OFF
                if rt.override_scene_id or not self.room_is_on(room_id):
                    continue
                if rt.last_scene_id == period["scene_id"]:
                    continue
                await self.async_apply_scene(
                    room_id, period["scene_id"], transition=float(sched.get("transition", 60)),
                    only_on=True, respect_external=True, reason=f"plan: {sched.get('name', 'schedule')}",
                )
        self._notify()
