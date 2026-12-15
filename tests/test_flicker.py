"""Flicker: per-light irregular brightness, colour riding along, the bulb's own effect where it has one."""

from unittest.mock import patch

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import HomeAssistant

from custom_components.light_manager import defaults
from custom_components.light_manager.engine import LightManagerEngine
from custom_components.light_manager.engine_shared import FLICKER_FADE

from .test_engine import add, by_light, ents, setup

RGB = {"supported_color_modes": ["color_temp", "xy"]}
FIRE = [[255, 90, 15], [255, 130, 30], [220, 60, 10]]


def test_flicker_and_breathe_exclusive():
    part = {"flicker": {"on": True, "low": 40, "high": 90, "speed": "fast"}, "breathe": {"on": True, "to": 50, "period_s": 6}}
    assert LightManagerEngine.part_flicker(part) == {"low": 40, "high": 90, "speed": "fast", "base": 0.8}
    assert LightManagerEngine.part_breathe(part) is None
    scene = {"accent": dict(part)}
    defaults.flicker_or_breathe(scene)
    assert scene["accent"]["breathe"]["on"] is False and scene["accent"]["flicker"]["on"]


async def _room(hass, data, accent, lights=("light.l1", "light.l2", "light.l3"), attrs=RGB):
    for e in lights:
        hass.states.async_set(e, "off", attrs)
    scene = await add(data, "scenes", {"name": "F", "kind": "colour", "brightness": 50, "color_mode": "color_temp",
                                       "color_temp_kelvin": 2200, "accent": accent})
    plain = await add(data, "scenes", {"name": "P", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "R", "lights": list(lights), "roles": {e: "accent" for e in lights},
                                     "adjust_day": 0, "adjust_night": -50})
    return scene, plain, room


async def _on(hass, data, room, scene, lights=("light.l1", "light.l2", "light.l3"), attrs=RGB):
    calls = async_mock_service(hass, "light", "turn_on")
    with patch.object(data.engine, "sun_elevation", return_value=10):
        await data.engine.async_apply_scene(room["id"], scene["id"])
    for e in lights:
        hass.states.async_set(e, "on", attrs, context=data.engine._ctx())
    await hass.async_block_till_done()
    return calls


async def test_each_light_flickers_on_its_own_clock(hass: HomeAssistant):
    data = await setup(hass)
    flicker = {"on": True, "low": 40, "high": 80, "speed": "medium"}
    scene, _, room = await _room(hass, data, {"type": "static", "color_mode": "rgb", "rgb_color": [255, 140, 40], "brightness": 100, "flicker": flicker})
    calls = await _on(hass, data, room, scene)
    eng = data.engine
    eng._start_dynamic(room["id"], scene)
    rt = eng.runtime[room["id"]]
    assert len(rt.dyn_pending) == 3  # one clock per light
    calls.clear()
    gaps = []
    with patch.object(eng, "sun_elevation", return_value=10):
        for i, e in enumerate(("light.l1", "light.l2", "light.l3")):
            for _ in range(5):
                gaps.append(await eng._flicker_step(room["id"], scene["id"], "accent", e, i))
    await hass.async_block_till_done()
    assert all(0.75 <= g <= 2.25 for g in gaps)  # 1.5 s x 0.5-1.5
    assert len(set(gaps)) > 3  # irregular
    for c in calls:
        assert len(ents(c)) == 1  # every light separately
        assert 40 <= c.data["brightness_pct"] <= 80
        assert "rgb_color" not in c.data  # one colour: brightness only
        assert 0.75 * FLICKER_FADE - 0.01 <= c.data["transition"] <= 2.25 * FLICKER_FADE + 0.01  # 60% of the gap
    # the night adjustment applies: (100 - 50) x 40-80%
    calls.clear()
    with patch.object(eng, "sun_elevation", return_value=-10):
        await eng._flicker_step(room["id"], scene["id"], "accent", "light.l1", 0)
    await hass.async_block_till_done()
    assert 20 <= calls[0].data["brightness_pct"] <= 40


async def test_colour_and_brightness_in_one_command(hass: HomeAssistant):
    data = await setup(hass)
    accent = {"type": "dynamic", "palette": FIRE, "effect": "random", "interval": 1.5, "brightness": 60,
              "flicker": {"on": True, "low": 50, "high": 100, "speed": "medium"}}
    scene, _, room = await _room(hass, data, accent)
    calls = await _on(hass, data, room, scene)
    eng = data.engine
    rt = eng.runtime[room["id"]]
    assert rt.dyn_cancel is not None
    calls.clear()
    await eng._flicker_step(room["id"], scene["id"], "accent", "light.l1", 0)
    await eng._flicker_step(room["id"], scene["id"], "accent", "light.l1", 0)  # the colour isn't due yet
    await hass.async_block_till_done()
    assert set(calls[0].data) >= {"rgb_color", "brightness_pct"} and len(calls) == 2
    assert "rgb_color" not in calls[1].data


async def test_native_effect_used_and_cleared(hass: HomeAssistant):
    data = await setup(hass)
    attrs = {**RGB, "effect_list": ["None", "Candle", "Fire", "sparkle"]}
    accent = {"type": "dynamic", "palette": FIRE, "effect": "random", "interval": 1.5, "brightness": 60,
              "flicker": {"on": True, "low": 50, "high": 100, "speed": "medium"}}
    lights = ("light.hue", "light.plain")
    scene, plain, room = await _room(hass, data, accent, lights=lights)
    hass.states.async_set("light.hue", "off", attrs)
    calls = await _on(hass, data, room, scene, lights=("light.plain",))
    hass.states.async_set("light.hue", "on", attrs, context=data.engine._ctx())
    await hass.async_block_till_done()
    got = by_light(calls)
    assert got["light.hue"]["effect"] == "Fire"  # red/orange changing palette: the bulb's fire effect
    assert "effect" not in got["light.plain"]
    eng = data.engine
    assert await eng._flicker_step(room["id"], scene["id"], "accent", "light.hue", 0) is None  # nothing sent per step
    # the bulb moving in its own effect isn't an outside change
    hass.states.async_set("light.hue", "on", {**attrs, "effect": "Fire", "brightness": 30})
    await hass.async_block_till_done()
    assert "light.hue" not in eng.external
    calls.clear()
    await eng.async_apply_scene(room["id"], plain["id"])
    await hass.async_block_till_done()
    assert by_light(calls)["light.hue"]["effect"] == "None"


async def test_no_native_effect_unless_listed_or_slow(hass: HomeAssistant):
    data = await setup(hass)
    eng = data.engine
    hass.states.async_set("light.x", "on", {**RGB, "effect_list": ["colorloop"]})
    hass.states.async_set("light.y", "on", {**RGB, "effect_list": ["candle"]})
    warm = {"type": "static", "color_mode": "rgb", "rgb_color": [255, 140, 40], "flicker": {"on": True, "speed": "fast"}}
    assert eng._native_flicker("light.x", warm) is None
    assert eng._native_flicker("light.y", warm) == "candle"
    assert eng._native_flicker("light.y", {**warm, "flicker": {"on": True, "speed": "slow"}}) is None
    assert eng._native_flicker("light.y", {**warm, "rgb_color": [40, 80, 255]}) is None


async def test_flicker_starts_when_room_switched_on_from_off(hass: HomeAssistant):
    """Lights report on a moment after the apply (Hue ~0.8 s): every light's chain still runs; a light switched on
    later joins; the chains stop when the room goes off."""
    from datetime import timedelta

    from pytest_homeassistant_custom_component.common import async_fire_time_changed

    from homeassistant.util import dt as dt_util

    data = await setup(hass)
    eng = data.engine
    flicker = {"on": True, "low": 40, "high": 80, "speed": "fast"}
    scene, _, room = await _room(hass, data, {"type": "static", "color_mode": "rgb", "rgb_color": [255, 140, 40], "brightness": 100, "flicker": flicker})
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    now = dt_util.utcnow()

    async def wait(seconds):
        nonlocal now
        for _ in range(int(seconds * 10)):
            now += timedelta(seconds=0.1)
            async_fire_time_changed(hass, now)
            await hass.async_block_till_done()

    with patch.object(eng, "sun_elevation", return_value=10):
        await eng.async_apply_scene(room["id"], scene["id"])  # from off: nothing reports on yet
        await hass.async_block_till_done()
        await wait(0.8)
        ctx = eng._ctx()
        for e in ("light.l1", "light.l2"):  # l3 stays off for now
            hass.states.async_set(e, "on", RGB, context=ctx)
        await hass.async_block_till_done()
        calls.clear()
        await wait(5)
        flickered = {e for c in calls for e in ents(c) if "transition" in c.data}
        assert flickered == {"light.l1", "light.l2"}
        hass.states.async_set("light.l3", "on", RGB, context=eng._ctx())  # switched on later: joins
        await hass.async_block_till_done()
        calls.clear()
        await wait(5)
        assert "light.l3" in {e for c in calls for e in ents(c)}
        await eng.async_room_off(room["id"])
        for e in ("light.l1", "light.l2", "light.l3"):
            hass.states.async_set(e, "off", RGB, context=eng._ctx())
        await hass.async_block_till_done()
        calls.clear()
        await wait(5)
        assert not calls and not eng.runtime[room["id"]].dyn_pending
