"""Operation counts for simulated rooms. Wall-clock timings are informational only."""

import json
from statistics import median
from time import perf_counter
from unittest.mock import Mock, patch

import pytest

from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er

from custom_components.light_manager.const import DOMAIN
from custom_components.light_manager.scene import RoomScene
from custom_components.light_manager.select import RoomSceneSelect
from custom_components.light_manager.websocket_api import ws_subscribe

from .test_engine import COLOR, _area_with_lights, setup
from .test_flicker import _room


@pytest.mark.parametrize("size", [8, 16, 32])
async def test_one_flicker_tick_per_light(hass, size):
    data = await setup(hass)
    engine = data.engine
    lights = [f"light.l{i}" for i in range(size)]
    scene, _, room = await _room(hass, data, {
        "brightness": 80, "flicker": {"on": True, "low": 50, "high": 100},
    }, lights)
    for i in range(100):
        hass.states.async_set(f"light.l{i}", "on", COLOR, context=engine._ctx())
    rid, sid = room["id"], scene["id"]
    engine.runtime[rid].last_scene_id = sid
    sender = engine.sender
    with (
        patch.object(engine, "_flicker_next") as schedule,
        patch.object(engine, "sun_elevation", return_value=10),
        patch("custom_components.light_manager.engine_dynamic.random.uniform", side_effect=lambda a, b: (a + b) / 2),
        patch.object(engine, "part_role", wraps=engine.part_role) as roles,
        patch.object(sender, "group_candidates", wraps=sender.group_candidates) as scans,
        patch.object(sender, "_fire") as fire,
    ):
        for i, light in enumerate(lights):
            await engine._flicker_step(rid, sid, "accent", light, i)
    print(f"Flicker {size}: roles={roles.call_count} scans={scans.call_count} sends={fire.call_count}")
    assert [c.args[1] for c in fire.call_args_list] == [
        {"entity_id": [light], "brightness_pct": 60, "transition": 0.9} for light in lights
    ]
    assert schedule.call_count == size
    assert roles.call_count <= size
    assert scans.call_count == 0


async def test_flicker_rechecks_target_before_each_send(hass):
    data = await setup(hass)
    engine = data.engine
    scene, _, room = await _room(hass, data, {"brightness": 80, "flicker": {"on": True}})
    rid, sid = room["id"], scene["id"]
    engine.runtime[rid].last_scene_id = sid
    for light in ("light.l1", "light.l2", "light.other"):
        hass.states.async_set(light, "on", COLOR, context=engine._ctx())
    with patch.object(engine, "_flicker_next") as schedule, patch.object(engine.sender, "_fire") as fire:
        engine.external.add("light.l1")
        assert await engine._flicker_step(rid, sid, "accent", "light.l1", 0)
        engine.external.clear()
        with patch.object(engine, "_fading_off", side_effect=lambda e: e == "light.l1"):
            assert await engine._flicker_step(rid, sid, "accent", "light.l1", 0)
        assert await engine._flicker_step(rid, sid, "accent", "light.other", 0) is None
        assert await engine._flicker_step(rid, sid, "main", "light.l1", 0) is None
        assert schedule.call_count == 2 and not fire.called
        assert await engine._flicker_step(rid, sid, "accent", "light.l1", 0)
        assert fire.call_count == 1 and fire.call_args.args[1]["entity_id"] == ["light.l1"]


async def test_one_room_update(hass, monkeypatch):
    writes = []

    def trace(method):
        @callback
        def write(entity):
            writes.append(entity.entity_id)
            return method(entity)
        return write

    for cls in (RoomScene, RoomSceneSelect):
        monkeypatch.setattr(cls, "async_write_ha_state", trace(cls.async_write_ha_state))
    data = await setup(hass)
    engine = data.engine
    for i in range(8):
        light = f"light.l{i}"
        hass.states.async_set(light, "on", COLOR)
        await data.store.async_upsert("rooms", {"id": f"r{i}", "name": f"Room {i}", "lights": [light]})
    await engine.async_reload()
    await hass.async_block_till_done()
    client = Mock()
    client.subscriptions = {}
    ws_subscribe(hass, client, {"id": 1, "type": f"{DOMAIN}/subscribe", "compact": True})
    initial = client.send_message.call_args.args[0]["event"]
    ids = list(initial["scenes"])[:2]
    times, sizes, counts = [], [], []
    for step in range(11):
        rt = engine.runtime["r0"]
        rt.override_scene_id = rt.last_scene_id = ids[step % 2]
        writes.clear()
        start = perf_counter()
        engine.flush()
        times.append(1000 * (perf_counter() - start))
        counts.append(len(writes))
        event = client.send_message.call_args.args[0]["event"]
        sizes.append(len(json.dumps(event, separators=(",", ":")).encode()))
        assert event["status"]["rooms"]["r0"]["override_scene_id"] == rt.last_scene_id
    client.subscriptions[1]()
    print(f"Updates: writes={counts} bytes={median(sizes)} median_ms={median(times):.3f}")
    assert counts[1:] == [3] * 10
    assert all(entity.startswith(("scene.lm_room_0_", "select.room_0_")) for entity in writes)
    assert "scenes" not in event
    writes.clear()
    engine.flush()
    assert not writes  # health-only updates do not touch any entity


async def test_overlapping_rooms_and_capability_changes(hass):
    data = await setup(hass)
    engine = data.engine
    hass.states.async_set("light.shared", "on", COLOR)
    for rid in ("first", "second"):
        await data.store.async_upsert("rooms", {"id": rid, "name": rid, "lights": ["light.shared"]})
    await engine.async_reload()
    await hass.async_block_till_done()
    scene = next(s for s in data.store.items("scenes").values() if not engine.scene_is_color(s))
    colour = next(s for s in data.store.items("scenes").values() if engine.scene_is_color(s))
    for rid in ("first", "second"):
        engine.runtime[rid].last_scene_id = scene["id"]
    engine.flush()
    entities = [s.entity_id for s in hass.states.async_all("scene") if s.attributes.get("active")]
    assert len(entities) == 2
    engine.external.add("light.shared")
    engine.flush()
    for rid in ("first", "second"):
        selector = hass.states.get(f"select.{rid}_scene")
        assert selector.state == "Manual"
        assert colour["name"] in selector.attributes["options"]

    hass.states.async_set("light.shared", "off", {"supported_color_modes": ["brightness"]}, context=engine._ctx())
    await hass.async_block_till_done()
    engine.flush()
    await hass.async_block_till_done()
    for entity in entities:
        assert not hass.states.get(entity).attributes["active"]
    for rid in ("first", "second"):
        selector = hass.states.get(f"select.{rid}_scene")
        assert selector.state == "Auto" and not selector.attributes["on"]
        assert colour["name"] not in selector.attributes["options"]
    assert not any(s.attributes.get("scene") == colour["name"] for s in hass.states.async_all("scene"))


async def test_area_membership_reused_until_registry_change(hass):
    area = await _area_with_lights(hass, "West", "west_one")
    data = await setup(hass)
    engine = data.engine
    with patch.object(er, "async_entries_for_area", wraps=er.async_entries_for_area) as scans:
        for _ in range(3):
            assert engine.area_lights(area.id) == ["light.west_one"]
            engine.relay_candidates(area.id)
        assert scans.call_count <= 1
        # Group status comes from the live state and must never be cached.
        hass.states.async_set("light.west_one", "off", {"entity_id": ["light.a", "light.b"]})
        assert engine.area_lights(area.id) == []
        hass.states.async_set("light.west_one", "off", COLOR)
        assert engine.area_lights(area.id) == ["light.west_one"]
        er.async_get(hass).async_update_entity("light.west_one", area_id=None)
        await hass.async_block_till_done()
        assert engine.area_lights(area.id) == []


async def test_compact_and_legacy_subscriptions(hass, hass_ws_client):
    data = await setup(hass)

    async def subscribe(compact):
        client = await hass_ws_client(hass)
        request = {"id": 1, "type": f"{DOMAIN}/subscribe"}
        if compact:
            request["compact"] = True
        await client.send_json(request)
        assert (await client.receive_json())["success"]
        full = (await client.receive_json())["event"]
        assert full["scenes"] and full["status"]
        return client

    compact = await subscribe(True)
    legacy = await subscribe(False)
    engine = data.engine
    engine.button_devices = ["button"]
    with patch.object(engine, "status", wraps=engine.status) as status:
        engine.flush()
        assert status.call_count == 1
    live = (await compact.receive_json())["event"]
    full = (await legacy.receive_json())["event"]
    assert live == {"status": full["status"], "button_devices": ["button"]}
    assert full["scenes"]
    # A pending full refresh cannot be downgraded by a subsequent routine notification.
    engine._notify(config=True)
    engine._notify()
    engine.flush()
    assert (await compact.receive_json())["event"]["scenes"]
    await data.store.async_upsert("rooms", {"id": "new", "name": "New", "lights": []})
    await engine.async_reload()
    assert (await compact.receive_json())["event"]["rooms"]["new"]["name"] == "New"
    await subscribe(True)


async def test_no_group_scan_for_singletons_but_matching_bulbs_still_group(hass):
    engine = (await setup(hass)).engine
    sender = engine.sender
    lights = ["light.a", "light.b"]
    hass.states.async_set("light.pair", "on", {"entity_id": lights})
    with (
        patch.object(sender, "_fire") as fire,
        patch.object(sender, "group_candidates", wraps=sender.group_candidates) as scans,
    ):
        await sender.send_on([(e, {"brightness_pct": i + 10}) for i, e in enumerate(lights)], None, engine._ctx())
        await sender.send_off(lights[:1], None, engine._ctx())
        assert scans.call_count == 0
        await sender.send_off(lights, None, engine._ctx())
        assert scans.call_count == 1
        assert [call.args[1]["entity_id"] for call in fire.call_args_list] == [
            ["light.a"], ["light.b"], ["light.a"], ["light.pair"]
        ]
