"""Races and leaks found in the 2026-12 code review: overlapping runs, saves during runs, work after unload,
out-of-order background results and caches that only grew."""

import asyncio
from contextlib import contextmanager
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from custom_components.light_manager.const import DOMAIN, SIGNAL_UPDATED
from custom_components.light_manager.engine import EXT_LOOKS_PER_ROOM

from .test_engine import COLOR, add, setup

async def _relay_room(hass: HomeAssistant, data):
    """A room behind a wall-switch relay that is off; its bulb stays unavailable until `lights_back()`."""
    hass.states.async_set("light.a", "unavailable", COLOR)
    hass.states.async_set("switch.relay", "off")

    async def relay_on(call):
        hass.states.async_set("switch.relay", "on", context=call.context)

    hass.services.async_register("switch", "turn_on", relay_on)
    on_calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    async_mock_service(hass, "scene", "create")
    async_mock_service(hass, "scene", "turn_on")
    s1 = await add(data, "scenes", {"name": "One", "brightness": 30})
    s2 = await add(data, "scenes", {"name": "Two", "brightness": 70})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "relays": [{"entity_id": "switch.relay"}]})
    return room, s1, s2, on_calls


@contextmanager
def _relay_wait():
    """Pause only the engine's relay sleep. Let HA and the test keep their own event loop timing."""
    entered, release = asyncio.Event(), asyncio.Event()

    async def sleep(_seconds):
        entered.set()
        await release.wait()

    with patch("custom_components.light_manager.engine.asyncio", wraps=asyncio) as engine_loop:
        engine_loop.sleep = sleep
        try:
            yield entered, release
        finally:
            release.set()


async def test_newer_apply_wins_over_one_waiting_for_relays(hass: HomeAssistant):
    data = await setup(hass)
    room, s1, s2, on_calls = await _relay_room(hass, data)
    with _relay_wait() as (entered, gate):
        first = hass.async_create_task(data.engine.async_apply_scene(room["id"], s1["id"]))
        await asyncio.wait_for(entered.wait(), 5)
        # the relay is on now, so this run doesn't wait: it sends straight away
        assert await data.engine.async_apply_scene(room["id"], s2["id"])
        hass.states.async_set("light.a", "on", COLOR, context=data.engine._ctx())
        gate.set()
        assert await first is False  # the older run gave up instead of landing last
    await hass.async_block_till_done()
    sent = [c.data.get("brightness_pct") for c in on_calls]
    assert sent == [70]
    assert data.engine.runtime[room["id"]].last_scene_id == s2["id"]


async def test_off_during_relay_wait_keeps_room_off(hass: HomeAssistant):
    data = await setup(hass)
    room, s1, _, on_calls = await _relay_room(hass, data)
    with _relay_wait() as (entered, gate):
        run = hass.async_create_task(data.engine.async_apply_scene(room["id"], s1["id"]))
        await asyncio.wait_for(entered.wait(), 5)
        await data.engine.async_room_off(room["id"])
        gate.set()
        assert await run is False
    await hass.async_block_till_done()
    assert on_calls == []


async def test_preview_end_cancels_a_preview_waiting_for_relays(hass: HomeAssistant):
    data = await setup(hass)
    room, s1, _, on_calls = await _relay_room(hass, data)
    with _relay_wait() as (entered, gate):
        preview = hass.async_create_task(data.engine.async_preview(room["id"], {"brightness": 55}))
        await asyncio.wait_for(entered.wait(), 5)
        await data.engine.async_preview_end(restore=False)
        gate.set()
        await preview
    await hass.async_block_till_done()
    assert on_calls == []


async def test_unload_during_reload_leaves_no_listeners(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("input_boolean.sw", "off")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await add(data, "bindings", {"name": "Sw", "kind": "state", "rooms": [room["id"]],
                                 "config": {"entity_id": "input_boolean.sw"}, "action": {"type": "toggle"}})
    engine = data.engine
    real_attach = engine._attach_binding

    async def attach_then_unload(binding):
        await real_attach(binding)
        await engine.async_stop()  # the integration unloads while this reload is still running

    with patch.object(engine, "_attach_binding", attach_then_unload):
        await engine.async_reload()
    assert engine._unsubs == []
    assert engine._schedule_unsub is None


async def test_no_plan_timer_after_stop(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    plan = next(iter(data.store.items("schedules").values()))
    plan["rooms"] = [room["id"]]
    await data.engine.async_reload()
    assert data.engine._schedule_unsub is not None
    await data.engine.async_stop()
    data.engine._schedule_next_boundary()  # what a plan change still running at unload does when it finishes
    assert data.engine._schedule_unsub is None


async def test_older_button_scan_does_not_overwrite_newer(hass: HomeAssistant):
    data = await setup(hass)
    started, slow = asyncio.Event(), asyncio.Event()
    results = iter([("old", slow), ("new", None)])

    async def scan(_hass):
        found, wait = next(results)
        if wait:
            started.set()
            await wait.wait()
        return [found]

    with patch("custom_components.light_manager.engine.button_devices", scan):
        first = hass.async_create_task(data.engine.async_refresh_buttons())
        await asyncio.wait_for(started.wait(), 5)
        await data.engine.async_refresh_buttons()
        slow.set()
        await first
    assert data.engine.button_devices == ["new"]


async def test_panel_writes_are_counted_as_config_changes(hass: HomeAssistant, hass_ws_client):
    """Check each write path. test_config_writers_and_action_order checks a real overlapping run."""
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    scene = next(iter(data.store.items("scenes").values()))
    seen: list[int] = []
    real_save = data.store.async_save

    async def save():
        seen.append(data.engine._changes)
        await real_save()

    client = await hass_ws_client(hass)
    with patch.object(data.store, "async_save", save):
        for i, msg in enumerate([
            {"type": f"{DOMAIN}/favourite", "scene_id": scene["id"], "room_id": room["id"], "on": True},
            {"type": f"{DOMAIN}/settings", "fade_on": 2},
            {"type": f"{DOMAIN}/restore_defaults"},
            {"type": f"{DOMAIN}/import", "undo": True},
        ], start=1):
            seen.clear()
            await client.send_json({"id": i, **msg})
            assert (await client.receive_json())["success"]
            assert seen and all(n > 0 for n in seen), msg["type"]


async def test_one_status_per_update_for_all_panels(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    clients = [await hass_ws_client(hass) for _ in range(3)]
    for c in clients:
        await c.send_json({"id": 1, "type": f"{DOMAIN}/subscribe"})
        assert (await c.receive_json())["success"]
        await c.receive_json()  # the first payload
    calls = 0
    real_status = data.engine.status

    def status():
        nonlocal calls
        calls += 1
        return real_status()

    with patch.object(data.engine, "status", status):
        data.engine.flush()
        for c in clients:
            assert (await c.receive_json())["event"]["status"]
    assert calls == 1


async def test_memo_only_lives_during_an_update(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    inside = []

    @callback
    def read() -> None:
        inside.append(data.engine.scenes_for_room(room["id"]) is data.engine.scenes_for_room(room["id"]))

    async_dispatcher_connect(hass, SIGNAL_UPDATED, read)
    data.engine.flush()
    assert inside == [True]  # shared while entities and panels read it
    assert data.engine.scenes_for_room(room["id"]) is not data.engine.scenes_for_room(room["id"])


async def test_stale_cause_and_deleted_room_release(hass: HomeAssistant):
    data = await setup(hass)
    engine = data.engine
    engine.external_cause["light.a"] = "automation: Old"
    engine._mark_external("light.a", Context(), log=False)
    assert "light.a" not in engine.external_cause
    await engine.async_release("gone")
    assert "gone" not in engine.runtime


async def test_caches_pruned_on_reload(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    engine = data.engine
    data.store.cache["ext_looks"] = {
        "deleted_room": {"entity:scene.x": {"colours": [[1, 2, 3]], "brightness": 50, "at": 1}},
        room["id"]: {f"entity:scene.s{i}": {"colours": [[i, 0, 0]], "brightness": 50, "at": i} for i in range(40)},
    }
    engine._level["light.gone"] = 40
    engine._native_fx["light.gone"] = "candle"
    engine._undo_guard["deleted_room"] = 1e12
    await engine.async_reload()
    looks = data.store.cache["ext_looks"]
    assert list(looks) == [room["id"]]
    assert len(looks[room["id"]]) == EXT_LOOKS_PER_ROOM
    assert "entity:scene.s39" in looks[room["id"]] and "entity:scene.s0" not in looks[room["id"]]
    assert "light.gone" not in engine._level and "light.gone" not in engine._native_fx
    assert "deleted_room" not in engine._undo_guard


async def test_light_room_index_follows_reload(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    r1 = await add(data, "rooms", {"name": "One", "lights": ["light.a"]})
    r2 = await add(data, "rooms", {"name": "Two", "lights": ["light.a"], "enabled": False})
    assert data.engine.rooms_of("light.a") == [r1["id"], r2["id"]]
    assert data.engine.rooms_of("light.a", enabled_only=True) == [r1["id"]]
    await data.store.async_delete("rooms", r1["id"])
    await data.engine.async_reload()
    assert data.engine.rooms_of("light.a") == [r2["id"]]
