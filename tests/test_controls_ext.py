"""Starred Hue/HA scenes in controls: On, Set scene, Cycle and motion use them; rooms without the star are handled."""

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import HomeAssistant

from .test_engine import COLOR, add, by_light, setup

REF = "entity:scene.movie"


async def test_event_filter_ignores_recovery_and_unmatched_presses(hass):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("event.remote", "unavailable")
    calls = async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "A", "lights": ["light.a"]})
    await add(data, "bindings", {"name": "Remote", "kind": "event", "rooms": [room["id"]],
                                 "config": {"entity_id": "event.remote", "event_types": ["press"]},
                                 "action": {"type": "on"}})
    hass.states.async_set("event.remote", "1", {"event_type": "press"})
    hass.states.async_set("event.remote", "2", {"event_type": "release"})
    await hass.async_block_till_done()
    assert not calls
    hass.states.async_set("event.remote", "3", {"event_type": "press"})
    await hass.async_block_till_done()
    assert len(calls) == 1 and set(by_light(calls)) == {"light.a"}


async def test_raw_trigger_runs_once_after_reload_and_stops_on_delete(hass):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "A", "lights": ["light.a"]})
    trigger = {"platform": "event", "event_type": "test_light_manager_press"}
    binding = await add(data, "bindings", {"name": "Remote", "kind": "trigger", "rooms": [room["id"]],
                                           "config": {"triggers": [trigger]}, "action": {"type": "on"}})
    await data.engine.async_reload()
    hass.bus.async_fire("test_light_manager_press")
    await hass.async_block_till_done()
    assert len(calls) == 1 and set(by_light(calls)) == {"light.a"}
    await data.store.async_delete("bindings", binding["id"])
    await data.engine.async_reload()
    calls.clear()
    hass.bus.async_fire("test_light_manager_press")
    await hass.async_block_till_done()
    assert not calls


async def _rooms(hass, data):
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", COLOR)
    hass.states.async_set("scene.movie", "scening", {"friendly_name": "Movie", "entity_id": ["light.a"]})
    plain = await add(data, "scenes", {"name": "Plain", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    starred = await add(data, "rooms", {"name": "A", "lights": ["light.a"], "favorites_add": [REF], "favorites_order": [REF]})
    other = await add(data, "rooms", {"name": "B", "lights": ["light.b"]})
    return plain, starred["id"], other["id"]


async def test_scene_and_on_with_a_starred_scene(hass: HomeAssistant):
    data = await setup(hass)
    scene_calls = async_mock_service(hass, "scene", "turn_on")
    light_calls = async_mock_service(hass, "light", "turn_on")
    plain, a, b = await _rooms(hass, data)
    eng = data.engine
    assert eng.usable_scene(a, REF) == REF and eng.usable_scene(b, REF) is None and eng.usable_scene(b, plain["id"]) == plain["id"]
    # Set scene: the room with the star shows it, the other is left as it is
    await eng.async_run_action([a, b], {"type": "scene", "scene_id": REF})
    await hass.async_block_till_done()
    assert [c.data["entity_id"] for c in scene_calls] == ["scene.movie"]
    assert eng.current_scene_id(a) == REF and (eng.runtime.get(b) is None or eng.runtime[b].override_scene_id is None)
    assert "light.b" not in by_light(light_calls)
    # On: the other room comes on in Auto instead
    scene_calls.clear()
    await eng.async_run_action([b], {"type": "on", "scene_id": REF})
    await hass.async_block_till_done()
    assert not scene_calls and "light.b" in by_light(light_calls) and eng.runtime[b].override_scene_id is None


async def test_cycle_includes_starred_scenes(hass: HomeAssistant):
    data = await setup(hass)
    scene_calls = async_mock_service(hass, "scene", "turn_on")
    async_mock_service(hass, "light", "turn_on")
    plain, a, b = await _rooms(hass, data)
    eng = data.engine
    action = {"type": "cycle", "scenes": [plain["id"], REF]}
    await eng.async_run_action([a], action)
    await hass.async_block_till_done()
    assert eng.current_scene_id(a) == plain["id"]
    hass.states.async_set("light.a", "on", COLOR, context=eng._ctx())
    await hass.async_block_till_done()
    await eng.async_run_action([a], action)
    await hass.async_block_till_done()
    assert eng.current_scene_id(a) == REF and scene_calls[-1].data["entity_id"] == "scene.movie"
    # a room without the star cycles through what it can show
    await eng.async_run_action([b], action)
    await hass.async_block_till_done()
    assert eng.current_scene_id(b) == plain["id"]


async def test_motion_on_with_a_starred_scene(hass: HomeAssistant):
    data = await setup(hass)
    scene_calls = async_mock_service(hass, "scene", "turn_on")
    async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("binary_sensor.m", "off")
    _, a, _b = await _rooms(hass, data)
    await add(data, "bindings", {"name": "M", "kind": "motion", "rooms": [a], "config": {"entities": ["binary_sensor.m"], "off_delay": 60},
                                 "action": {"type": "on", "scene_id": REF}})
    hass.states.async_set("binary_sensor.m", "on")
    await hass.async_block_till_done()
    assert scene_calls and scene_calls[-1].data["entity_id"] == "scene.movie"
