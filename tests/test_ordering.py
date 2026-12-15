"""Ordering checks using real engine calls, explicitly gated at asynchronous boundaries."""

import asyncio
from datetime import timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.util import dt as dt_util

from .test_engine import COLOR, add, ents, setup


class Gate:
    """Pause a specific operation without patching the event loop's sleep function."""

    def __init__(self):
        self.started = asyncio.Event()
        self.release = asyncio.Event()

    async def wait(self, *_args, **_kwargs):
        self.started.set()
        await self.release.wait()
        return True

    async def entered(self):
        await asyncio.wait_for(self.started.wait(), 5)


async def rooms(hass, *, on=False):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    scene = await add(data, "scenes", {"name": "Test level", "brightness": 30})
    for rid in ("a", "b"):
        light = f"light.{rid}"
        hass.states.async_set(light, "on" if on else "off", COLOR)
        await add(data, "rooms", {"id": rid, "name": rid, "lights": [light], "default_scene": scene["id"]})
    return data, calls, scene["id"]


async def test_group_slider_from_off_with_slow_scene_completion(hass):
    """A slow scene service must not land after the slider and overwrite the requested level."""
    data = await setup(hass)
    scene = await add(data, "scenes", {"name": "Day", "brightness": 100, "color_mode": "color_temp",
                                       "color_temp_kelvin": 5000})
    white = {"supported_color_modes": ["color_temp"]}
    for rid, adjustment in (("a", 0), ("b", -25)):
        hass.states.async_set(f"light.{rid}", "off", white)
        await add(data, "rooms", {"id": rid, "name": rid, "lights": [f"light.{rid}"],
                                  "default_scene": scene["id"], "adjust_day": adjustment, "adjust_night": adjustment})

    release_scene = asyncio.Event()
    slider_landed = asyncio.Event()
    completed = []

    async def deliver(call):
        level = call.data["brightness_pct"]
        for entity in ents(call):
            if entity == "light.b" and level == 75:
                await release_scene.wait()
            completed.append((entity, level, call.data.get("color_temp_kelvin")))
            hass.states.async_set(entity, "on", {**white, "brightness": round(level * 255 / 100)}, context=call.context)
            if entity == "light.b" and level == 32:
                slider_landed.set()

    hass.services.async_register("light", "turn_on", deliver)
    try:
        await data.engine.async_run_action(["a", "b"], {"type": "brightness", "level": 32})
        await asyncio.wait_for(slider_landed.wait(), 5)
    finally:
        release_scene.set()
    await hass.async_block_till_done()
    assert [hass.states.get(e).attributes["brightness"] for e in ("light.a", "light.b")] == [82, 82], completed
    assert sorted(completed) == [("light.a", 32, 5000), ("light.b", 32, 5000)]
    assert not data.engine.external


async def test_off_supersedes_slider_during_startup(hass):
    data, calls, _ = await rooms(hass)
    engine = data.engine
    gate = Gate()
    with patch.object(engine, "_ensure_relays", gate.wait):
        slider = hass.async_create_task(engine.async_run_action(["a"], {"type": "brightness", "level": 82}))
        await gate.entered()
        await engine.async_run_action(["a"], {"type": "off"})
        gate.release.set()
        await slider
    await hass.async_block_till_done()
    assert calls == []
    assert not engine.runtime["a"].adjusted


async def test_relay_retry_never_resets_slider(hass):
    data, calls, _ = await rooms(hass)
    with patch.object(data.engine, "_ensure_relays", return_value=True):
        await data.engine.async_run_action(["a"], {"type": "brightness", "level": 82})
    await hass.async_block_till_done()
    assert [c.data["brightness_pct"] for c in calls] == [82]
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=6))
    await hass.async_block_till_done()
    assert [c.data["brightness_pct"] for c in calls] == [82, 82]


@pytest.mark.parametrize("action", [{"type": "off"}, {"type": "dim_down", "step": 10},
                                    {"type": "brightness", "level": 20}])
async def test_newer_command_invalidates_slider_retry(hass, action):
    data, calls, _ = await rooms(hass)
    off = async_mock_service(hass, "light", "turn_off")
    with patch.object(data.engine, "_ensure_relays", return_value=True):
        await data.engine.async_run_action(["a"], {"type": "brightness", "level": 82})
    await hass.async_block_till_done()
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 209}, context=calls[0].context)
    await hass.async_block_till_done()
    await data.engine.async_run_action(["a"], action)
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=6))
    await hass.async_block_till_done()
    assert calls[0].data["brightness_pct"] == 82
    if action["type"] == "off":
        assert len(calls) == len(off) == 1
    else:
        assert len(calls) == 2 and not off
        if action["type"] == "dim_down":
            assert calls[1].data["brightness_step_pct"] == -10
        else:
            assert calls[1].data["brightness_pct"] == 20


@pytest.mark.parametrize("interrupt", [True, False])
async def test_slider_waits_for_external_scene_and_respects_off(hass, interrupt):
    data, calls, _ = await rooms(hass)
    gate = Gate()
    hass.states.async_set("scene.movie", "scening", {"friendly_name": "Movie", "entity_id": ["light.a"]})
    hass.services.async_register("scene", "turn_on", gate.wait)
    await add(data, "rooms", {"id": "a", "name": "A", "lights": ["light.a"], "default_scene": "entity:scene.movie"})
    slider = hass.async_create_task(data.engine.async_run_action(["a"], {"type": "brightness", "level": 32}))
    await gate.entered()
    try:
        assert not calls and not slider.done()
        if interrupt:
            await data.engine.async_room_off("a")
    finally:
        gate.release.set()
    await slider
    await hass.async_block_till_done()
    assert [c.data["brightness_pct"] for c in calls] == ([] if interrupt else [32])
    if interrupt:
        assert data.engine.runtime["a"].last_scene_id != "entity:scene.movie"


async def test_slider_preserves_trim_and_scene_exclusions(hass):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", {"supported_color_modes": ["color_temp"]})
    scene = await add(data, "scenes", {"name": "Movie", "brightness": 90, "color_mode": "rgb",
                                       "rgb_color": [255, 20, 40], "white_only": {"mode": "off"}})
    await add(data, "rooms", {"id": "a", "name": "Pair", "lights": ["light.a", "light.b"],
                              "light_trims": {"light.a": 50}, "default_scene": scene["id"]})
    await data.engine.async_run_action(["a"], {"type": "brightness", "level": 32})
    await hass.async_block_till_done()
    assert len(calls) == 1 and ents(calls[0]) == ["light.a"]
    assert calls[0].data["rgb_color"] == [255, 20, 40]
    assert calls[0].data["brightness_pct"] == 16


@pytest.mark.parametrize("stop", [["a", "b"], ["b"]])
async def test_newer_off_reaches_later_rooms(hass, stop):
    data, calls, _ = await rooms(hass)
    engine = data.engine
    gate = Gate()

    async def settle(rid):
        if rid == "a":
            await gate.wait()
        return False

    with patch.object(engine, "_ensure_relays", settle):
        group = hass.async_create_task(engine.async_run_action(["a", "b"], {"type": "on"}))
        await gate.entered()
        await engine.async_run_action(stop, {"type": "off"})
        gate.release.set()
        await group
    await hass.async_block_till_done()
    assert [e for call in calls for e in ents(call)] == ([] if "a" in stop else ["light.a"])


async def test_disable_stops_clock_and_ignores_already_scheduled_tick(hass):
    data, calls, _ = await rooms(hass, on=True)
    scene = await add(data, "scenes", {"name": "Rotating", "type": "dynamic", "palette": [[1, 2, 3]], "interval": 2})
    engine = data.engine
    await engine.async_apply_scene("a", scene["id"])
    assert engine.runtime["a"].dyn_cancel
    role = engine.part_role("a", "light.a", scene)
    await hass.async_block_till_done()
    calls.clear()
    await engine._dynamic_step("a", scene["id"], role)
    await hass.async_block_till_done()
    assert len(calls) == 1
    await add(data, "rooms", {**data.store.get("rooms", "a"), "enabled": False})
    calls.clear()
    await engine._dynamic_step("a", scene["id"], role)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3))
    await hass.async_block_till_done()
    assert calls == []
    assert engine.runtime["a"].dyn_cancel is None


@pytest.mark.parametrize("staggered", [False, True])
async def test_delayed_step_rechecks_individual_light(hass, staggered):
    data, calls, _ = await rooms(hass, on=True)
    engine = data.engine
    await add(data, "rooms", {"id": "a", "name": "Pair", "lights": ["light.a", "light.b"]})
    scene = await add(data, "scenes", {"name": "Pair scene", "type": "dynamic", "palette": [[40, 20, 1]]})
    await engine.async_apply_scene("a", scene["id"])
    await hass.async_block_till_done()
    calls.clear()
    items = [(e, {"brightness_pct": 40}) for e in ("light.a", "light.b")]
    if staggered:
        await engine._send_part("a", scene["id"], "colour", {"timing": "turns"}, items, 1, 4)
        assert engine.runtime["a"].dyn_pending
        hass.states.async_set("light.b", "off", COLOR)
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3))
    else:
        net = engine.health.net_id("light.a")
        with patch.object(engine.health, "throttled", return_value=True):
            engine._send_dynamic("a", scene["id"], "colour", items, 1)
        assert engine.sender.waiting(net) == 2
        hass.states.async_set("light.b", "off", COLOR)
        engine.sender.drain(net)
    await hass.async_block_till_done()
    assert [e for call in calls for e in ents(call)] == ["light.a"]
    assert not engine.runtime["a"].dyn_pending


async def test_stop_preview_during_snapshot(hass):
    data, calls, _ = await rooms(hass)
    gate = Gate()
    hass.services.async_register("scene", "create", gate.wait)
    restored = async_mock_service(hass, "scene", "turn_on")
    engine = data.engine
    preview = hass.async_create_task(engine.async_preview("a", {"brightness": 55}))
    await gate.entered()
    try:
        await asyncio.wait_for(engine.async_preview_end(True), 5)
    finally:
        gate.release.set()
    await preview
    await hass.async_block_till_done()
    assert not calls and not restored and engine._preview is None


async def test_preview_cannot_consume_bulk_undo(hass):
    data, _, _ = await rooms(hass)
    created = async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    engine = data.engine
    await engine.async_preview("a", {"brightness": 55})
    await engine.async_snapshot(["b"])
    await engine.async_preview_end(True)
    assert engine.runtime["a"].last_scene_id is None
    assert await engine.async_undo()
    assert not await engine.async_undo()
    names = [call.data["scene_id"] for call in created]
    assert len(set(names)) == 2
    assert [call.data["entity_id"] for call in restored] == [f"scene.{name}" for name in names]


async def test_door_closes_while_relay_settles(hass):
    data, _, _ = await rooms(hass)
    hass.states.async_set("binary_sensor.door", "off")
    off = async_mock_service(hass, "light", "turn_off")
    await add(data, "bindings", {"kind": "motion", "name": "Door", "rooms": ["a"],
                                 "config": {"entities": ["binary_sensor.door"], "off_delay": 30}})
    gate = Gate()
    with patch.object(data.engine, "_ensure_relays", gate.wait):
        hass.states.async_set("binary_sensor.door", "on")
        await gate.entered()
        hass.states.async_set("binary_sensor.door", "off")
        gate.release.set()
        await hass.async_block_till_done()
    assert not off
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=32))
    await hass.async_block_till_done()
    assert len(off) == 1 and ents(off[0]) == ["light.a"]


async def test_motion_startup_superseded_in_one_room_only(hass):
    data, calls, sid = await rooms(hass)
    hass.states.async_set("binary_sensor.door", "off")
    off = async_mock_service(hass, "light", "turn_off")
    await add(data, "bindings", {"kind": "motion", "name": "Door", "rooms": ["a", "b"],
                                 "config": {"entities": ["binary_sensor.door"], "off_delay": 30}})
    gate = Gate()

    async def settle(room):
        if room == "a" and not gate.started.is_set():
            await gate.wait()
        return False

    with patch.object(data.engine, "_ensure_relays", settle):
        hass.states.async_set("binary_sensor.door", "on")
        await gate.entered()
        try:
            assert data.engine.runtime["b"].motion_on
            await data.engine.async_set_override("a", sid)
            hass.states.async_set("binary_sensor.door", "off")
        finally:
            gate.release.set()
        await hass.async_block_till_done()
    assert not data.engine.runtime["a"].motion_on
    assert sorted(e for call in calls for e in ents(call)) == ["light.a", "light.b"]
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=32))
    await hass.async_block_till_done()
    assert [e for call in off for e in ents(call)] == ["light.b"]


async def test_media_timer_cannot_release_newer_hold(hass):
    data, _, sid = await rooms(hass, on=True)
    hass.states.async_set("media_player.tv", "idle")
    await add(data, "bindings", {"kind": "media", "name": "TV", "rooms": ["a"],
                                 "config": {"entity_id": "media_player.tv", "return_after": 1,
                                            "states": {"playing": {"type": "scene", "scene_id": sid}}}})
    hass.states.async_set("media_player.tv", "playing")
    await hass.async_block_till_done()
    hass.states.async_set("media_player.tv", "paused")
    await hass.async_block_till_done()
    # Even the same scene can have a new owner.
    await data.engine.async_set_override("a", sid, hold="until_released")
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=70))
    await hass.async_block_till_done()
    assert data.engine.runtime["a"].override_scene_id == sid


async def test_config_writers_and_action_order(hass, hass_ws_client):
    data, calls, sid = await rooms(hass)
    client = await hass_ws_client(hass)
    gate = Gate()
    action_started = asyncio.Event()
    real_save = data.store.async_save
    wait_settled = data.engine._wait_settled
    saved = []

    async def save():
        saved.append(data.store.get("scenes", sid)["brightness"])
        if len(saved) == 1:
            await gate.wait()
        await real_save()

    async def wait_for_config():
        action_started.set()
        await wait_settled()

    async def edit(msg_id, level):
        await client.send_json({"id": msg_id, "type": "light_manager/save", "collection": "scenes",
                                "item": {"id": sid, "name": "Test level", "brightness": level}})

    with patch.object(data.store, "async_save", save), patch.object(data.engine, "_wait_settled", wait_for_config):
        await edit(1, 40)
        await gate.entered()
        try:
            await edit(2, 60)
            await client.send_json({"id": 3, "type": "light_manager/run", "rooms": ["a"], "action": {"type": "on"}})
            await asyncio.wait_for(action_started.wait(), 5)
            assert saved == [40]
            assert data.store.get("scenes", sid)["brightness"] == 40
            assert not calls
        finally:
            gate.release.set()
        results = [await client.receive_json() for _ in range(3)]
    await hass.async_block_till_done()
    assert {r["id"] for r in results if r["success"]} == {1, 2, 3}, results
    assert saved == [40, 60]
    assert [c.data["brightness_pct"] for c in calls] == [60]


async def test_preview_owned_by_one_panel_until_disconnect(hass, hass_ws_client):
    data, calls, _ = await rooms(hass)
    async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    owner, other = await hass_ws_client(hass), await hass_ws_client(hass)
    await owner.send_json({"id": 1, "type": "light_manager/subscribe"})
    assert (await owner.receive_json())["success"]
    await owner.receive_json()  # initial payload
    draft = {"type": "light_manager/preview", "room_id": "a", "scene": {"brightness": 55}}
    await owner.send_json({"id": 2, **draft})
    assert (await owner.receive_json())["success"]
    await other.send_json({"id": 1, **draft})
    assert (await other.receive_json())["error"]["code"] == "preview_unavailable"
    await other.send_json({"id": 2, "type": "light_manager/preview_end", "restore": True})
    assert (await other.receive_json())["success"]
    assert not restored and data.engine._preview
    await owner.close()
    await hass.async_block_till_done()
    assert len(calls) == len(restored) == 1 and data.engine._preview is None


async def test_off_during_preview_prevents_restore_or_late_update(hass):
    data, calls, _ = await rooms(hass, on=True)
    async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    engine = data.engine
    assert await engine.async_preview("a", {"brightness": 55})
    await engine.async_room_off("a")
    assert not await engine.async_preview("a", {"brightness": 60}, update=True)
    await engine.async_preview_end(True)
    await hass.async_block_till_done()
    assert len(calls) == 1 and not restored


async def test_preview_edits_during_startup_use_latest_value(hass):
    data, calls, _ = await rooms(hass)
    async_mock_service(hass, "scene", "create")
    gate = Gate()
    engine = data.engine
    with patch.object(engine, "_ensure_relays", gate.wait):
        first = hass.async_create_task(engine.async_preview("a", {"brightness": 55}))
        await gate.entered()
        try:
            assert await engine.async_preview("a", {"brightness": 60}, update=True)
            assert not calls
        finally:
            gate.release.set()
        assert await first
    await hass.async_block_till_done()
    assert [c.data["brightness_pct"] for c in calls] == [60]


async def test_websocket_undo_rejects_stale_revision_and_preview_conflict(hass, hass_ws_client):
    await rooms(hass)
    async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    client = await hass_ws_client(hass)

    async def request(msg_id, operation, **fields):
        await client.send_json({"id": msg_id, "type": f"light_manager/{operation}", **fields})
        response = await client.receive_json()
        assert response["id"] == msg_id
        return response

    assert (await request(1, "preview", room_id="a", scene={"brightness": 40}))["success"]
    assert (await request(2, "snapshot", rooms=["a"]))["error"]["code"] == "preview_active"
    old = (await request(3, "snapshot", rooms=["b"]))["result"]["revision"]
    new = (await request(4, "snapshot", rooms=["b"]))["result"]["revision"]
    assert new != old
    assert (await request(5, "undo", revision=old))["result"] == {"undone": False}
    assert not restored
    assert (await request(6, "undo", revision=new))["result"] == {"undone": True}
    assert (await request(7, "undo", revision=new))["result"] == {"undone": False}
    assert (await request(8, "preview_end", restore=True))["success"]
    assert [c.data["entity_id"] for c in restored] == ["scene.light_manager_undo", "scene.light_manager_preview"]


async def test_expired_undo_cannot_restore_a_newer_snapshot(hass):
    data, _, _ = await rooms(hass)
    async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    old = await data.engine.async_snapshot(["a"])
    latest = await data.engine.async_snapshot(["b"])
    assert not await data.engine.async_undo(old)
    assert not restored
    assert await data.engine.async_undo(latest)
    assert len(restored) == 1


async def test_interval_edit_replaces_old_clock(hass):
    data, calls, _ = await rooms(hass, on=True)
    scene = await add(data, "scenes", {"name": "Clock", "type": "dynamic", "interval": 2, "palette": [[1, 2, 3]]})
    await data.engine.async_apply_scene("a", scene["id"])
    await add(data, "scenes", {**scene, "interval": 10})
    await hass.async_block_till_done()
    calls.clear()
    now = dt_util.utcnow()
    async_fire_time_changed(hass, now + timedelta(seconds=3))
    await hass.async_block_till_done()
    assert not calls
    async_fire_time_changed(hass, now + timedelta(seconds=11))
    await hass.async_block_till_done()
    assert len(calls) == 1


@pytest.mark.parametrize("disable", [True, False])
async def test_pending_motion_timer_only_survives_unrelated_reload(hass, disable):
    data, _, _ = await rooms(hass)
    off = async_mock_service(hass, "light", "turn_off")
    hass.states.async_set("binary_sensor.door", "off")
    await add(data, "bindings", {"kind": "motion", "name": "Door", "rooms": ["a"],
                                 "config": {"entities": ["binary_sensor.door"], "off_delay": 30}})
    hass.states.async_set("binary_sensor.door", "on")
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.door", "off")
    await hass.async_block_till_done()
    assert data.engine.runtime["a"].motion_off_cancel
    rid = "a" if disable else "b"
    await add(data, "rooms", {**data.store.get("rooms", rid), "enabled": False})
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=32))
    await hass.async_block_till_done()
    assert len(off) == (0 if disable else 1)
