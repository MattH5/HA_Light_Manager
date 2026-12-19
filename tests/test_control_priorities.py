"""Competing controls, transient states, restart recovery and daylight offsets."""

from datetime import timedelta
from unittest.mock import patch

import pytest
import voluptuous as vol
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from custom_components.light_manager.const import DOMAIN
from custom_components.light_manager.websocket_api import validate_item
from .test_engine import COLOR, add, ents
from .test_ordering import rooms


async def change(hass, entity, state, **attrs):
    hass.states.async_set(entity, state, attrs)
    await hass.async_block_till_done()


async def advance(hass, seconds):
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await hass.async_block_till_done()


async def players(hass, **options):
    data, calls, sid = await rooms(hass, on=True)
    for name, level, targets in [("music", 50, ["a", "b"]), ("tv", 20, ["a"])]:
        await add(data, "scenes", {"name": name, "id": name, "brightness": level})
        entity = "media_player." + name
        hass.states.async_set(entity, "idle")
        cfg = {"entity_id": entity, "priority": name, "states": {
            "playing": {"type": "scene", "scene_id": name},
            "paused": {"type": "scene", "scene_id": sid},
            "idle": {"type": "auto"}, "off": {"type": "auto"},
        }}
        cfg.update(options if name == "tv" else {"sources": ["Radio", "Stream"]})
        await add(data, "bindings", {"id": name, "name": name, "rooms": targets, "kind": "media", "config": cfg})
    return data, calls, sid


async def test_source_changes_while_playing_and_hand_back_per_room(hass):
    data, calls, _ = await players(hass)
    a, b = (data.engine.runtime[r] for r in "ab")
    await change(hass, "media_player.music", "playing", source="TV Audio")
    assert not calls
    await change(hass, "media_player.music", "playing", source="radio")
    assert a.media_owner == b.media_owner == "music"
    await change(hass, "media_player.tv", "playing")
    assert a.media_owner == "tv" and b.media_owner == "music"
    await change(hass, "media_player.music", "playing", source="TV Audio")
    assert b.media_owner is None and a.media_owner == "tv"
    await change(hass, "media_player.music", "playing", source="Stream")
    assert a.media_owner == "tv" and b.media_owner == "music"
    await change(hass, "media_player.tv", "off")
    assert a.media_owner == "music" and calls[-1].data["brightness_pct"] == 50
    await change(hass, "media_player.music", "idle")
    assert not a.media_owner and not b.media_owner


@pytest.mark.parametrize("order", [("tv", "music"), ("music", "tv")])
async def test_simultaneous_players_and_manual_hold(hass, order):
    data, calls, sid = await players(hass)
    for name in order:
        hass.states.async_set("media_player." + name, "playing", {"source": "Radio"})
    await hass.async_block_till_done()
    rt = data.engine.runtime["a"]
    assert rt.media_owner == "tv" and rt.override_scene_id == "tv"
    await data.engine.async_set_override("a", sid)
    await hass.async_block_till_done()
    n = len(calls)
    await change(hass, "media_player.tv", "idle")
    await change(hass, "media_player.tv", "playing")
    assert rt.override_scene_id == sid and len(calls) == n


async def test_unstable_states_cancel_and_disconnect_needs_power_evidence(hass):
    await change(hass, "binary_sensor.power", "on")
    data, calls, _ = await players(hass, delays={"paused": 1, "idle": 3, "off": 3},
                                   power_entity="binary_sensor.power", return_after=1)
    rt = data.engine.runtime["a"]
    await change(hass, "media_player.tv", "on")
    assert not calls
    await change(hass, "media_player.tv", "playing")
    await change(hass, "media_player.tv", "paused")
    await change(hass, "media_player.tv", "playing")
    await advance(hass, 65)
    assert len(calls) == 1 and rt.media_owner == "tv"
    await change(hass, "media_player.tv", "idle")
    await change(hass, "media_player.tv", "unavailable")
    await advance(hass, 65)
    assert rt.media_owner == "tv"
    await change(hass, "binary_sensor.power", "off")
    assert rt.media_owner == "tv"
    await advance(hass, 4)
    assert rt.media_owner is None
    await change(hass, "binary_sensor.power", "on")
    assert rt.media_owner is None and len(calls) == 2


async def test_delayed_play_cannot_replace_manual_brightness_or_survive_disable(hass):
    data, calls, _ = await players(hass, delays={"playing": 3})
    await change(hass, "media_player.tv", "playing")
    await data.engine.async_run_action(["a"], {"type": "brightness", "level": 48})
    await advance(hass, 5)
    assert [c.data["brightness_pct"] for c in calls] == [48]
    await data.engine.async_set_override("a", None)
    await change(hass, "media_player.tv", "idle")
    await change(hass, "media_player.tv", "playing")
    switch = "switch.light_manager_tv"
    assert hass.states.is_state(switch, "on")
    await hass.services.async_call("switch", "turn_off", {"entity_id": switch}, blocking=True)
    await advance(hass, 5)
    assert not data.store.get("bindings", "tv")["enabled"]
    assert not data.engine.runtime["a"].media_owner
    await add(data, "bindings", {**data.store.get("bindings", "tv"), "enabled": True, "name": "Screen"})
    await hass.async_block_till_done()
    assert hass.states.is_state(switch, "on")
    await data.store.async_delete("bindings", "tv")
    await data.engine.async_reload()
    await hass.async_block_till_done()
    assert not hass.states.get(switch)


async def sensor(hass, **options):
    data, calls, sid = await rooms(hass)
    off = async_mock_service(hass, "light", "turn_off")
    hass.states.async_set("binary_sensor.entry", "on" if options.get("inverted") else "off")
    cfg = {"entities": ["binary_sensor.entry"], "off_delay": 5, **options}
    await add(data, "bindings", {"id": "entry", "name": "Entry", "kind": "motion", "rooms": ["a"], "config": cfg})
    return data, calls, off, sid


async def test_inverted_door_lux_and_night_gate_start_only(hass):
    data, calls, off, _ = await sensor(hass, inverted=True, night_only=True, lux_entity="sensor.lux", lux_below=20)
    for sun, lux in [("above_horizon", "3"), ("below_horizon", "20"), ("below_horizon", "unknown")]:
        await change(hass, "sun.sun", sun)
        await change(hass, "sensor.lux", lux)
        await change(hass, "binary_sensor.entry", "off")
        assert not calls
        await change(hass, "binary_sensor.entry", "on")
    await change(hass, "sensor.lux", "10")
    await change(hass, "binary_sensor.entry", "off")
    assert len(calls) == 1
    await change(hass, "sun.sun", "above_horizon")
    await change(hass, "sensor.lux", "100")
    await change(hass, "binary_sensor.entry", "on")
    assert not off
    await advance(hass, 6)
    assert len(off) == 1 and not data.engine.runtime["a"].motion_on


@pytest.mark.parametrize("manual", ["none", "scene", "external", "slider"])
async def test_stuck_sensor_deadline_and_ownership(hass, manual):
    data, calls, off, sid = await sensor(hass, max_minutes=120)
    await change(hass, "binary_sensor.entry", "on")
    await change(hass, "light.a", "on", **COLOR, brightness=77)
    rt = data.engine.runtime["a"]
    deadline = rt.motion_deadline
    await change(hass, "binary_sensor.entry", "off")
    await change(hass, "binary_sensor.entry", "on")
    assert rt.motion_deadline == deadline
    await change(hass, "light.extra", "on", **COLOR)
    await add(data, "rooms", {**data.store.get("rooms", "a"), "lights": ["light.a", "light.extra"]})
    if manual == "scene":
        await data.engine.async_set_override("a", sid)
    elif manual == "external":
        data.engine._expect["light.a"]["settle"] = 0
        await change(hass, "light.a", "on", **COLOR, brightness=160)
    elif manual == "slider":
        await data.engine.async_run_action(["a"], {"type": "brightness", "level": 80})
    await advance(hass, 10)
    assert not off
    await advance(hass, 7201)
    assert [ents(c) for c in off] == ([["light.a"]] if manual == "none" else [])
    assert not rt.motion_on
    sent = len(calls)
    await change(hass, "binary_sensor.entry", "on", battery_level=75)
    assert len(calls) == sent


async def test_motion_limit_survives_restart(hass):
    data, _, off, _ = await sensor(hass, max_minutes=2)
    await change(hass, "binary_sensor.entry", "on")
    await change(hass, "light.a", "on", **COLOR)
    rt = data.engine.runtime["a"]
    rt.motion_deadline -= 110
    data.engine.flush()
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.data[DOMAIN].engine.runtime["a"].motion_deadline == rt.motion_deadline
    await advance(hass, 12)
    assert [ents(c) for c in off] == [["light.a"]]


async def test_scene_daylight_before_trims_and_only_for_that_scene(hass):
    data, calls, sid = await rooms(hass)
    await add(data, "rooms", {**data.store.get("rooms", "a"), "light_trims": {"light.a": 50},
                              "adjust_day": 10, "adjust_night": 10})
    await add(data, "scenes", {"id": "film", "name": "Film", "brightness": 20, "daylight": 30})
    for elevation, expected in [(5, 30), (-3, 22), (-6, 15)]:
        with patch.object(data.engine, "sun_elevation", return_value=elevation):
            await data.engine.async_apply_scene("a", "film")
            await hass.async_block_till_done()
            assert calls[-1].data["brightness_pct"] == expected
            await data.engine.async_apply_scene("a", sid)
            await hass.async_block_till_done()
            assert calls[-1].data["brightness_pct"] == 20


@pytest.mark.parametrize("cfg", [{"delays": {"paused": -1}}, {"sources": "Radio"}, {"max_minutes": -1},
                                 {"inverted": "false"}, {"power_entity": "bad id"}, {"priority": "invalid"}])
def test_control_validation(cfg):
    with pytest.raises(vol.Invalid):
        validate_item("bindings", {"config": cfg})


async def test_media_restart_resumes_ownership_without_replaying_scene(hass):
    data, calls, _ = await players(hass)
    await change(hass, "media_player.music", "playing", source="Radio")
    await change(hass, "media_player.tv", "playing")
    before = len(calls)
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    rt = hass.data[DOMAIN].engine.runtime["a"]
    assert rt.media_owner == "tv" and len(calls) == before
    await change(hass, "media_player.tv", "idle")
    assert rt.media_owner == "music" and len(calls) == before + 1


async def test_pause_stability_independent_of_return_after_and_unrelated_reload(hass):
    data, calls, sid = await players(hass, delays={"paused": 1}, return_after=2)
    await change(hass, "media_player.tv", "playing")
    await change(hass, "media_player.tv", "paused")
    assert len(calls) == 1
    await add(data, "scenes", {"name": "Other", "brightness": 42})
    await advance(hass, 2)
    assert data.engine.runtime["a"].override_scene_id == sid
    await advance(hass, 122)
    assert data.engine.runtime["a"].override_scene_id is None


async def test_sensor_maximum_is_independent_of_long_clear_delay(hass):
    data, _, off, _ = await sensor(hass, max_minutes=1, off_delay=300)
    await change(hass, "binary_sensor.entry", "on")
    await change(hass, "binary_sensor.entry", "off")
    await advance(hass, 61)
    await advance(hass, 301)
    assert [ents(c) for c in off] == [["light.a"]]
    assert not data.engine.runtime["a"].motion_on


async def test_daylight_does_not_change_absolute_slider(hass):
    data, calls, sid = await rooms(hass)
    await add(data, "scenes", {**data.store.get("scenes", sid), "daylight": 30})
    with patch.object(data.engine, "sun_elevation", return_value=5):
        await data.engine.async_run_action(["a"], {"type": "brightness", "level": 32})
        await hass.async_block_till_done()
        assert calls[-1].data["brightness_pct"] == 32
    with pytest.raises(vol.Invalid):
        validate_item("scenes", {"daylight": 51})


async def test_media_auto_during_relay_wait_does_not_wake_room(hass):
    from .test_ordering import Gate

    data, calls, _ = await players(hass, only_if_on=False)
    await change(hass, "light.a", "off", **COLOR)
    gate = Gate()
    with patch.object(data.engine, "_ensure_relays", gate.wait):
        hass.states.async_set("media_player.tv", "playing")
        await gate.entered()
        try:
            hass.states.async_set("media_player.tv", "idle")
            await hass.async_add_executor_job(lambda: None)
        finally:
            gate.release.set()
        await hass.async_block_till_done()
    assert not calls and data.engine.runtime["a"].media_owner is None


@pytest.mark.parametrize("unusable", ["off", "deleted"])
async def test_handover_only_resumes_a_usable_playing_scene(hass, unusable):
    data, calls, _ = await players(hass)
    await change(hass, "media_player.tv", "playing")
    music = data.store.get("bindings", "music")
    action = {"type": "off"} if unusable == "off" else {"type": "scene", "scene_id": "gone"}
    cfg = {**music["config"], "states": {"playing": action}}
    await add(data, "bindings", {**music, "rooms": ["a"], "config": cfg})
    off = async_mock_service(hass, "light", "turn_off")
    await change(hass, "media_player.music", "playing", source="Radio")
    assert data.engine.runtime["a"].media_owner == "tv"
    await change(hass, "media_player.tv", "idle")
    assert not off
    assert data.engine.runtime["a"].override_scene_id is None
    assert calls[-1].data["brightness_pct"] == 30
