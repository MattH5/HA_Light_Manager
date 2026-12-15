"""A room runs a daily plan or a default scene: Auto uses the default scene; Hue smart defaults keep Hue's changes ours."""

import asyncio
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import Context, HomeAssistant

from .test_engine import COLOR, add, by_light, setup

SMART = "entity:scene.r_natural"


async def test_default_scene_is_auto(hass: HomeAssistant):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "off", COLOR)
    scene = await add(data, "scenes", {"name": "Warm", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2400})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "default_scene": scene["id"]})
    eng = data.engine
    assert eng.scheduled_scene_id(room["id"]) == scene["id"] and eng.current_scene_id(room["id"]) == scene["id"]
    await eng.async_run_action([room["id"]], {"type": "toggle"})
    await hass.async_block_till_done()
    assert by_light(calls)["light.a"]["brightness_pct"] == 40
    assert eng.status()["rooms"][room["id"]]["scheduled_scene_id"] == scene["id"]
    # a deleted default scene is cleared
    await data.store.async_delete("scenes", scene["id"])
    assert data.store.get("rooms", room["id"])["default_scene"] is None


async def test_plan_or_default_scene_not_both(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    scene = await add(data, "scenes", {"name": "Warm", "brightness": 40})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    plan = await add(data, "schedules", {"name": "P", "rooms": [room["id"]], "periods": [{"id": "p", "trigger": "time", "time": "00:00", "scene_id": scene["id"]}]})
    # a default scene takes the room out of its plan; a Hue/HA default is starred in the room
    hass.states.async_set("scene.r_natural", "scening", {"name": "Natural light", "group_name": "R", "group_type": "room", "is_active": False})
    room = await add(data, "rooms", {**data.store.get("rooms", room["id"]), "default_scene": SMART})
    assert room["id"] not in data.store.get("schedules", plan["id"])["rooms"]
    assert SMART in room["favorites_add"] and SMART in room["favorites_order"]
    assert data.engine.scheduled_scene_id(room["id"]) == SMART
    # joining a plan drops the default scene
    await add(data, "schedules", {**data.store.get("schedules", plan["id"]), "rooms": [room["id"]]})
    assert data.store.get("rooms", room["id"])["default_scene"] is None
    assert data.engine.scheduled_scene_id(room["id"]) == scene["id"]


async def test_smart_default_scene_changes_are_hues(hass: HomeAssistant):
    data = await setup(hass)
    async_mock_service(hass, "light", "turn_on")
    calls = async_mock_service(hass, "scene", "turn_on")
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("scene.r_natural", "scening", {"name": "Natural light", "group_name": "R", "group_type": "room", "is_active": False})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "default_scene": SMART, "favorites_add": [SMART], "favorites_order": [SMART]})
    eng = data.engine
    await eng.async_run_action([room["id"]], {"type": "on"})
    await hass.async_block_till_done()
    assert calls and calls[-1].data["entity_id"] == "scene.r_natural"  # smart scenes go through scene.turn_on
    assert eng.runtime[room["id"]].override_scene_id is None  # still on Auto
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 100}, context=eng._ctx())
    await hass.async_block_till_done()
    eng._expect.pop("light.a", None)  # the recall's grace has passed
    # later, Hue moves the smart scene along on its own
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 180}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" not in eng.external


async def _lit_room(hass, data, room):
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "off", COLOR)
    a = await add(data, "scenes", {"name": "A", "brightness": 100, "color_mode": "color_temp", "color_temp_kelvin": 5000})
    b = await add(data, "scenes", {"name": "B", "brightness": 30, "color_mode": "color_temp", "color_temp_kelvin": 2200})
    r = await add(data, "rooms", {"name": "R", "lights": ["light.a"], **room(a, b)})
    await data.engine.async_run_action([r["id"]], {"type": "on"})
    await hass.async_block_till_done()
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255}, context=data.engine._ctx())
    await hass.async_block_till_done()
    calls.clear()
    return calls, a, b, r


def _plan(name, scene, rooms):
    return {"name": name, "rooms": rooms, "transition": 45, "periods": [{"id": name, "trigger": "time", "time": "00:00", "scene_id": scene["id"]}]}


async def test_default_to_plan_and_back_fades_the_room(hass: HomeAssistant):
    data = await setup(hass)
    calls, a, b, r = await _lit_room(hass, data, room=lambda a, b: {"default_scene": a["id"]})
    rid = r["id"]
    plan = await add(data, "schedules", _plan("P", b, [rid]))  # default -> plan
    await hass.async_block_till_done()
    got = by_light(calls)["light.a"]
    assert got["brightness_pct"] == 30 and got["transition"] == 45 and data.engine.runtime[rid].last_scene_id == b["id"]
    calls.clear()
    await add(data, "rooms", {**data.store.get("rooms", rid), "default_scene": a["id"]})  # plan -> default
    await hass.async_block_till_done()
    assert rid not in data.store.get("schedules", plan["id"])["rooms"]
    assert by_light(calls)["light.a"]["brightness_pct"] == 100


async def test_plan_to_plan_and_default_to_default(hass: HomeAssistant):
    data = await setup(hass)
    calls, a, b, r = await _lit_room(hass, data, room=lambda a, b: {})
    rid = r["id"]
    await add(data, "schedules", _plan("P1", a, [rid]))
    await hass.async_block_till_done()
    calls.clear()
    await add(data, "schedules", _plan("P2", b, [rid]))  # plan A -> B (the panel also drops the room from P1)
    p1 = next(s for s in data.store.items("schedules").values() if s["name"] == "P1")
    await add(data, "schedules", {**p1, "rooms": []})
    await hass.async_block_till_done()
    assert by_light(calls)["light.a"]["brightness_pct"] == 30
    calls.clear()
    await add(data, "rooms", {**data.store.get("rooms", rid), "default_scene": a["id"]})
    await hass.async_block_till_done()
    calls.clear()
    await add(data, "rooms", {**data.store.get("rooms", rid), "default_scene": b["id"]})  # default X -> Y
    await hass.async_block_till_done()
    assert by_light(calls)["light.a"]["brightness_pct"] == 30
    # a scene picked by hand is kept when the Auto source changes
    await data.engine.async_run_action([rid], {"type": "scene", "scene_id": a["id"]})
    await hass.async_block_till_done()
    calls.clear()
    await add(data, "rooms", {**data.store.get("rooms", rid), "default_scene": None})
    await add(data, "schedules", _plan("P3", b, [rid]))
    await hass.async_block_till_done()
    assert not calls


async def test_run_right_after_a_save_uses_the_new_config(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "off", COLOR)
    scene = await add(data, "scenes", {"name": "Warm", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2400})
    room = await add(data, "rooms", {"name": "R", "lights": [], "enabled": False})
    client = await hass_ws_client(hass)
    real_save = data.store.async_save

    writing, release, running = asyncio.Event(), asyncio.Event(), asyncio.Event()
    real_wait = data.engine._wait_settled

    async def slow_save():
        writing.set()
        await release.wait()
        await real_save()

    async def wait_for_save():
        running.set()
        await real_wait()

    with patch.object(data.store, "async_save", slow_save), patch.object(data.engine, "_wait_settled", wait_for_save):
        try:
            await client.send_json({"id": 1, "type": "light_manager/save", "collection": "rooms",
                                    "item": {**room, "lights": ["light.a"], "enabled": True, "default_scene": scene["id"]}})
            await asyncio.wait_for(writing.wait(), 5)
            await client.send_json({"id": 2, "type": "light_manager/run", "rooms": [room["id"]], "action": {"type": "on"}})
            await asyncio.wait_for(running.wait(), 5)
            assert not calls
        finally:
            release.set()
        replies = {m["id"]: m for m in [await client.receive_json(), await client.receive_json()]}
    assert replies[1]["success"] and replies[2]["success"]
    await hass.async_block_till_done()
    assert by_light(calls)["light.a"]["brightness_pct"] == 40
