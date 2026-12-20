"""Runtime engine: applies scenes to rooms, runs daily plans and switch/sensor bindings.

Overview
--------
* Rooms come from HA areas (synced, disabled until enabled) or are custom. A room's lights are
  its area's lights (minus excluded ones, never light groups) plus any extras.
* A scene has a main part and an optional accent part (static white/colour, or a dynamic
  palette). Each light's role (main/accent) picks the part.
* Scene brightness: (part brightness + room adjustment + scene daylight points) x effect scale x light trim, clamped
  to 1–100%. The adjustment blends Day and Night values through civil twilight (0 to -6 degrees).
  An absolute slider level uses zero adjustment and still respects the trim.
* Daily plans (schedules) pick each room's scene by time of day. At each change, lights that
  are on fade to the new scene unless a scene is held (chosen by hand, by a switch, media or a
  service call; see HOLD_*).
* Lights changed by anything other than Light Manager are flagged "external" and left alone by
  automatic sources until they turn off or are handed back. Our own changes are recognised by
  context id, a short grace window and a tolerant comparison with what we sent.
* Commands are batched by identical parameters and sent to light groups (ZHA/HA/Hue) when every
  member gets the same setting on one network. light_groups validates membership and
  excludes group entities from room bulbs. Hue zone recalls recheck containment after relay waits.
* Wall-switch relays that power smart bulbs are turned on (and the scene re-sent) when needed.
* Volatile state (held scenes, external lights, last scene) is persisted and restored on restart.

Code layout: this module holds the lifecycle, rooms, scene apply, Hue/HA scenes, holds and status.
engine_commands orders room work and dispatches actions. engine_snapshots owns previews and bulk Undo.
light_logic computes brightness, scene parts and command parameters. Sender owns contexts, expectations
and group-aware delivery. Other mixins handle clocks (engine_dynamic), bindings and relays (engine_controls),
media arbitration (engine_media),
outside changes (engine_detect), schedules and twilight (engine_plans), and network monitoring (engine_health).
Constants and RoomRuntime live in engine_shared. See docs/ARCHITECTURE.md.
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from collections.abc import Callable
from datetime import datetime, timedelta
import logging
import time
from typing import Any

from homeassistant.const import (
    EVENT_CALL_SERVICE,
    EVENT_STATE_CHANGED,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import CALLBACK_TYPE, Context, Event, HomeAssistant, callback
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
)
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_call_later,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.sun import get_astral_event_date

try:  # newer HA; get_astral_location is deprecated (removed in 2027.7)
    from homeassistant.helpers.sun import get_astral_observer
except ImportError:  # older HA
    get_astral_observer = None
    from homeassistant.helpers.sun import get_astral_location
from homeassistant.util import dt as dt_util

from .buttons import button_devices
from .relays import device_gangs, gang_label, is_detach as relay_is_detach
from .external import (
    REF,
    describe as external_describe,
    ha_scene_look,
    is_ref,
    look_of,
    ref_entity,
    room_scenes as external_room_scenes,
    zone_in_room,
)
from .const import (
    DOMAIN,
    SIGNAL_UPDATED,
)
from .defaults import extra_favourite_ids
from .engine_commands import RoomCommandsMixin
from .engine_controls import ControlsMixin
from .engine_media import MediaMixin, Playback
from .engine_detect import OutsideChangesMixin
from .engine_dynamic import DynamicScenesMixin
from .engine_health import NetworkHealthMixin
from .engine_plans import PlansMixin
from .engine_shared import (
    COLOR_MODES_RGB,
    GRACE_SECONDS,
    RELAY_WAIT_SECONDS,
    TWILIGHT_TICK,
    FADE_GRACE,
    CAPTURE_DELAY,
    EXT_LOOKS_PER_ROOM,
    NOTIFY_DELAY,
    DEFAULT_SETTINGS,
    PREVIEW_ID,
    HOLD_UNTIL_OFF,
    HOLD_DURATION,
    HOLD_RELEASED,
    RoomRuntime,
)
from .engine_snapshots import SnapshotsMixin
from .network_health import HealthMonitor
from .sender import DynStep, Sender
from .store import LightManagerStore
from . import light_logic as logic
from .light_groups import looks_like_group

_LOGGER = logging.getLogger(__name__)


@callback
def _is_light_call(event_data: dict[str, Any]) -> bool:
    """Cheap filter: only calls that can turn lights on or set their look."""
    return event_data.get("domain") in ("light", "homeassistant", "scene")


@callback
def _is_scene_change(event_data: Any) -> bool:
    """State changes of scene.* and select.* entities (Hue scene recalls are filtered further by platform)."""
    return event_data.get("entity_id", "").startswith(("scene.", "select."))


class LightManagerEngine(
    RoomCommandsMixin, SnapshotsMixin, DynamicScenesMixin, ControlsMixin, MediaMixin, OutsideChangesMixin, PlansMixin, NetworkHealthMixin
):
    """Owns all listeners; rebuilt whenever config or the HA registries change."""

    def __init__(self, hass: HomeAssistant, store: LightManagerStore) -> None:
        self.hass = hass
        self.store = store
        self.runtime: dict[str, RoomRuntime] = {}
        self.external: set[str] = set()  # lights changed by someone else
        # per-network health of our own traffic (network_health.py), fed by the Sender and engine_detect
        self.health = HealthMonitor(store.cache.get("network_health"))
        self.sender = Sender(hass, health=self.health)  # contexts, expectations, last levels, batched sends
        self.sender.matches = self._matches_expected
        self._room_lights: dict[str, list[str]] = {}
        self._light_rooms: dict[str, list[str]] = {}  # light -> rooms holding it, in store order (rebuilt on reload)
        self._unsubs: list[Callable[[], None]] = []
        self._global_unsubs: list[Callable[[], None]] = []
        self._schedule_unsub: CALLBACK_TYPE | None = None
        self._sync_unsub: CALLBACK_TYPE | None = None
        self._init_snapshots()
        self._playback: dict[str, Playback] = {}
        self._control_config: dict[str, Any] = {}
        self._config_lock = asyncio.Lock()
        self.external_cause: dict[str, str] = {}
        # context id -> (time seen, plain turn-on?) for recent light/homeassistant/scene calls
        self._calls: dict[str, tuple[float, bool]] = {}
        # how each light looked when it last went off, to spot plain switch-ons made outside HA
        # (kept across restarts in the runtime store, "last_off")
        self._last_off: dict[str, dict[str, Any]] = dict(store.cache.get("last_off") or {})
        # Hue scene recalls by area (monotonic time)
        self._hue_recalls: dict[str | None, float] = {}
        self._capturing: set[tuple[str, str]] = set()  # (room, Hue/HA scene ref) colour captures waiting
        # lights switched on outside HA that are still settling: {start, ctx, cancel}
        self._restoring_lights: set[str] = set()
        self._settling: dict[str, dict[str, Any]] = {}
        self._startup_cleanup = True
        self._reload_lock = asyncio.Lock()
        # device ids of buttons and remotes for the New control list (None until worked out after HA has started)
        self.button_devices: list[str] | None = None
        self._button_scan = 0  # bumped per scan, so a slow older scan can't overwrite a newer result
        # config changes in progress (store write + reload); actions wait for them so they use the new config
        self._changes = 0
        self._settled = asyncio.Event()
        self._settled.set()
        # what Auto showed per room at the last reload, to notice a changed plan or default scene
        self._auto_seen: dict[str, str | None] = {}
        self._notify_unsub: CALLBACK_TYPE | None = None
        self._config_pending = False
        self.config_revision = 0  # local to this engine, never persisted
        self._area_members: dict[str, list[er.RegistryEntry]] = {}
        self._timers: set[CALLBACK_TYPE] = set()  # one-off delayed sends, cancelled on stop
        self._native_fx: dict[str, str] = {}  # lights running their own candle/fire effect for a Flicker part
        self._scene_off: set[str] = set()  # white-only main lights a scene switched off (the next scene turns them on)
        self._stopped = False
        self._twilight_cache: tuple[Any, int | None] | None = None  # (local day, evening twilight minutes)
        # results shared by every entity and open panel while one update is sent out (None outside an update)
        self._memo: dict[Any, Any] | None = None

    # ------------------------------------------------------------------ lifecycle
    def _restore_runtime(self) -> None:
        saved = self.store.cache.get("runtime") or {}
        for rid, d in (saved.get("rooms") or {}).items():
            rt = self.runtime.setdefault(rid, RoomRuntime())
            rt.override_scene_id = d.get("override")
            rt.last_scene_id = d.get("last")
            rt.media_owner = d.get("media_owner")
            rt.motion_on = bool(d.get("motion_on"))
            rt.motion_binding = d.get("motion_binding") if rt.motion_on else None
            if rt.motion_on:
                rt.motion_deadline = d.get("motion_deadline")
                rt.motion_cleared = d.get("motion_cleared")
                if d.get("motion_targets") is not None:
                    rt.motion_targets = set(d["motion_targets"])
            rt.hold = d.get("hold") or HOLD_UNTIL_OFF
            rt.hold_until = d.get("hold_until")
        self.external = set(saved.get("external") or [])

    @callback
    def _persist(self) -> None:
        runtime = {
            "rooms": {
                rid: {
                    "override": rt.override_scene_id, "last": rt.last_scene_id, "motion_on": rt.motion_on,
                    "motion_binding": rt.motion_binding if rt.motion_on else None,
                    "motion_deadline": rt.motion_deadline, "motion_cleared": rt.motion_cleared,
                    "motion_targets": sorted(rt.motion_targets) if rt.motion_targets is not None else None,
                    "media_owner": rt.media_owner, "hold": rt.hold, "hold_until": rt.hold_until,
                }
                for rid, rt in self.runtime.items()
                if rt.override_scene_id or rt.last_scene_id or rt.motion_on
            },
            "external": sorted(self.external),
        }
        if runtime != self.store.cache.get("runtime"):
            self.store.cache["runtime"] = runtime
            self.store.async_delay_save_cache()

    def _cleanup_off_rooms(self) -> None:
        """After a restart, forget runtime for rooms whose lights are now off."""
        for rid, rt in self.runtime.items():
            if (rt.hold != HOLD_RELEASED and not self.room_is_on(rid)
                    and not self._restoring_lights.intersection(self.room_lights(rid))):
                rt.media_owner = None
                rt.override_scene_id = None
                rt.last_scene_id = None
                self._cancel_motion(rt)
        self.external = {
            e for e in self.external if e in self._restoring_lights or self.hass.states.is_state(e, STATE_ON)
        }

    async def async_start(self) -> None:
        self._restore_runtime()
        self._restoring_lights = {
            e for rid, rt in self.runtime.items() if rt.override_scene_id and rt.hold == HOLD_UNTIL_OFF
            for e in self.room_lights(rid)
            if not (state := self.hass.states.get(e)) or state.state not in (STATE_ON, STATE_OFF)
        }
        for rid, rt in self.runtime.items():
            if rt.override_scene_id and rt.hold == HOLD_DURATION and rt.hold_until:
                self._arm_hold_timer(rid, max(1.0, rt.hold_until - time.time()))
        if self.hass.is_running:
            self._startup_cleanup = False
        await self.async_sync_areas()
        self._fix_relay_gangs()  # on start and after registry changes (devices can load late)
        await self.async_reload()

        @callback
        def registry_changed(_: Event) -> None:
            # Invalidate synchronously, even though the full room rebuild is debounced.
            self._area_members.clear()
            # Debounce bursts of registry updates.
            if self._sync_unsub:
                self._sync_unsub()
            self._sync_unsub = async_call_later(self.hass, 3, self._resync)

        self._global_unsubs.append(
            self.hass.bus.async_listen(EVENT_CALL_SERVICE, self._on_call_service, event_filter=_is_light_call)
        )
        for evt in (
            ar.EVENT_AREA_REGISTRY_UPDATED,
            dr.EVENT_DEVICE_REGISTRY_UPDATED,
            er.EVENT_ENTITY_REGISTRY_UPDATED,
        ):
            self._global_unsubs.append(self.hass.bus.async_listen(evt, registry_changed))
        self._area_members.clear()  # initial reload may have yielded before the listeners were installed
        self._global_unsubs.append(async_at_started(self.hass, registry_changed))
        self._clear_health_issues()
        self._start_health()
        self._global_unsubs.append(self.hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, self._on_registry_update))
        self._global_unsubs.append(
            self.hass.bus.async_listen(EVENT_STATE_CHANGED, self._on_hue_recall, event_filter=_is_scene_change)
        )

    async def _resync(self, _: Any = None) -> None:
        self._sync_unsub = None
        if self._startup_cleanup and self.hass.is_running:
            self._startup_cleanup = False
            self._cleanup_off_rooms()
        async with self.changing():
            await self.async_sync_areas()
            self._fix_relay_gangs()  # devices can load late
            await self.async_reload()
        if self.hass.is_running:
            self._spawn(self.async_refresh_buttons())

    async def async_refresh_buttons(self) -> None:
        """Work out which devices are buttons/remotes (device triggers are slow, so it's cached here)."""
        self._button_scan += 1
        scan = self._button_scan
        found = await button_devices(self.hass)
        if scan != self._button_scan:
            return  # a newer scan started meanwhile (registry changed again); its result wins
        if found != self.button_devices:
            self.button_devices = found
            self._notify()

    async def async_stop(self) -> None:
        """Unload: remove every listener and timer, stop all dynamic clocks and persist runtime state."""
        self._stopped = True
        self._clear_preview()
        self.sender.stop()
        self._teardown()
        for unsub in self._global_unsubs:
            unsub()
        self._global_unsubs.clear()
        if self._sync_unsub:
            self._sync_unsub()
            self._sync_unsub = None
        if self._notify_unsub:
            self._notify_unsub()
            self._notify_unsub = None
        for cancel in list(self._timers):
            cancel()
        self._timers.clear()
        for playback in self._playback.values():
            playback.cancel()
        self._playback.clear()
        for st in self._settling.values():
            if st.get("cancel"):
                st["cancel"]()
        self._settling.clear()
        for rid, rt in self.runtime.items():
            if rt.hold_cancel:
                rt.hold_cancel()
            for cancel in (rt.motion_off_cancel, rt.motion_limit_cancel):
                if cancel:
                    cancel()
            self._stop_dynamic(rid)
        self._persist()
        self.store.cache["network_health"] = self.health.export()
        await self.store.async_save_cache()

    @callback
    def _later(self, delay: float, action: Callable[[], None]) -> None:
        """Run action after delay unless the engine stops first (the handle is dropped once it fires)."""
        handle: list[CALLBACK_TYPE] = []

        @callback
        def fire(_: datetime) -> None:
            self._timers.discard(handle[0])
            if not self._stopped:
                action()

        handle.append(async_call_later(self.hass, delay, fire))
        self._timers.add(handle[0])

    @callback
    def _spawn(self, coro: Any) -> None:
        """Fire-and-forget work; dropped once the engine has stopped."""
        if self._stopped:
            coro.close()
            return
        self.hass.async_create_task(coro, eager_start=True)

    def _teardown(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._schedule_unsub:
            self._schedule_unsub()
            self._schedule_unsub = None

    def _seed_favourites(self) -> None:
        """A set-up room with a plan but no favourites yet gets the default ones (its plan's scenes and
        shortcuts suited to the room), once. Rooms that had favourites before keep theirs."""
        from .defaults import set_default_favourites  # noqa: PLC0415

        changed = False
        for rid, room in self.store.items("rooms").items():
            if "favorites_add" in room or not self.room_enabled(rid) or not self.schedule_for_room(rid):
                continue
            set_default_favourites(self.store.data, rid, self.room_color_capable(rid))
            changed = True
        if changed:
            self.store.async_delay_save()

    @asynccontextmanager
    async def changing(self) -> Any:
        """Wrap a config change (store write, then reload): actions started meanwhile wait until it's done."""
        self._changes += 1
        self._settled.clear()
        try:
            async with self._config_lock:
                yield
        finally:
            self._changes -= 1
            if not self._changes:
                self._settled.set()

    async def _wait_settled(self) -> None:
        if self._changes:
            try:
                await asyncio.wait_for(self._settled.wait(), 10)
            except TimeoutError:
                _LOGGER.warning("A settings change is taking long; running the action anyway")

    async def async_reload(self) -> None:
        """Rebuild all listeners from the config. Serialised, so overlapping reloads can't attach twice."""
        async with self._reload_lock:
            if self._stopped:
                return
            await self._async_reload()
            if self._stopped:  # unloaded while a binding was attaching: drop what this reload attached
                self._teardown()
                for room_id in self.runtime:
                    self._stop_dynamic(room_id)
                return
        self.flush(config=True)  # config changes show at once

    async def _async_reload(self) -> None:
        """Tear down and re-attach everything that depends on the config (call through async_reload, under its lock)."""
        self._area_members.clear()  # also discard obsolete area IDs on config replacement
        self._seed_favourites()
        self._teardown()
        rooms = self.store.items("rooms")
        for room_id in rooms:
            self.runtime.setdefault(room_id, RoomRuntime())
        for room_id in list(self.runtime):
            if room_id not in rooms:
                self._stop_dynamic(room_id)
                rt = self.runtime.pop(room_id)
                for cancel in (rt.hold_cancel, rt.motion_off_cancel, rt.motion_limit_cancel):
                    if cancel:
                        cancel()
        self._reconcile_snapshots(rooms)
        self._reconcile_controls()
        self._room_lights = {rid: self._compute_room_lights(room) for rid, room in rooms.items()}
        self._light_rooms = {}
        for rid, room_lights in self._room_lights.items():
            for e in room_lights:
                self._light_rooms.setdefault(e, []).append(rid)
        self._map_networks(set(self._light_rooms))
        self._prune_caches(rooms)

        enabled = [rid for rid in rooms if self.room_enabled(rid)]
        all_lights = {e for rid in enabled for e in self._room_lights[rid]}
        if all_lights:
            self._unsubs.append(
                async_track_state_change_event(self.hass, list(all_lights), self._on_light_change)
            )
        for rid, rt in self.runtime.items():
            if rid not in enabled:
                self._end_room_command(rid)
                rt.media_owner = None
                continue
            if rt.dyn_cancel and rt.clock_config != self._clock_config(rid, self._scene(rt.last_scene_id)):
                self._stop_dynamic(rid)
            self._attach_relays(rid)

        # Trigger validation yields. A registry resync may overlap a config save.
        for binding in list(self.store.items("bindings").values()):
            if binding.get("enabled", True) and self._binding_rooms(binding):
                try:
                    await self._attach_binding(binding)
                except Exception:  # noqa: BLE001 - one bad binding must not break the rest
                    _LOGGER.exception("Failed to attach binding %s", binding.get("name"))

        # Resume dynamic scenes that were running before the reload.
        for rid in enabled:
            rt = self.runtime[rid]
            scene = self._scene(rt.last_scene_id)
            if scene and self.scene_dynamic(scene) and self.room_is_on(rid) and not rt.dyn_cancel:
                self._start_dynamic(rid, scene)

        self._schedule_next_boundary()
        self._unsubs.append(async_track_time_interval(self.hass, self._twilight_tick, timedelta(seconds=TWILIGHT_TICK)))
        self._follow_auto_changes(enabled)

    def _prune_caches(self, rooms: dict[str, dict[str, Any]]) -> None:
        """Drop per-light and per-room memory for lights and rooms that are gone, so it can't grow without bound."""
        lights = {e for room_lights in self._room_lights.values() for e in room_lights}
        self._restoring_lights.intersection_update(lights)
        self.sender.prune(lights)
        self._native_fx = {e: v for e, v in self._native_fx.items() if e in lights}
        self._scene_off &= lights
        looks = self.store.cache.get("ext_looks")
        if looks:
            kept = {
                rid: dict(sorted(by_ref.items(), key=lambda x: -(x[1].get("at") or 0))[:EXT_LOOKS_PER_ROOM])
                for rid, by_ref in looks.items() if rid in rooms and isinstance(by_ref, dict)
            }
            if kept != looks:
                self.store.cache["ext_looks"] = kept
                self.store.async_delay_save_cache()

    @callback
    def _follow_auto_changes(self, enabled: list[str]) -> None:
        """A room that is on in Auto fades to its new Auto scene when its plan or default scene changed."""
        seen: dict[str, str | None] = {}
        for rid in enabled:
            new = seen[rid] = self.scheduled_scene_id(rid)
            rt = self.runtime.get(rid)
            if rid not in self._auto_seen or new == self._auto_seen[rid] or not new:
                continue
            if not rt or rt.override_scene_id or new == rt.last_scene_id or not self.room_is_on(rid):
                continue
            sched = self.schedule_for_room(rid)
            self._spawn(self.async_apply_scene(
                rid, new, transition=float(sched.get("transition", 60)) if sched else None, only_on=True,
                respect_external=True, reason=f"plan: {sched.get('name', 'plan')}" if sched else "default scene",
            ))
        self._auto_seen = seen

    @callback
    def _notify(self, *, config: bool = False) -> None:
        """Something changed: persist and update entities and panels shortly (bursts are coalesced)."""
        self._config_pending |= config
        if self._notify_unsub is None and not self._stopped:
            self._notify_unsub = async_call_later(self.hass, NOTIFY_DELAY, self.flush)

    @callback
    def flush(self, _: Any = None, *, config: bool = False) -> None:
        """Persist runtime state and push an update to entities and open panels now."""
        if self._notify_unsub:
            self._notify_unsub()
            self._notify_unsub = None
        if self._stopped:
            return
        if config or self._config_pending:
            self.config_revision += 1
            self._config_pending = False
        self._persist()
        # Every select and scene entity and every open panel reads the same room data now: work it out once.
        self._memo = {}
        try:
            async_dispatcher_send(self.hass, SIGNAL_UPDATED)
        finally:
            self._memo = None

    def memoized(self, key: Any, compute: Callable[[], Any]) -> Any:
        """compute(), shared under `key` while an update is being sent out; recomputed every time otherwise, so a
        value never outlives the update it was worked out for. Callers must not change what they get back."""
        if self._memo is None:
            return compute()
        if key not in self._memo:
            self._memo[key] = compute()
        return self._memo[key]

    # ------------------------------------------------------------------ sending (the Sender; names kept for the mixins)
    @property
    def _expect(self) -> dict[str, dict[str, Any]]:
        return self.sender.expect

    @property
    def _level(self) -> dict[str, int]:
        return self.sender.level

    def _ctx(self) -> Context:
        return self.sender.ctx()

    def _is_ours(self, ctx: Context) -> bool:
        return self.sender.is_ours(ctx)

    def _expect_set(self, entity_id: str, params: dict[str, Any] | None, transition: float | None) -> None:
        self.sender.expect_set(entity_id, params, transition)

    async def _send_on(self, items: list[tuple[str, dict[str, Any]]], transition: float | None, ctx: Context) -> None:
        await self.sender.send_on(items, transition, ctx)

    async def _send_off(self, entity_ids: list[str], transition: float | None, ctx: Context) -> None:
        await self.sender.send_off(entity_ids, transition, ctx)

    def _send_dynamic(self, room_id: str, scene_id: str, kind: str, items: list[tuple[str, dict[str, Any]]],
                      transition: float | None) -> None:
        """A changing-scene step (colour, breathe, flicker). It may wait while its network is throttled, so whether
        it is still wanted is checked again when it goes out: same clocks (dyn_gen), room on, light not changed
        by hand; its expectation is set only then, so a held step never looks like an outside change."""
        rt = self.runtime.get(room_id)
        if rt is None or not items:
            return
        gen = rt.dyn_gen

        def valid(entity_id: str) -> bool:
            return (not self._stopped and self.runtime.get(room_id) is rt and rt.dyn_gen == gen
                    and rt.dyn_cancel is not None and self._dynamic_target(room_id, entity_id))

        self.sender.send_dynamic(items, transition, DynStep(room_id, scene_id, kind, time.monotonic(), valid))

    # ------------------------------------------------------------------ areas / rooms
    async def async_sync_areas(self) -> None:
        """Make sure every HA area has a (disabled by default) room."""
        areas = ar.async_get(self.hass).async_list_areas()
        area_ids = {a.id for a in areas}
        rooms = self.store.items("rooms")
        have = {r.get("area_id") for r in rooms.values() if r.get("area_id")}
        changed = False
        for area in areas:
            if area.id in have:
                continue
            rid = f"area_{area.id}"
            rooms[rid] = {
                "id": rid,
                "name": "",  # empty = follow the area name
                "area_id": area.id,
                "enabled": False,
                "auto": True,
                "lights": [],
                "exclude": [],
                "adjust_day": 0,
                "adjust_night": 0,
            }
            changed = True
        for rid, room in list(rooms.items()):
            # Clean up extras saved before area sync: area lights are included anyway.
            if room.get("area_id") in area_ids and room.get("lights"):
                area_lights = set(self.area_lights(room["area_id"]))
                kept = [e for e in room["lights"] if e not in area_lights]
                if kept != room["lights"]:
                    room["lights"] = kept
                    changed = True
            if room.get("area_id") and room["area_id"] not in area_ids:
                if room.get("auto") and not room.get("enabled"):
                    rooms.pop(rid)
                    changed = True
                elif not room.get("area_missing"):
                    room["area_missing"] = True
                    changed = True
        if changed:
            await self.store.async_save()

    def room_enabled(self, room_id: str) -> bool:
        room = self.store.get("rooms", room_id)
        return bool(room) and room.get("enabled", True)

    def room_name(self, room_id: str) -> str:
        room = self.store.get("rooms", room_id) or {}
        if room.get("name"):
            return room["name"]
        area = ar.async_get(self.hass).async_get_area(room.get("area_id") or "")
        return area.name if area else "Room"

    def _area_entities(self, area_id: str) -> list[er.RegistryEntry]:
        """Cache registry membership only. Group attributes still come from live states."""
        if area_id in self._area_members:
            return self._area_members[area_id]
        ent_reg = er.async_get(self.hass)
        dev_reg = dr.async_get(self.hass)
        entries = list(er.async_entries_for_area(ent_reg, area_id))
        for dev in dr.async_entries_for_area(dev_reg, area_id):
            entries += [e for e in er.async_entries_for_device(ent_reg, dev.id) if e.area_id is None]
        self._area_members[area_id] = entries
        return entries

    def _is_group(self, entity_id: str, entry: er.RegistryEntry | None) -> bool:
        return (entry is not None and entry.platform == "group") or looks_like_group(
            self.hass.states.get(entity_id)
        )

    def area_lights(self, area_id: str) -> list[str]:
        return sorted(
            {
                e.entity_id
                for e in self._area_entities(area_id)
                if e.domain == "light"
                and not e.disabled_by
                and not e.hidden_by
                and e.entity_category is None
                and not self._is_group(e.entity_id, e)
            }
        )

    def relay_candidates(self, area_id: str) -> list[dict[str, Any]]:
        """Gang switches on devices that have 'detach relay' config switches, each with its own gang's detach switch
        (unset when the numbering isn't certain), a label that tells gangs apart and the device's gang count."""
        out = []
        for e in self._area_entities(area_id):
            if e.domain != "switch" or e.entity_category is not None or not e.device_id or relay_is_detach(e):
                continue
            info = device_gangs(self.hass, e.device_id)
            if e.entity_id not in info["pairs"] or not any(relay_is_detach(d) for d in er.async_entries_for_device(er.async_get(self.hass), e.device_id)):
                continue
            c: dict[str, Any] = {"entity_id": e.entity_id, "gangs": len(info["gangs"]), "device_id": e.device_id}
            if detach := info["pairs"][e.entity_id]:
                c["detach_entity"] = detach
            if label := gang_label(self.hass, e.entity_id):
                c["label"] = label
            out.append(c)
        return out

    def relay_labels(self, room_id: str) -> dict[str, str]:
        """Labels for the room's saved gang switches that belong to multi-gang devices."""
        room = self.store.get("rooms", room_id) or {}
        return {x["entity_id"]: label for x in room.get("relays") or [] if x.get("entity_id") and (label := gang_label(self.hass, x["entity_id"]))}

    @callback
    def _fix_relay_gangs(self) -> list[str]:
        """Saved relays whose detach switch belongs to another gang of the same device get their own gang's (or none
        when that isn't certain). Returns what changed, for the log and runtime cache."""
        ent_reg = er.async_get(self.hass)
        fixed = []
        for room in self.store.data["rooms"].values():
            for relay in room.get("relays") or []:
                detach, entry = relay.get("detach_entity"), ent_reg.async_get(relay.get("entity_id") or "")
                d_entry = ent_reg.async_get(detach) if detach else None
                if not entry or not d_entry or not entry.device_id or d_entry.device_id != entry.device_id:
                    continue
                info = device_gangs(self.hass, entry.device_id)
                if len(info["gangs"]) < 2 or info["pairs"].get(entry.entity_id) == detach:
                    continue
                right = info["pairs"].get(entry.entity_id)
                if right:
                    relay["detach_entity"] = right
                else:
                    relay.pop("detach_entity", None)
                    relay.pop("keep_detached", None)
                fixed.append(f"{entry.entity_id}: {detach} -> {right or 'none'}")
        if fixed:
            _LOGGER.info("Wall switch power: paired gangs with their own detach switch: %s", "; ".join(fixed))
            self.store.cache["relay_gang_fixes"] = [*(self.store.cache.get("relay_gang_fixes") or []), *fixed][-20:]
            self.store.async_delay_save()  # the rooms' relays changed
            self.store.async_delay_save_cache()
        return fixed

    def _compute_room_lights(self, room: dict[str, Any]) -> list[str]:
        lights: list[str] = []
        if room.get("area_id") and not room.get("area_missing"):
            exclude = set(room.get("exclude", []))
            lights = [e for e in self.area_lights(room["area_id"]) if e not in exclude]
        ent_reg = er.async_get(self.hass)
        for e in room.get("lights", []):
            entry = ent_reg.async_get(e)
            if e in lights or self._is_group(e, entry):
                continue  # already an area light, or a light group (would double-command)
            lights.append(e)
        return lights

    def room_lights(self, room_id: str) -> list[str]:
        if room_id not in self._room_lights:
            room = self.store.get("rooms", room_id)
            return self._compute_room_lights(room) if room else []
        return list(self._room_lights[room_id])

    def rooms_of(self, entity_id: str, enabled_only: bool = False) -> list[str]:
        """The rooms holding a light, in store order, from the index built at each reload (light state changes use it
        instead of scanning every room's light list)."""
        rooms = self._light_rooms.get(entity_id, [])
        return [r for r in rooms if self.room_enabled(r)] if enabled_only else list(rooms)

    def room_color_capable(self, room_id: str) -> bool:
        return self.memoized(("colour", room_id), lambda: any(
            self._modes(e) & COLOR_MODES_RGB for e in self.room_lights(room_id) if e.startswith("light.")
        ))

    # ------------------------------------------------------------------ main / accent roles
    def _colour(self, entity_id: str) -> bool:
        return bool(self._modes(entity_id) & COLOR_MODES_RGB)

    def light_role(self, room_id: str, entity_id: str) -> str:
        """Main or accent. Default: colour-capable lights are accent, the rest main."""
        return logic.light_role(self.store.get("rooms", room_id) or {}, entity_id, self._colour(entity_id))

    scene_part = staticmethod(logic.scene_part)

    def part_role(self, room_id: str, entity_id: str, scene: dict[str, Any] | None) -> str:
        """Which scene part a light plays (see light_logic.part_role)."""
        return logic.part_role(self.light_role(room_id, entity_id), scene, self._colour(entity_id))

    def scene_dynamic(self, scene: dict[str, Any]) -> bool:
        return any(p.get("type") == "dynamic" or self.part_breathe(p) or self.part_flicker(p)
                   for p in (scene, scene.get("accent") or {}, scene.get("main_colour") or {}))

    def scene_is_color(self, scene: dict[str, Any]) -> bool:
        """A colour scene: from the colour collection, or its main part is colour. A white scene with a
        colour accent is still a white scene (it works in rooms without colour lights)."""
        return scene.get("kind") == "colour" or scene.get("type") == "dynamic" or scene.get("color_mode") == "rgb"

    def scenes_for_room(self, room_id: str) -> list[dict[str, Any]]:
        """Scenes that make sense for a room (colour scenes only if it has colour lights)."""
        def compute() -> list[dict[str, Any]]:
            color = self.room_color_capable(room_id)
            return [s for s in self.store.items("scenes").values() if color or not self.scene_is_color(s)]

        return self.memoized(("scenes_for_room", room_id), compute)

    def room_favourites(self, room_id: str) -> tuple[list[str], bool]:
        """A room's favourite scene ids in its order, and whether they are only suggestions.

        Favourites = scenes starred for all rooms (scene.favourite) that the room can play, minus the room's
        hides (favorites_hide), plus its own stars (favorites_add); ordered by favorites_order, new ones last.
        No limit: the cards decide how many fit. A room with none gets suggestions: its plan's scenes (or the
        first three), plus the suggested colour scenes in colour rooms.
        """
        return self.memoized(("room_favourites", room_id), lambda: self._room_favourites(room_id))

    def _room_favourites(self, room_id: str) -> tuple[list[str], bool]:
        room = self.store.get("rooms", room_id) or {}
        scenes = self.scenes_for_room(room_id)
        avail = [s["id"] for s in scenes]
        hides = set(room.get("favorites_hide") or [])
        favs = list(dict.fromkeys(
            [s["id"] for s in scenes if s.get("favourite") and s["id"] not in hides]
            + [sid for sid in room.get("favorites_add") or [] if sid in avail or (is_ref(sid) and self.hass.states.get(ref_entity(sid)))]
        ))
        if favs:
            pos = {sid: i for i, sid in enumerate(room.get("favorites_order") or [])}
            return sorted(favs, key=lambda sid: pos.get(sid, len(pos))), False
        sched = self.schedule_for_room(room_id)
        plan = list(dict.fromkeys(p["scene_id"] for p in (sched or {}).get("periods", []) if isinstance(p, dict) and p.get("scene_id") in avail))
        suggested = plan or avail[:3]
        extras = extra_favourite_ids(self.store.items("scenes"), sched, self.room_color_capable(room_id))
        suggested.extend(sid for sid in extras if sid in avail and sid not in suggested)
        return suggested, True

    def favourite_scene_ids(self, room_id: str) -> list[str]:
        """The room's favourites (or suggestions), in order; what the cards show."""
        return self.room_favourites(room_id)[0]

    def room_is_on(self, room_id: str) -> bool:
        for entity_id in self.room_lights(room_id):
            state = self.hass.states.get(entity_id)
            if state and state.state == STATE_ON and not self._fading_off(entity_id):
                return True
        return False

    def _turning_on(self, room_id: str) -> bool:
        """Some of the room's lights were just sent a look and haven't reported on yet (until their settle)."""
        now = time.monotonic()
        return any("settle" in x and not x.get("off") and now < x["settle"]
                   for e in self.room_lights(room_id) if (x := self.sender.expect.get(e)))

    def _fading_off(self, entity_id: str) -> bool:
        """We just turned this light off and it may still report on while it fades out: it counts as off (so Auto,
        a plan change or a toggle right after an off doesn't bring it back)."""
        x = self.sender.expect.get(entity_id)
        return bool(x and x.get("off") and time.monotonic() < x["settle"])

    def _binding_rooms(self, binding: dict[str, Any]) -> list[str]:
        return [r for r in binding.get("rooms", []) if self.room_enabled(r)]

    # ------------------------------------------------------------------ scenes
    def schedule_for_room(self, room_id: str) -> dict[str, Any] | None:
        for sched in self.store.items("schedules").values():
            if sched.get("enabled", True) and room_id in sched.get("rooms", []):
                return sched
        return None

    def default_scene_id(self, room_id: str) -> str | None:
        """The room's default scene (used instead of a daily plan), if it can still show it."""
        return self.usable_scene(room_id, (self.store.get("rooms", room_id) or {}).get("default_scene"))

    def scheduled_scene_id(self, room_id: str, now: datetime | None = None) -> str | None:
        """What Auto shows now: the daily plan's scene, or the room's default scene when it has no plan."""
        sched = self.schedule_for_room(room_id)
        if not sched:
            return self.default_scene_id(room_id)
        period = self.active_period(sched, now)
        return period["scene_id"] if period else None

    def current_scene_id(self, room_id: str) -> str | None:
        rt = self.runtime.get(room_id)
        if rt and rt.override_scene_id and (self._scene(rt.override_scene_id) or is_ref(rt.override_scene_id)):
            return rt.override_scene_id
        return self.scheduled_scene_id(room_id)

    # ------------------------------------------------------------------ brightness pipeline
    def sun_elevation(self, when: datetime | None = None) -> float | None:
        """The sun's elevation (degrees) at the home's location, now or at `when` (None if it can't be worked out)."""
        when = when or dt_util.utcnow()
        try:
            if get_astral_observer is not None:
                from astral.sun import elevation  # noqa: PLC0415

                return float(elevation(get_astral_observer(self.hass), when))
            location, height = get_astral_location(self.hass)
            return float(location.solar_elevation(when, observer_elevation=height))
        except Exception:  # noqa: BLE001 - no location: treat as day
            return None

    night_weight = staticmethod(logic.night_weight)

    def room_adjust(self, room_id: str, elevation: float | None = None) -> float:
        """The room's brightness adjustment in points: Day + (Night - Day) x the night weight."""
        room = self.store.get("rooms", room_id) or {}
        return logic.room_adjust(room, self.sun_elevation if elevation is None else lambda: elevation)

    def light_trim(self, room_id: str, entity_id: str | None) -> float:
        return logic.light_trim(self.store.get("rooms", room_id) or {}, entity_id)

    def scene_adjust(self, room_id: str, scene: dict[str, Any] | None) -> float:
        """Combine the room adjustment and an optional daylight offset before scaling and trims."""
        if not scene or not scene.get("daylight"):
            return self.room_adjust(room_id)
        elevation = self.sun_elevation()
        return self.room_adjust(room_id, elevation) + float(scene["daylight"]) * (1 - logic.night_weight(elevation))

    def level(self, room_id: str, base: float, entity_id: str | None = None, adjust: float | None = None,
              scale: float = 1.0) -> int:
        """Final brightness %: (base + the room's day/night adjustment) x scale (a Breathe dip or a flicker) x the
        light's trim, clamped to 1-100 (never off)."""
        a = self.room_adjust(room_id) if adjust is None else adjust
        return logic.level(base, a, self.light_trim(room_id, entity_id), scale)

    def brightness_for(
        self, room_id: str, scene: dict[str, Any], part: dict[str, Any] | None = None, entity_id: str | None = None,
        adjust: float | None = None,
    ) -> int:
        """Brightness % for a scene part on a light, through the pipeline."""
        if adjust is None:
            adjust = self.scene_adjust(room_id, scene)
        return self.level(room_id, (part or scene).get("brightness", 100), entity_id, adjust)

    def white_only(self, scene: dict[str, Any] | None, entity_id: str, role: str) -> dict[str, Any] | None:
        """The scene's choice for white-only main lights ({mode: dim | off, brightness}) when it applies to this light."""
        return logic.white_only(scene, role, self._colour(entity_id))

    def light_level(
        self, room_id: str, scene: dict[str, Any], role: str, entity_id: str, adjust: float | None = None,
    ) -> int | None:
        """A light's static brightness in a scene through the pipeline; None when the scene switches it off."""
        if adjust is None:
            adjust = self.scene_adjust(room_id, scene)
        base = logic.static_base(scene, role, self._colour(entity_id))
        return None if base is None else self.level(room_id, base, entity_id, adjust)

    def twilight_minutes(self) -> int | None:
        """Today's evening civil twilight (sunset to dusk) in minutes; None where the sun doesn't cross."""
        day = dt_util.now().date()
        cached = self._twilight_cache
        if cached and cached[0] == day:
            return cached[1]
        try:
            sunset = get_astral_event_date(self.hass, "sunset", day)
            dusk = get_astral_event_date(self.hass, "dusk", day)
            minutes = round((dusk - sunset).total_seconds() / 60) if sunset and dusk and dusk > sunset else None
        except Exception:  # noqa: BLE001
            minutes = None
        self._twilight_cache = (day, minutes)
        return minutes

    def daylight(self) -> dict[str, Any]:
        """For the panel: the night weight now, which value the sun is heading for, and today's twilight length."""
        elev = self.sun_elevation()
        later = self.sun_elevation(dt_util.utcnow() + timedelta(minutes=10))
        w = self.night_weight(elev)
        towards = "night" if elev is not None and later is not None and later < elev else "day"
        return {"weight": round(w, 3), "towards": towards, "elevation": None if elev is None else round(elev, 2),
                "applies": "night" if w >= 1 else "day" if w <= 0 else towards, "twilight_minutes": self.twilight_minutes()}

    def _modes(self, entity_id: str) -> set[str]:
        state = self.hass.states.get(entity_id)
        return set(state.attributes.get("supported_color_modes") or []) if state else set()

    def _light_params(self, entity_id: str, scene: dict[str, Any] | None, brightness: int | None, index: int = 0) -> dict[str, Any]:
        state = self.hass.states.get(entity_id)
        attrs = state.attributes if state else {}
        return logic.light_params(self._modes(entity_id), scene, brightness, index,
                                  (attrs.get("min_color_temp_kelvin"), attrs.get("max_color_temp_kelvin")))

    # ------------------------------------------------------------------ settings
    @property
    def settings(self) -> dict[str, Any]:
        return {**DEFAULT_SETTINGS, **self.store.meta.get("settings", {})}

    def _fade(self, room_id: str, kind: str, override: Any = None) -> float:
        """Fade time for turning on/off: trigger override > room > global."""
        if override not in (None, ""):
            return float(override)
        room = self.store.get("rooms", room_id) or {}
        if room.get(f"fade_{kind}") not in (None, ""):
            return float(room[f"fade_{kind}"])
        return float(self.settings[f"fade_{kind}"])

    # ------------------------------------------------------------------ relays / apply
    async def _ensure_relays(self, room_id: str) -> bool:
        """Turn on relays that power this room's smart lights, then wait for the lights.

        Returns True if a relay had to be switched on. ZHA may not mark a bulb
        unavailable while its relay was briefly off, so we also wait a minimum
        settle time (per relay, default 3 s) and the caller re-sends the scene.
        """
        room = self.store.get("rooms", room_id) or {}
        if not room.get("relays"):
            return False
        command = self._capture_command(room_id)
        switched = False
        settle = 0.0
        for relay in room.get("relays", []):
            st = self.hass.states.get(relay.get("entity_id", ""))
            if st and st.state == STATE_OFF:
                for e in self.room_lights(room_id):
                    self.sender.expect_any(e, RELAY_WAIT_SECONDS + 2 * GRACE_SECONDS)
                await self.hass.services.async_call(
                    "switch", "turn_on", {"entity_id": relay["entity_id"]}, blocking=True, context=self._ctx()
                )
                # Off may have arrived during the blocking switch call. In
                # particular, do not energise a second relay for a stale start.
                if not self._command_current(command):
                    return True
                switched = True
                settle = max(settle, float(relay.get("settle", 3)))
        if not switched:
            return False
        for i in range(int(RELAY_WAIT_SECONDS / 0.5)):
            if not self._command_current(command):
                return True
            available = all(
                (s := self.hass.states.get(e)) and s.state != STATE_UNAVAILABLE
                for e in self.room_lights(room_id)
            )
            if available and i * 0.5 >= settle:
                return True
            await asyncio.sleep(0.5)
        _LOGGER.warning("Lights in %s did not become available after relay turned on", self.room_name(room_id))
        return True

    async def async_apply_scene(
        self,
        room_id: str,
        scene_id: str | None,
        *,
        transition: float | None = None,
        only_on: bool = False,
        respect_external: bool = False,
        fade: Any = None,
        lights: list[str] | None = None,
        skip_relays: bool = False,
        reason: str | None = None,
        slider_level: int | None = None,
        started: set[str] | None = None,
    ) -> bool:
        """Turn a room (or some of its lights) on with a scene (scene None = plain on).

        Returns False when nothing was sent: the room is disabled, or another apply, an off or the engine stopping
        took over while this one waited for wall-switch relays (so an older run never lands after a newer one)."""
        if self._stopped or not self.room_enabled(room_id):
            return False
        if is_ref(scene_id):  # a starred Hue or HA scene
            if lights is None:
                return await self.async_apply_external(room_id, scene_id, fade=fade, reason=reason, skip_relays=skip_relays or only_on)
            return False
        scene = self._scene(scene_id)
        if transition is None:
            if self.room_is_on(room_id) and scene:
                transition = scene.get("transition")
            else:
                transition = self._fade(room_id, "on", fade)
        if lights is None:
            command = self._begin_command(room_id, preview=scene_id == PREVIEW_ID)
            command.runtime.adjusted = False
            command.runtime.fade_until = time.monotonic() + float(transition or 0) + FADE_GRACE
        else:
            # A partial re-apply belongs to the existing scene.
            command = self._capture_command(room_id)
        rt = command.runtime
        relay_switched = False
        if not only_on and not skip_relays:
            relay_switched = await self._ensure_relays(room_id)
            if not self._command_current(command):
                return False
            if scene_id == PREVIEW_ID:
                scene = self._preview
        ctx = self._ctx()
        items: list[tuple[str, dict[str, Any]]] = []
        others: list[str] = []
        offs: list[str] = []  # white-only main lights the scene switches off
        role_idx: dict[str, int] = {}
        all_lights = self.room_lights(room_id)
        adjust = self.scene_adjust(room_id, scene)
        for entity_id in all_lights:
            if lights is not None and entity_id not in lights:
                continue
            state = self.hass.states.get(entity_id)
            # lights the previous scene switched off count as on: the next scene brings them back
            if only_on and (not state or state.state != STATE_ON or self._fading_off(entity_id)) and entity_id not in self._scene_off:
                continue
            if respect_external and entity_id in self.external:
                continue
            if entity_id.startswith("light."):
                role = self.part_role(room_id, entity_id, scene)
                idx = role_idx[role] = role_idx.get(role, -1) + 1
                part = self.scene_part(scene, role) if scene else None
                brightness = self.light_level(room_id, scene, role, entity_id, adjust) if scene else None
                if scene and brightness is None:
                    self._expect_set(entity_id, None, transition)
                    self._scene_off.add(entity_id)
                    offs.append(entity_id)
                    continue
                self._scene_off.discard(entity_id)
                if slider_level is not None:
                    # Send colour and the requested level together. Two independent
                    # turn_on calls can finish in reverse order on the bridge.
                    brightness = self.level(room_id, slider_level, entity_id, 0.0)
                    if part is None:
                        part = {}  # a plain start still needs brightness on dimmable lights
                params = self._light_params(entity_id, part, brightness, idx)
                if fx := (self._native_flicker(entity_id, part) if part else None):
                    params["effect"] = self._native_fx[entity_id] = fx
                elif entity_id in self._native_fx:  # the light's own effect from the last scene: stop it
                    self._native_fx.pop(entity_id)
                    params["effect"] = self._effect_off(entity_id)
                self._expect_set(entity_id, params, transition)
                items.append((entity_id, params))
            else:  # switch / input_boolean relays used as plain lights
                others.append(entity_id)
        if started is not None:
            # Never claim a target already lit before a sensor's command.
            started.update(e for e, _ in items if not self.hass.states.is_state(e, STATE_ON))
            started.update(e for e in others if not self.hass.states.is_state(e, STATE_ON))
        await self._send_on(items, transition, ctx)
        for member, _ in items:
            exp = self._expect.get(member)
            if exp and exp.get("group_start"):
                self._check_group_member(command, member, exp)
        await self._send_off([e for e in offs if (st := self.hass.states.get(e)) is None or st.state != STATE_OFF], transition, ctx)
        if others:
            await self.hass.services.async_call(
                "homeassistant", "turn_on", {"entity_id": others}, blocking=False, context=ctx
            )
        if lights is None:
            if reason and (rt.last_scene_id != scene_id or not only_on):
                self._log(room_id, f"{scene['name'] if scene else 'on'} ({reason})")
            rt.last_scene_id = scene_id
            rt.adjusted = slider_level is not None
            if scene and self.scene_dynamic(scene):
                self._start_dynamic(room_id, scene)
        if relay_switched:
            # The first command can be lost while the bulb rejoins the network: send again, unless the room
            # was switched off or given another scene meanwhile.
            last = rt.last_scene_id

            @callback
            def resend() -> None:
                if not self._command_current(command) or rt.last_scene_id != last:
                    return
                self._spawn(
                    self.async_apply_scene(
                        room_id, scene_id, transition=0, respect_external=True, skip_relays=True,
                        lights=[e for e in all_lights if e.startswith("light.")], slider_level=slider_level,
                    )
                )

            self._later(5, resend)
        self._notify()
        return True

    # ------------------------------------------------------------------ Hue / HA scenes
    def external_starred(self, room_id: str, ref: str) -> bool:
        return ref in ((self.store.get("rooms", room_id) or {}).get("favorites_add") or [])

    def usable_scene(self, room_id: str, scene_id: str | None) -> str | None:
        """The scene id if this room can show it (a Light Manager scene, or a Hue/HA scene starred in the room), else
        None. Controls across several rooms skip (or, for On, use Auto in) rooms where a Hue/HA scene isn't starred."""
        if not scene_id:
            return None
        if is_ref(scene_id):
            return scene_id if self.external_starred(room_id, scene_id) else None
        return scene_id if self._scene(scene_id) else None

    def external_scenes(self, room_id: str) -> list[dict[str, Any]]:
        """The Hue and HA scenes this room offers, marked starred or not."""
        room = self.store.get("rooms", room_id) or {}
        out = external_room_scenes(self.hass, room.get("area_id"), self.room_lights(room_id))
        for x in out:
            x["starred"] = self.external_starred(room_id, x["ref"])
            x["look"] = self.ext_look(room_id, x["ref"])
        return out

    def external_info(self, ref: str) -> dict[str, Any]:
        return external_describe(self.hass, ref_entity(ref)) or {"ref": ref, "name": ref_entity(ref), "source": "", "available": False}

    def external_info_for(self, room_id: str, ref: str) -> dict[str, Any]:
        """external_info plus the scene's look in this room (for tiles, cards and the Auto button)."""
        return {**self.external_info(ref), "look": self.ext_look(room_id, ref)}

    # ------------------------------------------------------------------ Hue/HA scene colours
    def ext_look(self, room_id: str, ref: str) -> dict[str, Any] | None:
        """A Hue/HA scene's colours and brightness in a room: from an HA scene's own config when it has one, else the
        look captured the last time it was shown in the room ({colours, brightness, at}), else None."""
        look = ha_scene_look(self.hass, ref_entity(ref), self.room_lights(room_id))
        if look:
            return look
        return ((self.store.cache.get("ext_looks") or {}).get(room_id) or {}).get(ref)

    @callback
    def _capture_soon(self, ref: str, rooms: list[str] | None = None) -> None:
        """A Hue/HA scene was recalled: read the rooms' lights once they've settled (a few seconds after the fade)."""
        if rooms is None:
            rooms = [rid for rid in self.store.items("rooms") if self.external_starred(rid, ref)]
        for rid in rooms:
            if (rid, ref) in self._capturing:
                continue
            self._capturing.add((rid, ref))
            delay = CAPTURE_DELAY + float(self._fade(rid, "on", None) or 0)
            self._later(delay, lambda rid=rid: self._capture_look(rid, ref))

    @callback
    def _capture_look(self, room_id: str, ref: str) -> None:
        self._capturing.discard((room_id, ref))
        rt = self.runtime.get(room_id)
        if rt and rt.last_scene_id and rt.last_scene_id != ref and is_ref(rt.last_scene_id):
            return  # another Hue/HA scene took over meanwhile
        look = look_of([st for e in self.room_lights(room_id) if e.startswith("light.") and (st := self.hass.states.get(e))])
        if not look:
            return
        looks = self.store.cache.setdefault("ext_looks", {}).setdefault(room_id, {})
        old = looks.get(ref) or {}
        if {k: old.get(k) for k in ("colours", "brightness")} == look:
            return
        looks[ref] = {**look, "at": int(time.time())}
        self.store.async_delay_save_cache()
        self._notify()

    async def async_apply_external(
        self, room_id: str, ref: str, *, fade: Any = None, reason: str | None = None, skip_relays: bool = False,
        wait_for_completion: bool = False,
    ) -> bool:
        """Activate a starred Hue or HA scene in a room. Changes to the room's lights for the transition plus a few
        seconds (or carrying our context) count as Light Manager's own."""
        if self._stopped:
            return False
        if not self.room_enabled(room_id) or not self.external_starred(room_id, ref):
            _LOGGER.warning("%s isn't a favourite of %s; add it to the room's favourites first", ref, self.room_name(room_id))
            return False
        info = self.external_info(ref)
        if not info.get("available"):
            return False
        entity_id = ref_entity(ref)
        if info.get("zone") and not zone_in_room(self.hass, entity_id, self.room_lights(room_id)):
            return False
        command = self._begin_command(room_id)
        rt = command.runtime
        transition = self._fade(room_id, "on", fade)
        if not skip_relays:
            await self._ensure_relays(room_id)
            if not self._command_current(command):
                return False
            if info.get("zone") and not zone_in_room(self.hass, entity_id, self.room_lights(room_id)):
                return False
        for e in self.room_lights(room_id):
            self.sender.expect_any(e, transition + 5)
        ctx = self._ctx()
        data: dict[str, Any] = {"entity_id": entity_id}
        if transition:
            data["transition"] = transition
        if info.get("source") == "hue" and not info.get("smart") and self.hass.services.has_service("hue", "activate_scene"):
            if info.get("dynamic"):
                data["dynamic"] = True
            domain, service = "hue", "activate_scene"
        else:
            domain, service = "scene", "turn_on"
        await self.hass.services.async_call(domain, service, data, blocking=wait_for_completion, context=ctx)
        if not self._command_current(command):
            return False
        if reason and rt.last_scene_id != ref:
            self._log(room_id, f"{info.get('name', entity_id)} ({reason})")
        rt.last_scene_id = ref
        self._capture_soon(ref, [room_id])
        self._notify()
        return True

    def _shows_smart_scene(self, entity_id: str) -> bool:
        """True while a room holding this light shows a Hue smart scene (chosen, or its default scene on Auto): Hue's
        own changes are part of it."""
        for rid in self.rooms_of(entity_id):
            rt = self.runtime.get(rid)
            sid = rt.override_scene_id if rt and rt.override_scene_id else None
            if sid is None and (self.store.get("rooms", rid) or {}).get("default_scene"):
                sid = self.scheduled_scene_id(rid)
            if is_ref(sid) and self.external_info(sid).get("smart"):
                return True
        return False

    @callback
    def _on_registry_update(self, event: Event) -> None:
        """Keep starred Hue/HA scene references in step with entity renames and removals."""
        data = event.data
        old = data.get("old_entity_id")
        if data.get("action") == "update" and old and data.get("entity_id") != old:
            src, dst = REF + old, REF + data["entity_id"]
        elif data.get("action") == "remove":
            src, dst = REF + data.get("entity_id", ""), None
        else:
            return
        changed = False
        for room in self.store.data["rooms"].values():
            for key in ("favorites_add", "favorites_order"):
                if src in (room.get(key) or []):
                    room[key] = [dst if x == src else x for x in room[key] if dst or x != src]
                    changed = True
            if room.get("default_scene") == src:
                room["default_scene"] = dst
                changed = True
        if changed:
            self.store.async_delay_save()
            self._notify(config=True)

    async def async_room_off(
        self, room_id: str, transition: float | None = None, respect_external: bool = False, fade: Any = None,
        reason: str | None = None, targets: set[str] | None = None,
    ) -> None:
        if self._stopped or not self.room_enabled(room_id):
            return
        self._end_room_command(room_id)
        if reason and self.room_is_on(room_id):
            self._log(room_id, f"off ({reason})")
        if transition is None:
            transition = self._fade(room_id, "off", fade)
        ctx = self._ctx()
        lights, others = [], []
        self._scene_off.difference_update(self.room_lights(room_id))
        for entity_id in self.room_lights(room_id):
            if targets is not None and entity_id not in targets:
                continue
            if respect_external and entity_id in self.external:
                continue
            if entity_id.startswith("light."):
                self._expect_set(entity_id, None, transition)
                lights.append(entity_id)
            else:
                others.append(entity_id)
        await self._send_off(lights, transition, ctx)
        if others:
            await self.hass.services.async_call(
                "homeassistant", "turn_off", {"entity_id": others}, blocking=False, context=ctx
            )

    def clear_external(self, room_id: str) -> None:
        for e in self.room_lights(room_id):
            self.external.discard(e)
            self.external_cause.pop(e, None)

    async def async_set_override(
        self, room_id: str, scene_id: str | None, apply: bool = True, fade: Any = None,
        reason: str | None = None, hold: str = HOLD_UNTIL_OFF, duration: float | None = None,
    ) -> None:
        rt = self.runtime.setdefault(room_id, RoomRuntime())
        self._cancel_hold(rt)
        # Auto can be selected while a relay is starting and no lamp reports on yet.
        if not scene_id or not apply:
            self._invalidate_command(rt)
        rt.manual_revision += 1
        self._cancel_motion(rt)
        rt.override_scene_id = scene_id
        rt.hold = hold if scene_id else HOLD_UNTIL_OFF
        if scene_id and hold == HOLD_DURATION and duration:
            rt.hold_until = time.time() + duration
            self._arm_hold_timer(room_id, duration)
        self.clear_external(room_id)
        if apply:
            if scene_id:
                await self.async_apply_scene(room_id, scene_id, fade=fade, reason=reason)
            elif self.room_is_on(room_id):
                await self.async_apply_scene(
                    room_id, self.scheduled_scene_id(room_id), only_on=True, reason=reason or "Auto"
                )
        self._notify()

    # ------------------------------------------------------------------ holds / hand-back
    def _cancel_hold(self, rt: RoomRuntime) -> None:
        if rt.hold_cancel:
            rt.hold_cancel()
            rt.hold_cancel = None
        rt.hold_until = None
        rt.media_owner = None

    def _arm_hold_timer(self, room_id: str, seconds: float) -> None:
        rt = self.runtime.setdefault(room_id, RoomRuntime())
        if rt.hold_cancel:
            rt.hold_cancel()

        @callback
        def expire(_: datetime) -> None:
            rt.hold_cancel = None
            self._spawn(self.async_release(room_id, "hold ended"))

        rt.hold_cancel = async_call_later(self.hass, seconds, expire)

    async def async_release(self, room_id: str, reason: str = "released") -> None:
        """End a held scene: the room goes back to its plan (lights that are on follow)."""
        rt = self.runtime.get(room_id)
        if rt is None or not rt.override_scene_id:  # a media timer can outlive a deleted room
            return
        self._cancel_hold(rt)
        rt.override_scene_id = None
        rt.hold = HOLD_UNTIL_OFF
        if self.room_is_on(room_id):
            await self.async_apply_scene(
                room_id, self.scheduled_scene_id(room_id), only_on=True, respect_external=True,
                reason=f"back to plan, {reason}",
            )
        self._notify()

    async def async_resume_lights(self, entity_ids: list[str], apply: bool = True) -> None:
        """Hand individual lights back. Lights that weren't overridden are untouched."""
        for entity_id in entity_ids:
            if entity_id not in self.external:
                continue
            self.external.discard(entity_id)
            room_id = next(iter(self.rooms_of(entity_id, enabled_only=True)), None)
            if not room_id:
                continue
            self._log(room_id, f"{self._friendly(entity_id)} handed back")
            st = self.hass.states.get(entity_id)
            if apply and st and st.state == STATE_ON:
                rt = self.runtime.setdefault(room_id, RoomRuntime())
                await self.async_apply_scene(
                    room_id, rt.last_scene_id or self.current_scene_id(room_id), lights=[entity_id], skip_relays=True
                )
        self._notify()

    async def async_resume_room(self, room_id: str, apply: bool = True) -> None:
        """Hand a room back: clear outside changes and any held scene."""
        rt = self.runtime.setdefault(room_id, RoomRuntime())
        changed = [e for e in self.room_lights(room_id) if e in self.external]
        if not changed and not rt.override_scene_id:
            return
        self.clear_external(room_id)
        self._cancel_hold(rt)
        rt.override_scene_id = None
        rt.hold = HOLD_UNTIL_OFF
        self._log(room_id, "handed back to Light Manager")
        if apply and self.room_is_on(room_id):
            await self.async_apply_scene(room_id, self.scheduled_scene_id(room_id), only_on=True)
        self._notify()

    # ------------------------------------------------------------------ name resolution (services)
    def resolve_scene(self, ref: str | None) -> str | None:
        if not ref:
            return None
        scenes = self.store.items("scenes")
        if ref in scenes:
            return ref
        ref_l = ref.strip().lower()
        return next((sid for sid, s in scenes.items() if s["name"].strip().lower() == ref_l), None)

    def resolve_rooms(self, rooms: list[str] | None = None, areas: list[str] | None = None,
                      lights: list[str] | None = None) -> list[str]:
        out: list[str] = []
        all_rooms = self.store.items("rooms")
        for ref in rooms or []:
            ref_l = ref.strip().lower()
            rid = ref if ref in all_rooms else next(
                (r for r in all_rooms if self.room_name(r).strip().lower() == ref_l
                 or (all_rooms[r].get("area_id") or "") == ref), None)
            if rid:
                out.append(rid)
        for area in areas or []:
            out += [r for r, room in all_rooms.items() if room.get("area_id") == area]
        for light in lights or []:
            out += [r for r in all_rooms if light in self.room_lights(r)]
        return [r for r in dict.fromkeys(out) if self.room_enabled(r)]

    # ------------------------------------------------------------------ logbook
    def _friendly(self, entity_id: str) -> str:
        st = self.hass.states.get(entity_id)
        return str((st.attributes.get("friendly_name") if st else None) or entity_id).strip()

    @callback
    def _log(self, room_id: str, message: str) -> None:
        if "logbook" not in self.hass.config.components:
            return
        from homeassistant.components.logbook import async_log_entry  # noqa: PLC0415

        entity_id = er.async_get(self.hass).async_get_entity_id("select", DOMAIN, f"{DOMAIN}_{room_id}_scene")
        async_log_entry(self.hass, self.room_name(room_id), message, DOMAIN, entity_id)

    @callback
    def _log_control(self, room_id: str, what: str, source: str) -> None:
        """A logbook line on each of the room's lights naming the control that changed them, e.g. "Laundry turned on
        by Laundry door (Light Manager)" (the lights' own state changes carry only Light Manager's context)."""
        if "logbook" not in self.hass.config.components:
            return
        from homeassistant.components.logbook import async_log_entry  # noqa: PLC0415

        for entity_id in self.room_lights(room_id):
            async_log_entry(self.hass, self.room_name(room_id), f"{what} by {source} (Light Manager)", DOMAIN, entity_id)

    def _log_control_change(self, room_id: str, source: str, was_on: bool, last: str | None) -> None:
        """After a control's action: log what changed in the room (turned on / off, another scene), if anything."""
        rt = self.runtime.get(room_id)
        now_on = self.room_is_on(room_id) or self._turning_on(room_id)
        scene = rt.last_scene_id if rt else None
        if was_on and not now_on:
            self._log_control(room_id, "turned off", source)
        elif now_on and not was_on:
            name = self._scene_label(scene)
            self._log_control(room_id, f"turned on ({name})" if name else "turned on", source)
        elif now_on and scene != last and (name := self._scene_label(scene)):
            self._log_control(room_id, f"set to {name}", source)

    def _scene_label(self, scene_id: str | None) -> str | None:
        if is_ref(scene_id):
            return self._friendly(ref_entity(str(scene_id)))
        scene = self._scene(scene_id)
        return scene.get("name") if scene else None

    def _scene(self, scene_id: str | None) -> dict[str, Any] | None:
        if scene_id == PREVIEW_ID:
            return self._preview
        return self.store.get("scenes", scene_id)

    # ------------------------------------------------------------------ status for UI
    def _room_entities(self, room_id: str) -> dict[str, Any]:
        reg = er.async_get(self.hass)
        scenes = []
        for scene in self.scenes_for_room(room_id):
            eid = reg.async_get_entity_id("scene", DOMAIN, f"{DOMAIN}_{room_id}_{scene['id']}")
            entry = reg.async_get(eid) if eid else None
            if entry and not entry.disabled_by:
                scenes.append(eid)
        return {
            "select_entity": reg.async_get_entity_id("select", DOMAIN, f"{DOMAIN}_{room_id}_scene"),
            "scene_entities": scenes,
        }

    def status(self) -> dict[str, Any]:
        rooms = {}
        elevation = self.sun_elevation()
        ent_reg = er.async_get(self.hass)
        for room_id, room in self.store.items("rooms").items():
            rt = self.runtime.get(room_id) or RoomRuntime()
            lights = self.room_lights(room_id)
            rooms[room_id] = {
                "name": self.room_name(room_id),
                "enabled": self.room_enabled(room_id),
                "lights": lights,
                "area_lights": self.area_lights(room["area_id"]) if room.get("area_id") else [],
                "relay_candidates": self.relay_candidates(room["area_id"]) if room.get("area_id") else [],
                "relay_labels": self.relay_labels(room_id),
                "external": [e for e in lights if e in self.external],
                "external_causes": {e: self.external_cause[e] for e in lights if e in self.external and e in self.external_cause},
                "favourites": self.favourite_scene_ids(room_id),
                "favourites_suggested": self.room_favourites(room_id)[1],
                "external_favs": {r: self.external_info_for(room_id, r) for r in self.favourite_scene_ids(room_id) if is_ref(r)},
                **self._room_entities(room_id),
                "on": self.room_is_on(room_id),
                "override_scene_id": rt.override_scene_id,
                "hold": rt.hold if rt.override_scene_id else None,
                "hold_until": rt.hold_until,
                "scheduled_scene_id": self.scheduled_scene_id(room_id),
                "current_scene_id": self.current_scene_id(room_id),
                "dynamic": rt.dyn_cancel is not None,
                # estimated commands/s of the changing scene it shows (network health)
                "dyn_load": self._room_load(room_id, rt) if rt.dyn_cancel is not None else None,
                "color_capable": self.room_color_capable(room_id),
                "roles": {e: self.light_role(room_id, e) for e in lights if e.startswith("light.")},
                "motion_on": rt.motion_on,
                "adjust": round(self.room_adjust(room_id, elevation)),
                # lights from the Hue integration (the scene editor's fast-change note mentions Hue only for these)
                "hue_lights": [e for e in lights if (entry := ent_reg.async_get(e)) and entry.platform == "hue"],
            }
        schedules = {}
        now = dt_util.now()
        for sid, sched in self.store.items("schedules").items():
            try:
                period = self.active_period(sched, now)
                nxt = self.next_boundary(sched, now)
                starts = {
                    p["id"]: start.isoformat() if start is not None else None
                    for start, p in self._period_times(sched, now) if p.get("id")
                }
            except Exception:  # noqa: BLE001 - one bad plan must not break the panel
                _LOGGER.exception("Can't read plan %s", sched.get("name"))
                period, nxt, starts = None, None, {}
            schedules[sid] = {
                "active_period_id": period.get("id") if period else None,
                "next_change": nxt.isoformat() if nxt else None,
                "period_starts": starts,
            }
        return {"rooms": rooms, "schedules": schedules, "now": now.isoformat(), "daylight": self.daylight(),
                "networks": self.health.networks(), "scene_flags": self.health.scene_flags()}

    def _room_load(self, room_id: str, rt: RoomRuntime) -> float | None:
        scene = self._scene(rt.last_scene_id)
        return self.scene_load(room_id, scene)["rate"] if scene else None
