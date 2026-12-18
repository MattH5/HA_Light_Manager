"""Synthetic group reports and restart ordering. No physical timing assumptions."""

from datetime import timedelta
import time
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from custom_components.light_manager import defaults, migrations
from .test_engine import COLOR, add, ents, setup


@pytest.mark.parametrize("next_event", ["late", "missing", "off", "slider", "manual"])
async def test_group_members_confirm_independently(hass, next_event):
    data = await setup(hass)
    engine = data.engine
    bulbs = [f"light.b{i}" for i in range(7)]
    for bulb in bulbs:
        hass.states.async_set(bulb, "off", COLOR)
    hass.states.async_set("light.group", "off", {"entity_id": set(bulbs[:4]), "lights": {"Display name"}})
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    scene = await add(data, "scenes", {"name": "Evening", "brightness": 60, "color_temp_kelvin": 2300,
                                       "type": "static", "color_mode": "color_temp"})
    for rid, lights in zip("abc", [bulbs[:4], bulbs[4:6], bulbs[6:]]):
        await add(data, "rooms", {"id": rid, "name": rid, "lights": lights, "default_scene": scene["id"]})
    await engine.async_run_action(list("abc"), {"type": "brightness", "level": 32})
    await hass.async_block_till_done()
    assert len(calls) == 3 and ents(calls[0]) == ["light.group"]
    for call in calls:
        assert (call.data["brightness_pct"], call.data["color_temp_kelvin"], call.data["transition"]) == (32, 2300, 1)
    first = bulbs[0]
    correct = {**COLOR, "color_mode": "color_temp", "brightness": 82, "color_temp_kelvin": 2304}
    for bulb in bulbs[1:4]:
        hass.states.async_set(bulb, "on", correct)
    if next_event != "missing":
        hass.states.async_set(first, "on", COLOR, context=calls[0].context)
        await hass.async_block_till_done()
        assert first in engine.health.pending
        hass.states.async_set(first, "on", {**correct, "brightness": 150, "color_temp_kelvin": 2336},
                              context=calls[0].context)
    await hass.async_block_till_done()
    assert set(engine.health.pending).intersection(bulbs[:4]) == {first}
    exp = engine._expect[first]
    if next_event == "manual":
        exp["settle"] = exp["fade_end"] = 0
        hass.states.async_set(first, "on", {**correct, "brightness": 180})
        await hass.async_block_till_done()
        assert first in engine.external
    elif next_event in ("slider", "off"):
        action = {"type": "off"} if next_event == "off" else {"type": "brightness", "level": 64}
        await engine.async_run_action(["a"], action)
        await hass.async_block_till_done()
    sent = len(calls)
    with patch("custom_components.light_manager.engine_detect.async_update_entity") as read:
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5.5))
        await hass.async_block_till_done()
        if next_event in ("late", "missing"):
            read.assert_awaited_once_with(hass, first)
            assert first in engine.health.pending
        else:
            read.assert_not_awaited()
    if next_event == "late":
        exp["settle"] = 0
        hass.states.async_set(first, "on", correct)
        await hass.async_block_till_done()
        assert first not in engine.health.pending and first not in engine.external
    elif next_event == "missing":
        engine.health.tick(exp["until"] + 1, time.time())
        assert engine.health.counts[first][1] == 1
    assert len(calls) == sent


@pytest.mark.parametrize("upgrade,edited,external", [(False, False, False), (True, False, False),
                                                   (True, True, False), (True, False, True)])
@pytest.mark.parametrize("delayed", [False, True])
async def test_held_movie_startup(hass, hass_storage, upgrade, edited, external, delayed):
    config, meta = migrations.fresh_config()
    movie = next(s for s in config["scenes"].values() if s["name"] == "Movie night")
    sid = movie["id"]
    if upgrade:
        movie.update(brightness=3, accent={"type": "dynamic", "brightness": 28 if edited else 25,
                     "color_mode": "rgb", "palette": [[255, 70, 20], [225, 40, 15], [255, 105, 35]],
                     "effect": "rotate", "interval": 120, "step_transition": 100, "color_temp_kelvin": 2200})
        defaults.mark(movie, "Movie night", 8, edited)
        meta["defaults_version"] = 8
    config["rooms"]["den"] = {"name": "Den", "id": "den", "lights": ["light.a", "light.b"]}
    runtime = {"rooms": {"den": {"override": sid, "last": sid, "hold": "until_off"}},
               "external": ["light.b"] if external else []}
    for key, payload in [("light_manager", {**config, "meta": meta}), ("light_manager.runtime", {"runtime": runtime})]:
        hass_storage[key] = {"key": key, "version": 1, "data": payload}
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 38})
    hass.states.async_set("light.b", "unavailable" if delayed else "on", COLOR)
    data = await setup(hass)
    scene = data.store.get("scenes", sid)
    assert scene["accent"]["type"] == ("dynamic" if edited else "static")
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 38, "friendly_name": "Lamp"})
    hass.states.async_set("light.b", "on", {**COLOR, "brightness": 64})
    await hass.async_block_till_done()
    data.engine.flush()
    await hass.async_block_till_done()
    assert data.engine.runtime["den"].override_scene_id == sid
    assert hass.states.get("select.den_scene").state == ("Manual" if external else "Movie night")
    if delayed:
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=4))
        await hass.async_block_till_done()
    assert not calls
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 175})
    await hass.async_block_till_done()
    assert "light.a" in data.engine.external
