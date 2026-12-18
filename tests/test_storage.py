"""Config and runtime stores, the move from the old single file, the migration pipeline and default bookkeeping."""

import copy

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.core import HomeAssistant

from custom_components.light_manager import defaults, migrations
from custom_components.light_manager.const import DOMAIN
from custom_components.light_manager.store import LightManagerStore

from .legacy_defaults import V3_SCENES, V4_MOVIE_NIGHT, V6_PLANS, V6_SCENES, V7_DIM_SCENES
from .test_engine import COLOR, add, setup

BK = defaults.BOOKKEEPING


def _unmarked_store(extra_meta=None, edit=None):
    """A single-file store: current default scenes and plans, no bookkeeping, runtime in meta."""
    scenes, by = {}, {}
    for i, (name, spec) in enumerate(defaults.SCENES.items()):
        scenes[f"s{i}"] = {"id": f"s{i}", "name": name, **copy.deepcopy(spec)}
        by[name] = f"s{i}"
    for name, change in (edit or {}).items():
        scenes[by[name]].update(change)
    plans = {}
    for i, (name, spec) in enumerate(defaults.PLANS.items()):
        periods = [{"id": f"{i}-{j}", "trigger": t, **({"time": tm} if tm else {}), **({"offset": o} if o else {}),
                    "scene_id": by[n]} for j, (t, tm, o, n) in enumerate(spec)]
        plans[f"p{i}"] = {"id": f"p{i}", "name": name, "enabled": True, "rooms": [], "periods": periods, "transition": 60}
    meta = {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": defaults.DEFAULTS_VERSION, "step_transition": True,
            "settings": {"fade_on": 2}, **(extra_meta or {})}
    return {"version": 1, "key": "light_manager", "data": {"scenes": scenes, "rooms": {}, "schedules": plans,
                                                           "bindings": {}, "meta": meta}}, by


OLD_RUNTIME = {
    "runtime": {"rooms": {"r1": {"override": "s0", "last": "s0", "motion_on": False, "hold": "until_off", "hold_until": None}},
                "external": ["light.x"]},
    "last_off": {"light.a": {"brightness": 100}},
    "ext_looks": {"r1": {"entity:scene.x": {"colours": [[1, 2, 3]], "brightness": 50, "at": 1}}},
    "photo_tokens": {"s0": "tok"},
    "pre_import": {"format": "light_manager", "scenes": {}, "rooms": {}, "schedules": {}, "bindings": {}},
    "pre_import_kind": "import",
    "relay_gang_fixes": ["switch.a: x -> y"],
}


async def test_single_file_store_split(hass: HomeAssistant, hass_storage):
    """0.33 kept runtime and caches in the config file: they move to the runtime store, the config stays intact."""
    old, by = _unmarked_store(copy.deepcopy(OLD_RUNTIME), edit={"Relax": {"brightness": 55}})
    hass_storage["light_manager"] = copy.deepcopy(old)
    store = LightManagerStore(hass)
    await store.async_load()
    config = hass_storage["light_manager"]["data"]
    assert hass_storage["light_manager.runtime"]["data"] == OLD_RUNTIME and store.cache == OLD_RUNTIME
    assert not set(OLD_RUNTIME) & set(config["meta"])
    assert config["meta"]["settings"] == {"fade_on": 2} and config["meta"]["default_flags"] is True
    for c in ("scenes", "schedules"):
        assert set(config[c]) == set(old["data"][c])
    # bookkeeping worked out once: untouched defaults unedited, the edited one marked
    scenes = config["scenes"]
    assert {k: scenes[by["Evening"]][k] for k in BK} == {"default": "Evening", "default_version": defaults.DEFAULTS_VERSION, "edited": False}
    assert scenes[by["Relax"]]["edited"] is True and scenes[by["Relax"]]["brightness"] == 55
    assert all(p["default"] == p["name"] and p["edited"] is False for p in config["schedules"].values())
    # nothing else in the config changed
    strip = lambda items: {k: {f: v for f, v in i.items() if f not in BK} for k, i in items.items()}  # noqa: E731
    assert strip(scenes) == old["data"]["scenes"] and strip(config["schedules"]) == old["data"]["schedules"]
    # loading again changes nothing
    again = LightManagerStore(hass)
    await again.async_load()
    assert hass_storage["light_manager"]["data"] == config and again.cache == OLD_RUNTIME


async def test_engine_reads_moved_runtime(hass: HomeAssistant, hass_storage):
    old, by = _unmarked_store(copy.deepcopy(OLD_RUNTIME))
    old["data"]["rooms"] = {"r1": {"id": "r1", "name": "R", "enabled": True, "lights": ["light.x"]}}
    hass.states.async_set("light.x", "on", COLOR)
    hass_storage["light_manager"] = old
    data = await setup(hass)
    assert data.engine.runtime["r1"].override_scene_id == "s0" and "light.x" in data.engine.external
    assert data.engine._last_off == OLD_RUNTIME["last_off"]


async def test_split_is_idempotent(hass: HomeAssistant, hass_storage):
    """A move that wrote the runtime store but not the config: the runtime store's copy wins, the config is cleaned."""
    old, _ = _unmarked_store({"last_off": {"light.a": {"brightness": 1}}})
    hass_storage["light_manager"] = old
    hass_storage["light_manager.runtime"] = {"version": 1, "key": "light_manager.runtime",
                                             "data": {"last_off": {"light.a": {"brightness": 200}}}}
    data = await setup(hass)
    assert data.store.cache["last_off"] == {"light.a": {"brightness": 200}}
    assert "last_off" not in hass_storage["light_manager"]["data"]["meta"]


async def test_runtime_saves_leave_config_alone(hass: HomeAssistant, hass_storage):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 50})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    before = copy.deepcopy(hass_storage["light_manager"])
    await data.engine.async_set_override(room["id"], scene["id"])
    data.engine.external.add("light.a")
    data.engine.flush()
    assert data.store.cache["runtime"]["rooms"][room["id"]]["override"] == scene["id"]
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)  # writes every pending delayed save now
    await hass.async_block_till_done()
    assert hass_storage["light_manager"] == before
    saved = hass_storage["light_manager.runtime"]["data"]
    assert saved["runtime"] == data.store.cache["runtime"] and "light.a" in saved["last_off"]
    assert "runtime" not in hass_storage["light_manager"]["data"]["meta"]


async def test_fresh_install_marked(hass: HomeAssistant, hass_storage):
    data = await setup(hass)
    scenes = data.store.items("scenes").values()
    assert len(scenes) == len(defaults.SCENES) and all(s["default"] == s["name"] and s["default_version"] == defaults.DEFAULTS_VERSION and not s["edited"] for s in scenes)
    assert all(p["default"] == p["name"] and not p["edited"] for p in data.store.items("schedules").values())
    assert {"defaults_version": defaults.DEFAULTS_VERSION, "default_flags": True, "step_transition": True}.items() <= data.store.meta.items()
    assert data.store.cache == {} or set(data.store.cache) <= set(OLD_RUNTIME)


async def test_save_sets_edited(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    relax = copy.deepcopy(next(s for s in data.store.items("scenes").values() if s["name"] == "Relax"))

    async def save(coll, item, n=[0]):  # noqa: B006
        n[0] += 1
        await client.send_json({"id": n[0], "type": f"{DOMAIN}/save", "collection": coll, "item": item})
        msg = await client.receive_json()
        assert msg["success"], msg
        return msg["result"]

    # a new name, icon or fade isn't an edit; the panel can't set the bookkeeping
    got = await save("scenes", {**relax, "name": "Unwind", "icon": "mdi:x", "transition": 9, "edited": True, "default": "Night"})
    assert {k: got[k] for k in BK} == {"default": "Relax", "default_version": defaults.DEFAULTS_VERSION, "edited": False}
    got = await save("scenes", {**got, "brightness": 40})
    assert got["edited"] is True
    got = await save("scenes", {**got, "brightness": relax["brightness"]})
    assert got["edited"] is True  # stays edited until Restore defaults
    # a copy of a default is the user's own scene
    mine = await save("scenes", {**{k: v for k, v in relax.items() if k != "id"}, "name": "Mine"})
    assert not any(k in mine for k in BK)
    # plans: rooms and enabled aren't edits, periods are
    plan = copy.deepcopy(next(p for p in data.store.items("schedules").values() if p["name"] == "Study"))
    got = await save("schedules", {**plan, "rooms": ["x"], "enabled": False})
    assert got["edited"] is False
    periods = copy.deepcopy(plan["periods"])
    periods[0]["time"] = "07:15"
    got = await save("schedules", {**got, "periods": periods})
    assert got["edited"] is True
    # Restore defaults resets the bookkeeping
    await client.send_json({"id": 99, "type": f"{DOMAIN}/restore_defaults"})
    assert (await client.receive_json())["success"]
    relax = data.store.get("scenes", relax["id"])
    assert {k: relax[k] for k in BK} == {"default": "Relax", "default_version": defaults.DEFAULTS_VERSION, "edited": False}
    assert data.store.get("schedules", plan["id"])["edited"] is False


async def test_export_import_undo_round_trip(hass: HomeAssistant, hass_ws_client, hass_storage):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    relax = next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")
    relax.update(brightness=5, edited=True)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/export"})
    exported = (await client.receive_json())["result"]
    assert set(exported) == {"format", "version", "scenes", "rooms", "schedules", "bindings", "settings"}
    assert exported["scenes"][relax["id"]]["edited"] is True
    # an export from before the bookkeeping gets it worked out on import
    old = copy.deepcopy(exported)
    for c in ("scenes", "schedules"):
        for item in old[c].values():
            for k in BK:
                item.pop(k, None)
    await client.send_json({"id": 2, "type": f"{DOMAIN}/import", "data": old})
    assert (await client.receive_json())["success"]
    got = data.store.get("scenes", relax["id"])
    assert got["brightness"] == 5 and got["default"] == "Relax" and got["edited"] is True
    evening = next(s for s in data.store.items("scenes").values() if s["name"] == "Evening")
    assert evening["edited"] is False and evening["default_version"] == defaults.DEFAULTS_VERSION
    assert hass_storage["light_manager.runtime"]["data"]["pre_import_kind"] == "import"
    assert "pre_import" not in hass_storage["light_manager"]["data"]["meta"]
    # undo brings back the config as it was, bookkeeping included
    await client.send_json({"id": 3, "type": f"{DOMAIN}/import", "undo": True})
    assert (await client.receive_json())["success"]
    assert data.store.get("scenes", relax["id"])["edited"] is True and "pre_import" not in data.store.cache
    # the exported file imports back to the same config
    await client.send_json({"id": 4, "type": f"{DOMAIN}/import", "data": exported})
    assert (await client.receive_json())["success"]
    await client.send_json({"id": 5, "type": f"{DOMAIN}/export"})
    assert (await client.receive_json())["result"] == exported


def test_upgrade_touches_only_unedited_defaults():
    data = {"scenes": {}, "rooms": {}, "schedules": {}, "bindings": {}}
    for sid, name, version, edited in (("a", "Relax", 7, False), ("b", "Night", 7, True), ("c", "Evening", defaults.DEFAULTS_VERSION, False)):
        data["scenes"][sid] = {"id": sid, "name": f"My {name}", "brightness": 1, "favourite": True, "photo": 1,
                               "default": name, "default_version": version, "edited": edited}
    data["scenes"]["u"] = {"id": "u", "name": "Mine", "brightness": 1}
    out = migrations.upgrade_defaults(data)
    s = data["scenes"]
    assert out["scenes"] == ["Relax"]
    assert s["a"]["brightness"] == 52 and s["a"]["name"] == "My Relax" and s["a"]["favourite"] and s["a"]["photo"] == 1
    assert s["a"]["default_version"] == defaults.DEFAULTS_VERSION and s["a"]["edited"] is False
    assert s["b"]["brightness"] == 1 and s["c"]["brightness"] == 1 and s["u"] == {"id": "u", "name": "Mine", "brightness": 1}


def test_migrate_item_is_idempotent():
    scene = {"name": "x", "light_overrides": {}, "accent": {"type": "dynamic", "effect": "breathe", "interval": 10}}
    room = {"favorites": ["a"], "modifier": 120}
    plan = {"auto_apply": True, "periods": []}
    for _ in range(2):
        migrations.migrate_item("scenes", scene)
        migrations.migrate_item("rooms", room)
        migrations.migrate_item("schedules", plan)
    assert scene == {"name": "x", "accent": {"type": "dynamic", "effect": "together", "interval": 20, "step_transition": 8.0,
                                             "breathe": {"on": True, "to": 45, "period_s": 20}}}
    assert room == {"favorites_add": ["a"], "favorites_order": ["a"], "adjust_day": 10, "adjust_night": 10}
    assert plan == {"periods": []}


def test_legacy_fingerprints_cover_old_defaults():
    """The fingerprints that replace the old default tables match those tables."""
    def known(name, spec, version):
        return migrations._legacy(migrations.LEGACY_SCENES, name, version, migrations.scene_fingerprint(spec))
    assert all(known(n, s, 3) for n, s in V3_SCENES.items())
    assert known("Movie night", V4_MOVIE_NIGHT, 4) and not known("Movie night", V4_MOVIE_NIGHT, 5)
    assert all(known(n, s, 6) for n, s in V6_SCENES.items())
    assert all(known(n, s, 7) for n, s in V7_DIM_SCENES.items())
    assert not any(known(n, s, 8) for n, s in V7_DIM_SCENES.items())
    assert known("Forest", V3_SCENES["Forest"], 8)  # retired: recognised in any store
    for name, spec in V6_PLANS.items():
        fp = migrations.fingerprint([list(t) for t in spec])
        assert migrations._legacy(migrations.LEGACY_PLANS, name, 6, fp)
