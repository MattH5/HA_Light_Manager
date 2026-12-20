"""Check the shipped presets through the same plan, role and service paths a room uses."""

import copy
from datetime import timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.util import dt as dt_util

from custom_components.light_manager import defaults, migrations
from custom_components.light_manager.websocket_api import validate_item

from .test_engine import COLOR, DIM, add, by_light, setup


def by_name(items):
    return {item["name"]: item for item in items.values()}


def test_catalogue_and_effects():
    data, _ = migrations.fresh_config()
    assert len(data["scenes"]) == 27 and len(data["schedules"]) == 7
    for collection in ("scenes", "schedules"):
        for item in data[collection].values():
            validate_item(collection, item)
    scenes = by_name(data["scenes"])
    assert (scenes["Focus"]["brightness"], scenes["Focus"]["color_temp_kelvin"]) == (100, 5000)
    flicker = set()
    for name, scene in scenes.items():
        for part in (scene, scene["accent"], scene.get("main_colour", {})):
            if part.get("type") == "dynamic":
                assert len(part["palette"]) >= 2 and 0 < part["step_transition"] <= part["interval"]
            if part.get("flicker", {}).get("on"):
                assert not part.get("breathe", {}).get("on")
                flicker.add(name)
    assert flicker == {"Fireplace"}
    assert {n for n, s in scenes.items() if s.get("white_only")} == {"Movie night", "Aurora", "Fireplace"}
    assert all(s.get("white_only", {}).get("mode") != "dim" for s in scenes.values())
    for plan in data["schedules"].values():
        assert len(plan["periods"]) == len(defaults.PLANS[plan["name"]])
        assert not plan["rooms"]
        for period in plan["periods"]:
            scene = data["scenes"][period["scene_id"]]
            assert "kind" not in scene and "main_colour" not in scene
            for part in (scene, scene["accent"]):
                assert part["type"] == "static" and part["color_mode"] == "color_temp"
                assert part["brightness"] >= 25, (plan["name"], scene["name"])
                assert not part.get("flicker") and not part.get("breathe")


def test_bedtime_and_morning_have_distinct_steps_on_both_light_roles():
    for role in ("main", "accent"):
        def brightness(name):
            scene = defaults.SCENES[name]
            return (scene if role == "main" else scene["accent"])["brightness"]

        evening = ["Relax", "Evening", "Cosy", "Night", "Night light"]
        morning = ["Night light", "Night", "Wake up", "Morning", "Bright"]
        assert all(brightness(a) > brightness(b) for a, b in zip(evening, evening[1:]))
        assert all(brightness(a) < brightness(b) for a, b in zip(morning, morning[1:]))


async def test_local_routines_and_sunset(hass):
    data = await setup(hass)
    plans = by_name(data.store.items("schedules"))
    start = dt_util.start_of_local_day()

    def at(name, hh, mm=0):
        period = data.engine.active_period(plans[name], start + timedelta(hours=hh, minutes=mm))
        return data.store.get("scenes", period["scene_id"])["name"]

    assert at("Bathroom", 5, 45) == "Wake up"
    assert at("Bathroom", 6, 15) == "Morning"
    assert at("Bathroom", 7) == at("Bathroom", 19, 29) == "Bright"
    assert at("Bathroom", 22) == "Cosy" and at("Bathroom", 22, 30) == "Night"
    assert at("Kitchen", 19, 30) == "Reading" and at("Kitchen", 22, 30) == "Evening"
    assert at("Kitchen", 23, 30) == "Cosy"
    assert at("Bedroom", 6, 30) == "Wake up" and at("Bedroom", 21, 45) == "Night"
    assert at("Bedroom", 22, 30) == at("Kids' room", 21) == "Night light"
    assert at("Kids' room", 20) == "Night"
    assert at("Study", 23) == at("Study", 0, 30) == "Evening"
    assert at("Study", 8) == at("Study", 17, 59) == "Focus"
    assert at("Study", 18) == "Reading" and at("Living areas", 21) == "Cosy"

    for hour in (17, 20):
        sunset = dt_util.as_utc(start + timedelta(hours=hour))
        with patch("custom_components.light_manager.engine_plans.get_astral_event_date", return_value=sunset):
            assert at("Everyday", hour - 1, 29) == "Bright"
            assert at("Everyday", hour - 1, 30) == "Golden hour"
            assert at("Everyday", hour + 1) == "Relax"
            assert at("Everyday", 22, 30) == "Evening"
            assert at("Everyday", 23, 30) == "Cosy" and at("Everyday", 1) == "Night"


@pytest.mark.parametrize(("hour", "minute", "skipped"), [
    (21, 29, set()), (21, 30, {"Relax"}), (22, 0, {"Relax"}),
    (23, 0, {"Golden hour", "Relax"}), (23, 45, {"Golden hour", "Relax"}),
])
async def test_everyday_keeps_fixed_evening(hass, hour, minute, skipped):
    data = await setup(hass)
    engine = data.engine
    plan = by_name(data.store.items("schedules"))["Everyday"]
    plan["name"] = "Home"  # identity survives a rename
    periods = {data.store.get("scenes", p["scene_id"])["name"]: p for p in plan["periods"]}
    original = copy.deepcopy(plan)
    day = dt_util.start_of_local_day()
    evening = day + timedelta(hours=22, minutes=30)
    cosy = evening + timedelta(hours=1)

    def sunset(_hass, _event, date):
        return dt_util.as_utc(dt_util.start_of_local_day(date) + timedelta(hours=hour, minutes=minute))

    with patch("custom_components.light_manager.engine_plans.get_astral_event_date", side_effect=sunset):
        assert engine.active_period(plan, evening) == periods["Evening"]
        assert engine.active_period(plan, cosy - timedelta(seconds=1)) == periods["Evening"]
        assert engine.next_boundary(plan, evening) == cosy
        assert engine.active_period(plan, cosy) == periods["Cosy"]
        assert engine.active_period(plan, day + timedelta(days=1, minutes=59)) == periods["Cosy"]
        assert engine.next_boundary(plan, cosy) == day + timedelta(days=1, hours=1)
        status = engine.status()["schedules"][plan["id"]]["period_starts"]
        assert {name for name, p in periods.items() if status[p["id"]] is None} == skipped
        before = "Bright" if "Golden hour" in skipped else "Golden hour" if skipped else "Relax"
        assert engine.active_period(plan, evening - timedelta(seconds=1)) == periods[before]
        assert plan == original


async def test_everyday_late_sunset_auto_and_status(hass):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.main", "off", {"supported_color_modes": ["color_temp"]})
    room = await add(data, "rooms", {"name": "Test", "lights": ["light.main"]})
    plan = by_name(data.store.items("schedules"))["Everyday"]
    plan["rooms"] = [room["id"]]
    day = dt_util.start_of_local_day()
    when = day + timedelta(hours=23)
    sunset = dt_util.as_utc(day + timedelta(hours=22))
    with patch("custom_components.light_manager.engine_plans.get_astral_event_date", return_value=sunset), \
            patch("custom_components.light_manager.engine_plans.dt_util.now", return_value=when):
        status = data.engine.status()["schedules"][plan["id"]]
        assert status["active_period_id"] == plan["periods"][4]["id"]
        assert status["next_change"] == (when + timedelta(minutes=30)).isoformat()
        await data.engine.async_run_action([room["id"]], {"type": "on"})
        sent = by_light(calls)["light.main"]
        assert (sent["brightness_pct"], sent["color_temp_kelvin"]) == (42, 2500)


async def test_everyday_custom_times_and_tomorrow(hass):
    data = await setup(hass)
    engine = data.engine
    plan = by_name(data.store.items("schedules"))["Everyday"]
    day = dt_util.start_of_local_day()

    def sunset(_hass, _event, date):
        hour = 22 if date == day.date() else 18
        return dt_util.as_utc(dt_util.start_of_local_day(date) + timedelta(hours=hour))

    with patch("custom_components.light_manager.engine_plans.get_astral_event_date", side_effect=sunset):
        relax = plan["periods"][3]
        assert engine.active_period(plan, day + timedelta(days=1, hours=19)) == relax
        for custom in (dict(plan, edited=True), dict(plan, default=None)):
            assert engine.active_period(custom, day + timedelta(hours=23)) == relax
            assert engine.next_boundary(custom, day + timedelta(hours=22, minutes=30)) == day + timedelta(hours=23)


@pytest.mark.parametrize("layout", ["main", "accent", "mixed"])
async def test_overnight_switch_on_by_room(hass, layout):
    """A colour bulb can be the only light in a room. Check the actual Auto command for each layout."""
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    bulbs = {"light.main": {"supported_color_modes": ["color_temp"]}, "light.accent": COLOR}
    lights = [entity for entity in bulbs if layout == "mixed" or entity == f"light.{layout}"]
    for entity in lights:
        hass.states.async_set(entity, "off", bulbs[entity])
    room = await add(data, "rooms", {"name": "Test", "lights": lights})
    expected = {
        "Bedroom": (25, 25), "Kids' room": (25, 25),
        "Bathroom": (30, 32), "Living areas": (30, 32), "Everyday": (30, 32),
        "Kitchen": (35, 38), "Study": (42, 44),
    }
    plans = by_name(data.store.items("schedules"))
    assert plans.keys() == expected.keys()
    start = dt_util.start_of_local_day()
    for name, (main, accent) in expected.items():
        plans[name]["rooms"] = [room["id"]]
        for when in (start + timedelta(hours=2), start + timedelta(hours=5, minutes=29)):
            calls.clear()
            with patch("custom_components.light_manager.engine_plans.dt_util.now", return_value=when):
                await data.engine.async_run_action([room["id"]], {"type": "on"})
            sent = by_light(calls)
            assert set(sent) == set(lights)
            for entity in lights:
                assert sent[entity]["brightness_pct"] == (main if entity == "light.main" else accent), name
                assert 2000 <= sent[entity]["color_temp_kelvin"] <= 2500
        plans[name]["rooms"] = []


async def test_task_and_night_light_on_mixed_bulbs(hass):
    data = await setup(hass)
    calls = async_mock_service(hass, "light", "turn_on")
    bulbs = {"light.white": {"supported_color_modes": ["color_temp"], "min_color_temp_kelvin": 2200},
             "light.strip": COLOR, "light.rgb": {"supported_color_modes": ["rgb"]}, "light.dim": DIM}
    for entity, attrs in bulbs.items():
        hass.states.async_set(entity, "off", attrs)
    room = await add(data, "rooms", {"name": "Study", "lights": list(bulbs)})
    scenes = by_name(data.store.items("scenes"))
    for name, level, kelvin, accent, warm in [
        ("Focus", 100, 5000, 90, 4800), ("Bright", 100, 4500, 95, 4500),
        ("Wake up", 35, 2400, 35, 2200), ("Night", 30, 2200, 32, 2000),
        ("Night light", 25, 2200, 25, 2000),
    ]:
        calls.clear()
        await data.engine.async_apply_scene(room["id"], scenes[name]["id"])
        sent = by_light(calls)
        assert sent["light.white"]["brightness_pct"] == sent["light.dim"]["brightness_pct"] == level
        assert sent["light.white"]["color_temp_kelvin"] == kelvin
        assert "color_temp_kelvin" not in sent["light.dim"]
        for entity in ("light.strip", "light.rgb"):
            assert sent[entity]["brightness_pct"] == accent
            assert sent[entity]["color_temp_kelvin"] == warm and "rgb_color" not in sent[entity]


async def test_entertaining_uses_lamps_before_overheads(hass):
    data = await setup(hass)
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    bulbs = {"light.white": DIM, "light.overhead": COLOR, "light.strip": COLOR,
             "light.lamp": {"supported_color_modes": ["color_temp"]}}
    for entity, attrs in bulbs.items():
        hass.states.async_set(entity, "on", attrs)
    room = await add(data, "rooms", {"name": "Lounge", "lights": list(bulbs),
                                     "roles": {"light.overhead": "main", "light.lamp": "accent"}})
    scenes = by_name(data.store.items("scenes"))

    async def apply(name):
        on.clear()
        off.clear()
        await data.engine.async_apply_scene(room["id"], scenes[name]["id"])
        return by_light(on)

    movie = await apply("Movie night")
    assert set(by_light(off)) == {"light.white"}
    assert movie["light.strip"]["brightness_pct"] == 16 and movie["light.strip"]["color_temp_kelvin"] == 3000
    assert movie["light.overhead"]["brightness_pct"] == 6 and not data.engine._dynamic_parts(scenes["Movie night"])
    assert (await apply("Bedtime"))["light.lamp"]["color_temp_kelvin"] == 2000
    for name, white, main, strip, interval, fade in [
        ("Listening", 6, 12, 34, 30, 26), ("Chill", 26, 26, 54, 60, 52), ("Party", 12, 32, 82, 1.5, 1),
    ]:
        sent = await apply(name)
        assert not off
        assert [sent[f"light.{key}"]["brightness_pct"] for key in ("white", "overhead", "strip")] == [white, main, strip]
        assert ("rgb_color" in sent["light.overhead"]) == (name != "Chill")
        assert "rgb_color" in sent["light.strip"]
        part = data.engine._dynamic_parts(scenes[name])["accent"]
        assert (part["interval"], part["step_transition"], part["timing"]) == (interval, fade, "turns")
        assert not part.get("breathe") and not part.get("flicker")
    await apply("Dinner")
    assert not data.engine._dynamic_parts(scenes["Dinner"])


async def test_suggested_favourites_match_restore_and_follow_renames(hass):
    data = await setup(hass)
    config = data.store.data
    for entity, attrs in (("light.colour", COLOR), ("light.white", DIM)):
        hass.states.async_set(entity, "off", attrs)
    for colour in (True, False):
        entity = "light.colour" if colour else "light.white"
        room = await add(data, "rooms", {"name": entity, "lights": [entity]})
        rid = room["id"]
        for plan in config["schedules"].values():
            plan["rooms"] = [rid]
            plan["name"] = "My plan"
            ids = defaults.default_favourites(config, rid, colour)
            assert data.engine.favourite_scene_ids(rid) == ids
            names = [config["scenes"][sid]["name"] for sid in ids]
            assert "Party" not in names and len(names) <= 10
            if plan["default"] == "Bedroom":
                assert ("Listening" in names) == colour
            if plan["default"] in ("Kitchen", "Living areas"):
                assert "Dinner" in names
            plan["rooms"] = []


# Actual v8 values, including the pre-bookkeeping fingerprint inputs.
SHARED = [("time", "06:00", 0, "Morning"), ("time", "08:30", 0, "Bright"),
          ("sunset", None, -30, "Golden hour"), ("time", "21:30", 0, "Relax"),
          ("time", "23:30", 0, "Night"), ("time", "01:00", 0, "Night light")]


def older_config():
    data, meta = migrations.fresh_config()
    scenes, plans = data["scenes"], data["schedules"]
    for items, names in ((scenes, ["Listening"]), (plans, ["Kitchen", "Bathroom"])):
        for name in names:
            del items[by_name(items)[name]["id"]]
    focus = by_name(scenes)["Focus"]
    focus.update(color_temp_kelvin=6000, accent={"type": "static", "brightness": 35, "color_mode": "rgb",
                                               "rgb_color": [90, 170, 255]})
    plans["shared"] = {"id": "shared", "name": "Kitchen & bathroom", "rooms": [], "enabled": True,
                       "periods": defaults._periods(SHARED, scenes), "transition": 60}
    for item in [*scenes.values(), *plans.values()]:
        defaults.mark(item, item["name"], 8)
    meta["defaults_version"] = 8
    return data, meta


@pytest.mark.parametrize("marked", [True, False])
def test_shared_plan_and_legacy_looks(marked):
    data, meta = older_config()
    if not marked:
        meta.pop("default_flags")
        for collection in ("scenes", "schedules"):
            for item in data[collection].values():
                for key in defaults.BOOKKEEPING:
                    item.pop(key)
    scenes = by_name(data["scenes"])
    focus = scenes["Focus"]
    focus.update(favourite=True, photo=2)
    data["rooms"]["study"] = {"id": "study", "favorites_add": [focus["id"]]}
    migrations.migrate_config(data, meta)
    assert focus["accent"]["brightness"] == 90 and focus["favourite"] and focus["photo"] == 2
    assert data["rooms"]["study"]["favorites_add"] == [focus["id"]]
    assert data["schedules"]["shared"]["name"] == "Kitchen"
    assert set(by_name(data["schedules"])) == set(defaults.PLANS)
    before = copy.deepcopy(data)
    migrations.migrate_config(data, meta)
    assert data == before and "Listening" in by_name(data["scenes"])


@pytest.mark.parametrize("changes", [{"rooms": ["k", "b"]}, {"enabled": False}, {"name": "Mine"}, {"edited": True}])
def test_used_or_customised_shared_plan_is_never_reassigned(changes):
    data, meta = older_config()
    data["schedules"]["shared"].update(changes)
    original = copy.deepcopy(data["schedules"]["shared"])
    migrations.migrate_config(data, meta)
    assert data["schedules"]["shared"] == original
    assert all(not by_name(data["schedules"])[name]["rooms"] for name in ("Kitchen", "Bathroom"))


def test_no_reseeding_deletions_no_custom_collisions_or_incomplete_plans():
    data, meta = older_config()
    scenes, plans = data["scenes"], data["schedules"]
    missing = by_name(scenes)["Morning"]["id"]
    del scenes[missing]
    del plans[by_name(plans)["Study"]["id"]]
    scenes["mine"] = {"id": "mine", "name": "Listening", "brightness": 57}
    scenes["bright"] = {"id": "bright", "name": "Morning", "brightness": 98}
    plans["mine"] = {"id": "mine", "name": "Bathroom", "periods": [], "rooms": []}
    bedroom = by_name(plans)["Bedroom"]
    bedroom["periods"] = [period for period in bedroom["periods"] if period["scene_id"] != missing]
    before = copy.deepcopy(bedroom)
    migrations.migrate_config(data, meta)
    assert before == bedroom
    assert "Kitchen" not in by_name(plans) and "Study" not in by_name(plans)
    defaults.restore_all(data)
    assert scenes["mine"]["brightness"] == 57 and plans["mine"]["periods"] == []
    assert "default" not in scenes["bright"] and "default" not in scenes["mine"]


def test_new_names_already_used_by_renamed_presets():
    data, meta = older_config()
    data["schedules"]["shared"]["name"] = "Kitchen"
    by_name(data["scenes"])["Chill"]["name"] = "Listening"
    migrations.migrate_config(data, meta)
    for _ in range(2):
        assert [s["name"] for s in data["scenes"].values()].count("Listening") == 1
        assert [p["name"] for p in data["schedules"].values()].count("Kitchen") == 1
        assert by_name(data["scenes"])["Listening"]["default"] == "Chill"
        assert by_name(data["schedules"])["Kitchen"]["default"] == "Kitchen & bathroom"
        defaults.restore_all(data)


def test_v9_night_levels_and_room_assignments_upgrade_without_overwriting_edits():
    data, meta = migrations.fresh_config()
    meta["defaults_version"] = 9
    scenes, plans = by_name(data["scenes"]), by_name(data["schedules"])
    for item in [*scenes.values(), *plans.values()]:
        defaults.mark(item, item["name"], 9)
    low = scenes["Night light"]
    low.update(name="Bedside", brightness=2, favourite=True)
    low["accent"]["brightness"] = 2
    scenes["Night"].update(brightness=28, edited=True)
    study = plans["Study"]
    study["rooms"] = ["study"]
    study["periods"][-1:] = defaults._periods(
        [("time", "23:00", 0, "Night"), ("time", "00:30", 0, "Night light")], data["scenes"])
    plans["Kitchen"].update(edited=True, rooms=["kitchen"])
    plans["Kitchen"]["periods"][-1]["time"] = "23:45"
    custom = copy.deepcopy(plans["Kitchen"])
    migrations.migrate_config(data, meta)
    assert low["name"] == "Bedside" and low["favourite"] and low["brightness"] == low["accent"]["brightness"] == 25
    assert plans["Study"]["rooms"] == ["study"]
    assert plans["Study"]["periods"][-1]["scene_id"] == scenes["Evening"]["id"]
    assert scenes["Night"]["brightness"] == 28 and plans["Kitchen"] == custom
    assert meta["defaults_version"] == defaults.DEFAULTS_VERSION


def test_v10_upgrade_raises_unchanged_levels_and_respects_a_dimmer_user_scene():
    data, meta = migrations.fresh_config()
    meta["defaults_version"] = 10
    scenes = by_name(data["scenes"])
    for name, main, accent in [("Wake up", 20, 20), ("Evening", 38, 40), ("Cosy", 24, 32),
                               ("Night", 15, 18), ("Night light", 10, 10)]:
        scene = scenes[name]
        defaults.mark(scene, name, 10)
        scene["brightness"], scene["accent"]["brightness"] = main, accent
    scenes["Night light"].update(edited=True, brightness=12)
    migrations.migrate_config(data, meta)
    for name in ("Wake up", "Evening", "Cosy", "Night"):
        assert defaults.scene_look(scenes[name]) == defaults.scene_look(defaults.SCENES[name])
    assert scenes["Night light"]["brightness"] == 12
    assert scenes["Night light"]["accent"]["brightness"] == 10
