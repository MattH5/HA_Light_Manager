"""Hue/HA scene colours on tiles: read from an HA scene's own config, else captured from the room's lights after use."""

from datetime import timedelta

from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.light_manager.external import look_of

from .test_engine import COLOR, add, setup

HUE = "entity:scene.r_amber"


def test_look_of_dedupes_and_averages():
    class S:
        def __init__(self, state, **attrs):
            self.state, self.attributes = state, attrs
    look = look_of([S("on", rgb_color=(255, 0, 0), brightness=255), S("on", rgb_color=(250, 5, 0), brightness=51),
                    S("on", color_temp_kelvin=2700, brightness=153), S("off", rgb_color=(0, 0, 255))])
    assert look["colours"][0] == [255, 0, 0] and len(look["colours"]) == 2  # near-duplicate red dropped; kelvin as rgb
    assert look["brightness"] == round((100 + 20 + 60) / 3)
    assert look_of([S("off")]) is None


async def test_capture_after_a_recall(hass: HomeAssistant):
    data = await setup(hass)
    async_mock_service(hass, "hue", "activate_scene")
    async_mock_service(hass, "scene", "turn_on")
    async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", COLOR)
    hass.states.async_set("scene.r_amber", "2026-11-15T10:00:00", {"name": "Amber", "group_name": "R", "group_type": "room"})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"], "favorites_add": [HUE], "favorites_order": [HUE]})
    rid = room["id"]
    eng = data.engine
    assert eng.ext_look(rid, HUE) is None
    assert eng.status()["rooms"][rid]["external_favs"][HUE]["look"] is None
    await eng.async_run_action([rid], {"type": "scene", "scene_id": HUE})
    await hass.async_block_till_done()
    ctx = eng._ctx()
    hass.states.async_set("light.a", "on", {**COLOR, "rgb_color": [255, 120, 20], "brightness": 128}, context=ctx)
    hass.states.async_set("light.b", "on", {**COLOR, "rgb_color": [120, 40, 200], "brightness": 128}, context=ctx)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=30))
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))  # the coalesced update after the capture
    await hass.async_block_till_done()
    look = eng.ext_look(rid, HUE)
    assert look["colours"] == [[255, 120, 20], [120, 40, 200]] and look["brightness"] == 50 and look["at"]
    sel = next(s for s in hass.states.async_all("select") if s.attributes.get("room_id") == rid)
    btn = next(s for s in sel.attributes["scenes"] if s["id"] == HUE)
    assert btn["color"] == "#ff7814" and len(btn["colours"]) == 2
    # a recall from outside Light Manager (the scene entity changes) captures again
    hass.states.async_set("light.a", "on", {**COLOR, "rgb_color": [0, 200, 255], "brightness": 255}, context=ctx)
    hass.states.async_set("light.b", "off", COLOR, context=ctx)
    hass.states.async_set("scene.r_amber", "2026-11-15T11:00:00", {"name": "Amber", "group_name": "R", "group_type": "room"})
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=60))
    await hass.async_block_till_done()
    assert eng.ext_look(rid, HUE)["colours"] == [[0, 200, 255]]


async def test_ha_scene_colours_from_its_config(hass: HomeAssistant):
    hass.states.async_set("light.a", "off", COLOR)
    assert await async_setup_component(hass, "scene", {"scene": [{"name": "Movie", "entities": {
        "light.a": {"state": "on", "rgb_color": [200, 30, 30], "brightness": 102}, "light.z": {"state": "on", "rgb_color": [0, 0, 200]}}}]})
    await hass.async_block_till_done()
    data = await setup(hass)
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    look = data.engine.ext_look(room["id"], "entity:scene.movie")
    assert look == {"colours": [[200, 30, 30]], "brightness": 40}  # only the room's lights
