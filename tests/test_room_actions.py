"""Room actions: Auto right after an off, and the logbook naming the control that turned a room on or off."""

from datetime import timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_engine import COLOR, add, setup


async def _room(hass, data):
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "off", COLOR)
    ons = async_mock_service(hass, "light", "turn_on")
    offs = async_mock_service(hass, "light", "turn_off")
    scene = await add(data, "scenes", {"name": "Warm", "brightness": 60, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "Laundry", "lights": ["light.a", "light.b"], "default_scene": scene["id"]})
    return ons, offs, scene, room


async def test_auto_during_off_fade_does_not_turn_room_on(hass: HomeAssistant):
    data = await setup(hass)
    ons, offs, scene, room = await _room(hass, data)
    eng = data.engine
    await eng.async_run_action([room["id"]], {"type": "on"})
    await hass.async_block_till_done()
    ctx = eng._ctx()
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "on", {**COLOR, "color_mode": "color_temp", "color_temp_kelvin": 2700, "brightness": 153}, context=ctx)
    await hass.async_block_till_done()
    ons.clear()
    await eng.async_run_action([room["id"]], {"type": "off"})
    await hass.async_block_till_done()
    assert offs
    # the lights still report on while they fade out (1 s); Auto only re-arms Auto
    await eng.async_run_action([room["id"]], {"type": "auto"})
    await hass.async_block_till_done()
    assert not ons
    assert eng.runtime[room["id"]].override_scene_id is None
    # once the lights have gone off, Auto still leaves the room off
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "off", COLOR, context=ctx)
    await hass.async_block_till_done()
    await eng.async_run_action([room["id"]], {"type": "auto"}, explicit=False)
    await hass.async_block_till_done()
    assert not ons
    # and the room turns on normally afterwards
    await eng.async_run_action([room["id"]], {"type": "on"})
    await hass.async_block_till_done()
    assert ons


@pytest.mark.parametrize("manual", [False, True])
async def test_controls_named_in_the_lights_logbook(hass: HomeAssistant, manual):
    data = await setup(hass)
    ons, offs, scene, room = await _room(hass, data)
    other = await add(data, "scenes", {"name": "Bright", "brightness": 100, "color_mode": "color_temp", "color_temp_kelvin": 4000})
    hass.states.async_set("binary_sensor.door", "off", {"friendly_name": "Laundry door"})
    hass.states.async_set("input_boolean.sw", "off")
    await add(data, "bindings", {"name": "", "kind": "motion", "rooms": [room["id"]],
                                 "config": {"entity_id": "binary_sensor.door", "off_delay": 0}})
    await add(data, "bindings", {"name": "Laundry switch", "kind": "state", "rooms": [room["id"]],
                                 "config": {"entity_id": "input_boolean.sw"}, "action": {"type": "scene", "scene_id": other["id"]}})
    hass.config.components.add("logbook")
    logs = []
    with patch("homeassistant.components.logbook.async_log_entry",
               side_effect=lambda hass, name, msg, domain=None, entity_id=None, context=None: logs.append((name, msg, entity_id))):
        hass.states.async_set("binary_sensor.door", "on", {"friendly_name": "Laundry door"})
        await hass.async_block_till_done()
        assert ons
        lines = [(n, m, e) for n, m, e in logs if e and e.startswith("light.")]
        assert ("Laundry", "turned on (Warm) by Laundry door (Light Manager)", "light.a") in lines
        assert {e for *_, e in lines} == {"light.a", "light.b"}
        ctx = data.engine._ctx()
        for e in ("light.a", "light.b"):
            hass.states.async_set(e, "on", {**COLOR, "color_mode": "color_temp", "color_temp_kelvin": 2700, "brightness": 153}, context=ctx)
        await hass.async_block_till_done()
        logs.clear()
        if manual:
            hass.states.async_set("input_boolean.sw", "on")
            await hass.async_block_till_done()
            assert ("Laundry", "set to Bright by Laundry switch (Light Manager)", "light.b") in logs
            logs.clear()
            # a control that changes nothing leaves no line
            hass.states.async_set("input_boolean.sw", "off")
            await hass.async_block_till_done()
            assert not [x for x in logs if x[2] and x[2].startswith("light.")]
        hass.states.async_set("binary_sensor.door", "off", {"friendly_name": "Laundry door"})
        await hass.async_block_till_done()
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=1))
        await hass.async_block_till_done()
    message = ("Laundry", "turned off by Laundry door (Light Manager)", "light.a")
    assert (message in logs) == (not manual)
    assert bool(offs) == (not manual)
