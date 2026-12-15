"""Day/night room brightness adjustment: twilight blend, light trims, the twilight update and its skip rules."""

from datetime import timedelta
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.core import Context, HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.light_manager import defaults
from custom_components.light_manager.engine import LightManagerEngine

from .test_engine import COLOR, DIM, add, by_light, setup

WHITE = {"supported_color_modes": ["color_temp"]}


def test_night_weight():
    w = LightManagerEngine.night_weight
    assert w(10) == 0 and w(0) == 0
    assert w(-3) == 0.5
    assert w(-6) == 1 and w(-20) == 1
    assert w(None) == 0  # no location: day
    # polar day / night: the sun never crosses, so the weight never moves
    assert all(w(e) == 0 for e in (2, 5, 20)) and all(w(e) == 1 for e in (-8, -12, -30))


def test_room_migration_to_adjustments():
    room = {"id": "r", "modifier": 70, "modifiers": {"s1": 30}}
    assert defaults.migrate_room_brightness(room)
    assert room == {"id": "r", "adjust_day": -15, "adjust_night": -15}  # round((70 - 100) / 2)
    assert not defaults.migrate_room_brightness(room)  # idempotent
    fresh = {"id": "n"}
    defaults.migrate_room_brightness(fresh)
    assert fresh["adjust_day"] == fresh["adjust_night"] == 0
    # the v0.30 multipliers: 150% -> +25, 5% -> -48 (rounded), 100% -> 0
    m1 = {"id": "m", "modifier_day": 150, "modifier_night": 5}
    assert defaults.migrate_room_brightness(m1)
    assert m1 == {"id": "m", "adjust_day": 25, "adjust_night": -48}
    assert defaults._to_adjust(100) == 0 and defaults._to_adjust(200) == 50 and defaults._to_adjust("x") == 0


async def test_store_load_migrates_multipliers(hass: HomeAssistant, hass_storage):
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": {}, "schedules": {}, "bindings": {},
        "rooms": {"r": {"id": "r", "name": "R", "lights": [], "modifier_day": 120, "modifier_night": 60}},
        "meta": {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": 8, "step_transition": True}}}
    data = await setup(hass)
    room = data.store.get("rooms", "r")
    assert (room["adjust_day"], room["adjust_night"]) == (10, -20) and "modifier_day" not in room


async def test_import_maps_old_room_brightness(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    export = {"format": "light_manager", "version": 1, "scenes": {}, "schedules": {}, "bindings": {},
              "rooms": {"r1": {"id": "r1", "name": "Old", "lights": [], "modifier": 60, "modifiers": {"x": 20}}}}
    await client.send_json({"id": 1, "type": "light_manager/import", "data": export})
    assert (await client.receive_json())["success"]
    room = data.store.get("rooms", "r1")
    assert (room["adjust_day"], room["adjust_night"]) == (-20, -20) and "modifiers" not in room and "modifier" not in room


async def _room(hass, data, **room):
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", DIM)
    scene = await add(data, "scenes", {"name": "S", "brightness": 80, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    r = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"], "adjust_day": 0, "adjust_night": -20, **room})
    return scene, r


async def test_apply_mid_twilight_and_trims(hass: HomeAssistant):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    scene, room = await _room(hass, data, light_trims={"light.b": 50})
    with patch.object(data.engine, "sun_elevation", return_value=-3):  # half way: -10 points
        assert data.engine.room_adjust(room["id"]) == -10
        await data.engine.async_apply_scene(room["id"], scene["id"])
        await hass.async_block_till_done()
    got = by_light(calls)
    assert got["light.a"]["brightness_pct"] == 70  # 80 - 10
    assert got["light.b"]["brightness_pct"] == 35  # then x trim 50%
    with patch.object(data.engine, "sun_elevation", return_value=5):
        assert data.engine.room_adjust(room["id"]) == 0
    with patch.object(data.engine, "sun_elevation", return_value=-9):
        assert data.engine.room_adjust(room["id"]) == -20
        assert data.engine.status()["rooms"][room["id"]]["adjust"] == -20


async def test_adjustment_clamps_and_never_switches_off(hass: HomeAssistant):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.a", "off", DIM)
    low = await add(data, "scenes", {"name": "Low", "brightness": 3, "color_mode": "brightness"})
    high = await add(data, "scenes", {"name": "High", "brightness": 95, "color_mode": "brightness"})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "adjust_day": -10, "adjust_night": -10})
    await data.engine.async_apply_scene(room["id"], low["id"])
    await hass.async_block_till_done()
    assert by_light(calls)["light.a"]["brightness_pct"] == 1
    room["adjust_day"] = room["adjust_night"] = 10
    await add(data, "rooms", room)
    calls.clear()
    await data.engine.async_apply_scene(room["id"], high["id"])
    await hass.async_block_till_done()
    assert by_light(calls)["light.a"]["brightness_pct"] == 100


async def _lit(hass, data, room, scene, elevation=2):
    """Apply at a given sun position, then show the lights on with what was sent."""
    calls = async_mock_service(hass, "light", "turn_on")
    with patch.object(data.engine, "sun_elevation", return_value=elevation):
        await data.engine.async_apply_scene(room["id"], scene["id"])
        await hass.async_block_till_done()
    for e, d in by_light(calls).items():
        hass.states.async_set(e, "on", {**(COLOR if e == "light.a" else DIM), "brightness": round(d["brightness_pct"] * 2.55)},
                              context=data.engine._ctx())
    await hass.async_block_till_done()
    data.engine.runtime[room["id"]].fade_until = 0  # the fade has ended
    calls.clear()
    return calls


async def test_twilight_update_brightness_only_and_ours(hass: HomeAssistant):
    data = await setup(hass)
    scene, room = await _room(hass, data)
    calls = await _lit(hass, data, room, scene)
    with patch.object(data.engine, "sun_elevation", return_value=-3):
        assert await data.engine._twilight_room(room["id"]) == 2
        await hass.async_block_till_done()
    assert calls and all(set(c.data) == {"entity_id", "brightness_pct", "transition"} for c in calls)
    assert by_light(calls)["light.a"]["brightness_pct"] == 70
    # the bulbs' reports (another context) are recognised as our own change
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 178}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" not in data.engine.external
    # nothing left to send: under 1% difference
    calls.clear()
    with patch.object(data.engine, "sun_elevation", return_value=-3):
        assert await data.engine._twilight_room(room["id"]) == 0
    assert not calls


async def test_staggered_twilight_update_respects_later_manual_level(hass):
    data = await setup(hass)
    engine = data.engine
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "Daylight", "brightness": 80})
    for rid in ("a", "b", "c"):
        light = f"light.{rid}"
        hass.states.async_set(light, "on", {**COLOR, "brightness": 204})
        await add(data, "rooms", {"id": rid, "name": rid, "lights": [light], "adjust_day": 0, "adjust_night": -20,
                                  "default_scene": scene["id"]})
        engine.runtime[rid].last_scene_id = scene["id"]
    await hass.async_block_till_done()
    calls.clear()
    with patch.object(engine, "sun_elevation", return_value=-3):
        engine._twilight_tick(None)
        await hass.async_block_till_done()
        assert set(by_light(calls)) == {"light.a"}
        await engine.async_run_action(["b"], {"type": "brightness", "level": 32})
        await hass.async_block_till_done()
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=12))
        await hass.async_block_till_done()
    assert [(c.data["entity_id"], c.data["brightness_pct"]) for c in calls] == [
        (["light.a"], 70), (["light.b"], 32), (["light.c"], 70),
    ]


async def test_twilight_skip_rules(hass: HomeAssistant):
    data = await setup(hass)
    scene, room = await _room(hass, data)
    rid = room["id"]
    calls = await _lit(hass, data, room, scene)
    eng = data.engine
    rt = eng.runtime[rid]
    with patch.object(eng, "sun_elevation", return_value=-3):
        rt.fade_until = 1e12  # mid-fade
        assert await eng._twilight_room(rid) == 0
        rt.fade_until = 0
        rt.adjusted = True  # brightness set by hand
        assert await eng._twilight_room(rid) == 0
        rt.adjusted = False
        eng.external.add("light.a")  # changed outside: that light is left
        assert await eng._twilight_room(rid) == 1
        eng.external.discard("light.a")
        eng._level.clear()
        # a plan change in under 2 minutes
        soon = (dt_util.now() + timedelta(seconds=60)).strftime("%H:%M")
        await add(data, "schedules", {"name": "P", "rooms": [rid], "periods": [{"id": "p", "trigger": "time", "time": soon, "scene_id": scene["id"]}]})
        rt.last_scene_id = scene["id"]
        assert await eng._twilight_room(rid) == 0
        data.store.data["schedules"].clear()
        # off rooms
        hass.states.async_set("light.a", "off", COLOR)
        hass.states.async_set("light.b", "off", DIM)
        await hass.async_block_till_done()
        assert await eng._twilight_room(rid) == 0
    assert not [c for c in calls if "light.a" in str(c.data["entity_id"])]


async def test_twilight_skips_stepping_lights_and_steps_use_the_blend(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", WHITE)
    scene = await add(data, "scenes", {
        "name": "D", "brightness": 80, "color_mode": "color_temp", "color_temp_kelvin": 2700,
        "accent": {"type": "dynamic", "brightness": 60, "palette": [[255, 0, 0], [0, 0, 255]], "effect": "rotate", "interval": 10},
    })
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"], "adjust_day": 0, "adjust_night": -20})
    calls = await _lit(hass, data, room, scene)
    eng = data.engine
    with patch.object(eng, "sun_elevation", return_value=-3):
        assert await eng._twilight_room(room["id"]) == 1  # only the static white main light
        await hass.async_block_till_done()
        assert list(by_light(calls)) == ["light.b"]
        calls.clear()
        await eng._dynamic_step(room["id"], scene["id"], "accent")
        await hass.async_block_till_done()
    step = by_light(calls)["light.a"]
    assert step["brightness_pct"] == 50 and "rgb_color" in step  # 60 - 10, colour and level in one command


async def test_breathe_step_uses_the_blend(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.b", "off", WHITE)
    scene = await add(data, "scenes", {"name": "B", "brightness": 80, "color_mode": "color_temp", "color_temp_kelvin": 2700,
                                       "breathe": {"on": True, "to": 50, "period_s": 10}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.b"], "adjust_day": 0, "adjust_night": -20})
    calls = await _lit(hass, data, room, scene)
    eng = data.engine
    with patch.object(eng, "sun_elevation", return_value=-3):
        assert await eng._twilight_room(room["id"]) == 0  # Breathe owns this light
        await eng._breathe_step(room["id"], scene["id"], "main")  # low point
        await eng._breathe_step(room["id"], scene["id"], "main")  # back up
        await hass.async_block_till_done()
    assert [c.data["brightness_pct"] for c in calls] == [35, 70]  # (80 - 10) x 50%, then 80 - 10


async def test_sun_elevation_uses_the_astral_observer(hass: HomeAssistant):
    """Newer HA has get_astral_observer (get_astral_location is deprecated); both give the same elevation."""
    from astral import Observer

    from custom_components.light_manager import engine as engine_mod

    data = await setup(hass)
    when = dt_util.utcnow().replace(hour=12, minute=0)
    observer = Observer(hass.config.latitude, hass.config.longitude, hass.config.elevation)
    with patch.object(engine_mod, "get_astral_observer", lambda h: observer):
        new = data.engine.sun_elevation(when)
    if getattr(engine_mod, "get_astral_location", None) is not None:  # older HA in the test venv: compare
        old_obs = engine_mod.get_astral_observer
        engine_mod.get_astral_observer = None
        try:
            old = data.engine.sun_elevation(when)
        finally:
            engine_mod.get_astral_observer = old_obs
        assert abs(new - old) < 0.05
    assert new is not None and -90 <= new <= 90
