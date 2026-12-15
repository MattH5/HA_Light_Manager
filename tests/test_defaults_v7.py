"""Defaults v7: values, invariants, and the upgrade of untouched scenes and plans only."""

import copy

from homeassistant.core import HomeAssistant

from custom_components.light_manager import defaults
from custom_components.light_manager.engine_shared import FLICKER_BASE, PHOTOSENSITIVE_STEP

from .legacy_defaults import V6_PLANS, V6_SCENES, V7_DIM_SCENES
from .test_engine import setup


def _parts(spec):
    return [p for p in (spec, spec.get("accent"), spec.get("main_colour")) if isinstance(p, dict) and p]


def test_defaults_values_and_invariants():
    S = defaults.SCENES
    assert len(S) == 26 and len(defaults.PLANS) == 6 and defaults.DEFAULTS_VERSION == 8
    assert (S["Bright"]["brightness"], S["Bright"]["color_temp_kelvin"]) == (100, 5000)
    # night ladder (white main %)
    assert [S[n]["brightness"] for n in ("Golden hour", "Relax", "Evening", "Cosy", "Night", "Night light")] == [85, 70, 60, 50, 40, 10]
    # mood scenes: accent leads (white main / colour main / accent)
    lead = {n: (S[n]["brightness"], S[n]["main_colour"]["brightness"], S[n]["accent"]["brightness"])
            for n in ("Fireplace", "Chill", "Romantic", "Party", "Movie night")}
    assert lead == {"Fireplace": (10, 15, 65), "Chill": (12, 20, 60), "Romantic": (10, 15, 50), "Party": (15, 50, 100),
                    "Movie night": (3, 15, 25)}
    assert S["Dinner"]["brightness"] == 45
    assert {n: S[n]["accent"]["interval"] for n in ("Party", "Fireplace", "Halloween", "Festive", "Gaming", "Aurora")} == \
        {"Party": 1, "Fireplace": 1.5, "Halloween": 3, "Festive": 5, "Gaming": 8, "Aurora": 12}
    # Movie night keeps its colours; white-only mains off there, in Fireplace and Aurora
    assert S["Movie night"]["main_colour"]["rgb_color"] == [255, 80, 25]
    assert S["Movie night"]["accent"]["palette"] == V6_SCENES["Movie night"]["accent"]["palette"]
    assert {n for n, s in S.items() if (s.get("white_only") or {}).get("mode") == "off"} == {"Movie night", "Fireplace", "Aurora"}
    assert not any((s.get("white_only") or {}).get("mode") == "dim" for s in S.values())  # v8: Dim was a no-op
    # Flicker instead of Breathe in the candle and fire scenes
    flick = {n for n, s in S.items() for p in _parts(s) if (p.get("flicker") or {}).get("on")}
    assert flick == {"Fireplace", "Cosy", "Romantic", "Halloween"}
    for s in S.values():
        for p in _parts(s):
            assert not ((p.get("flicker") or {}).get("on") and (p.get("breathe") or {}).get("on"))
            if p.get("type") == "dynamic":
                assert p["interval"] >= PHOTOSENSITIVE_STEP and p["step_transition"] <= p["interval"]


def test_plans_night_levels():
    S, P = defaults.SCENES, defaults.PLANS
    assert [(t, S[n]["brightness"]) for _, t, _, n in P["Everyday"] if t and t >= "21:00"] == [("21:30", 60), ("23:00", 40)]
    assert ("time", "01:00", 0, "Night light") in P["Everyday"] and ("sunset", None, 60, "Relax") in P["Everyday"]
    assert ("time", "00:30", 0, "Night light") in P["Bedroom"]
    assert not any(n == "Night light" for *_, n in P["Living areas"])  # living areas never drop to Night light
    assert len(P["Everyday"]) == 7


async def test_v7_upgrades_only_untouched(hass: HomeAssistant, hass_storage):
    scenes, by_name = {}, {}
    for i, (name, spec) in enumerate(V6_SCENES.items()):
        sid = f"s{i}"
        scenes[sid] = {"id": sid, "name": name, **copy.deepcopy(spec)}
        by_name[name] = sid
    scenes[by_name["Relax"]]["brightness"] = 55  # edited
    scenes[by_name["Fireplace"]]["favourite"] = True  # starred: still untouched
    plans = {}
    for i, (name, spec) in enumerate(V6_PLANS.items()):
        periods = [{"id": f"{i}-{j}", "trigger": t, **({"time": tm} if tm else {}), **({"offset": o} if o else {}),
                    "scene_id": by_name[n]} for j, (t, tm, o, n) in enumerate(spec)]
        plans[f"p{i}"] = {"id": f"p{i}", "name": name, "rooms": ["r"], "periods": periods, "transition": 60}
    plans["p1"]["periods"][-1]["time"] = "23:45"  # Living areas edited
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": scenes, "rooms": {}, "bindings": {}, "schedules": plans,
        "meta": {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": 6, "step_transition": True}}}
    data = await setup(hass)
    got = {s["name"]: s for s in data.store.items("scenes").values()}
    assert got["Relax"]["brightness"] == 55  # edited: kept
    assert got["Evening"]["brightness"] == 60 and got["Night"]["brightness"] == 40
    fire = got["Fireplace"]
    assert fire["accent"]["flicker"]["on"] and fire["white_only"] == {"mode": "off"} and fire["favourite"] is True
    assert got["Movie night"]["white_only"] == {"mode": "off"} and got["Movie night"]["id"] == by_name["Movie night"]
    plan = {p["name"]: p for p in data.store.items("schedules").values()}
    assert len(plan["Everyday"]["periods"]) == 7 and plan["Everyday"]["rooms"] == ["r"]
    assert plan["Living areas"]["periods"][-1]["time"] == "23:45"  # edited plan kept
    assert data.store.meta["defaults_version"] == defaults.DEFAULTS_VERSION
    # bookkeeping: upgraded copies are marked current and unedited; edited ones say so
    assert {k: got["Evening"][k] for k in defaults.BOOKKEEPING} == {"default": "Evening", "default_version": 8, "edited": False}
    assert got["Relax"]["default"] == "Relax" and got["Relax"]["edited"] is True
    assert plan["Everyday"]["edited"] is False and plan["Living areas"]["edited"] is True


async def test_v8_white_only_dim_back_to_same(hass: HomeAssistant, hass_storage):
    scenes = {}
    for i, (name, spec) in enumerate(defaults.SCENES.items()):
        spec = copy.deepcopy(V7_DIM_SCENES.get(name, spec))
        scenes[f"s{i}"] = {"id": f"s{i}", "name": name, **spec}
    by = {s["name"]: s for s in scenes.values()}
    by["Chill"]["white_only"]["brightness"] = 5  # edited Dim: kept
    by["Party"]["favourite"] = True
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": scenes, "rooms": {}, "bindings": {}, "schedules": {},
        "meta": {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": 7, "step_transition": True}}}
    data = await setup(hass)
    got = {s["name"]: s for s in data.store.items("scenes").values()}
    assert got["Chill"]["white_only"] == {"mode": "dim", "brightness": 5}
    for name in ("Romantic", "Bedtime", "Gaming", "Party", "Halloween"):
        assert "white_only" not in got[name], name
    assert got["Party"]["favourite"] is True and got["Party"]["id"] == by["Party"]["id"]
    assert got["Movie night"]["white_only"] == {"mode": "off"}
    assert data.store.meta["defaults_version"] == 8


def test_no_default_changes_faster_than_three_times_a_second():
    """Only user-made scenes may go under PHOTOSENSITIVE_STEP (the editor warns there)."""
    for name, s in defaults.SCENES.items():
        for p in _parts(s):
            if p.get("type") == "dynamic" and p.get("palette"):
                assert float(p.get("interval", 20)) >= PHOTOSENSITIVE_STEP, name
            if (b := p.get("breathe") or {}).get("on"):
                assert float(b.get("period_s", 10)) / 2 >= PHOTOSENSITIVE_STEP, name
            if (f := p.get("flicker") or {}).get("on"):
                assert FLICKER_BASE[f.get("speed", "medium")] * 0.5 >= PHOTOSENSITIVE_STEP, name  # its fastest gap
