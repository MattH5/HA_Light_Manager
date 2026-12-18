import copy
from datetime import timedelta
from unittest.mock import patch

from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_mock_service,
)

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.light_manager.const import DOMAIN

COLOR = {"supported_color_modes": ["color_temp", "xy"]}


def ents(call):
    e = call.data["entity_id"]
    return e if isinstance(e, list) else [e]


def by_light(calls):
    return {e: c.data for c in calls for e in ents(c)}
DIM = {"supported_color_modes": ["brightness"]}


async def setup(hass: HomeAssistant):
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return hass.data[DOMAIN]


async def add(data, coll, item):
    item = await data.store.async_upsert(coll, item)
    await data.engine.async_reload()
    return item


async def test_config_flow_and_health_before_and_after_setup(hass: HomeAssistant):
    from homeassistant.config_entries import SOURCE_USER
    from homeassistant.data_entry_flow import FlowResultType

    from custom_components.light_manager.system_health import system_health_info

    assert await system_health_info(hass) == {"networks": "not loaded"}
    form = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert form["type"] == FlowResultType.FORM and form["step_id"] == "user"
    result = await hass.config_entries.flow.async_configure(form["flow_id"], {})
    assert result["type"] == FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1
    assert await system_health_info(hass) == {"networks": "no lights yet"}


async def test_setup_defaults_and_ws(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    assert len(data.store.items("scenes")) == 27
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/config"})
    msg = await client.receive_json()
    assert msg["success"]
    assert set(msg["result"]) >= {"scenes", "rooms", "schedules", "bindings", "status"}

    await client.send_json(
        {"id": 2, "type": f"{DOMAIN}/save", "collection": "rooms", "item": {"name": "Lounge", "lights": []}}
    )
    msg = await client.receive_json()
    assert msg["success"] and msg["result"]["id"]
    await hass.async_block_till_done()
    assert hass.states.get("select.lounge_scene") is not None


async def test_apply_scene_with_adjustment(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", DIM)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 80, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"], "adjust_day": -20, "adjust_night": -20})

    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    by_entity = by_light(calls)
    assert by_entity["light.a"]["brightness_pct"] == 60  # 80 - 20 points
    assert by_entity["light.a"]["color_temp_kelvin"] == 2700
    assert "color_temp_kelvin" not in by_entity["light.b"]

    # A light's trim multiplies on top of the room.
    room["light_trims"] = {"light.b": 50}
    await add(data, "rooms", room)
    calls.clear()
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert by_light(calls)["light.b"]["brightness_pct"] == 30  # (80 - 20) x 50%


async def test_schedule_active_period_and_toggle_binding(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("input_boolean.sw", "off")
    on_calls = async_mock_service(hass, "light", "turn_on")
    off_calls = async_mock_service(hass, "light", "turn_off")
    day = await add(data, "scenes", {"name": "Day", "brightness": 100})
    night = await add(data, "scenes", {"name": "Night", "brightness": 10})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await add(
        data,
        "schedules",
        {
            "name": "Default",
            "rooms": [room["id"]],
            "periods": [
                {"id": "p1", "trigger": "time", "time": "07:00", "scene_id": day["id"]},
                {"id": "p2", "trigger": "time", "time": "21:00", "scene_id": night["id"]},
            ],
        },
    )
    boundary = dt_util.start_of_local_day() + timedelta(hours=7)
    plan = data.engine.schedule_for_room(room["id"])
    assert data.engine.active_period(plan, boundary - timedelta(seconds=1))["id"] == "p2"
    assert data.engine.active_period(plan, boundary)["id"] == "p1"
    assert data.engine.next_boundary(plan, boundary) == boundary + timedelta(hours=14)
    noon = dt_util.start_of_local_day() + timedelta(hours=12)
    late = dt_util.start_of_local_day() + timedelta(hours=23)
    early = dt_util.start_of_local_day() + timedelta(hours=3)
    assert data.engine.scheduled_scene_id(room["id"], noon) == day["id"]
    assert data.engine.scheduled_scene_id(room["id"], late) == night["id"]
    assert data.engine.scheduled_scene_id(room["id"], early) == night["id"]  # wraps from yesterday

    await add(
        data,
        "bindings",
        {"name": "Switch", "kind": "state", "rooms": [room["id"]], "config": {"entity_id": "input_boolean.sw"}, "action": {"type": "toggle"}},
    )
    with patch.object(data.engine, "scheduled_scene_id", return_value=night["id"]):
        hass.states.async_set("input_boolean.sw", "on")
        await hass.async_block_till_done()
    assert on_calls and on_calls[-1].data["brightness_pct"] == 10

    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("input_boolean.sw", "off")
    await hass.async_block_till_done()
    assert off_calls and ents(off_calls[-1]) == ["light.a"]


async def test_motion_on_then_off_after_delay(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("binary_sensor.m", "off")
    on_calls = async_mock_service(hass, "light", "turn_on")
    off_calls = async_mock_service(hass, "light", "turn_off")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await add(
        data,
        "bindings",
        {"name": "Motion", "kind": "motion", "rooms": [room["id"]], "config": {"entity_id": "binary_sensor.m", "off_delay": 60}},
    )
    hass.states.async_set("binary_sensor.m", "on")
    await hass.async_block_till_done()
    assert len(on_calls) == 1
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("binary_sensor.m", "off")
    await hass.async_block_till_done()
    assert not off_calls
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=61))
    await hass.async_block_till_done()
    assert len(off_calls) == 1


async def test_motion_does_not_turn_off_manual_lights(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)  # already on manually
    hass.states.async_set("binary_sensor.m", "off")
    off_calls = async_mock_service(hass, "light", "turn_off")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await add(
        data,
        "bindings",
        {"name": "Motion", "kind": "motion", "rooms": [room["id"]], "config": {"entity_id": "binary_sensor.m", "off_delay": 10}},
    )
    hass.states.async_set("binary_sensor.m", "on")
    await hass.async_block_till_done()
    hass.states.async_set("binary_sensor.m", "off")
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=20))
    await hass.async_block_till_done()
    assert not off_calls


async def test_cycle_and_override_cleared_when_off(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    async_mock_service(hass, "light", "turn_on")
    a = await add(data, "scenes", {"name": "A", "brightness": 50})
    b = await add(data, "scenes", {"name": "B", "brightness": 70})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_run_action([room["id"]], {"type": "cycle", "scenes": [a["id"], b["id"]]})
    assert data.engine.runtime[room["id"]].override_scene_id == a["id"]
    await data.engine.async_run_action([room["id"]], {"type": "cycle", "scenes": [a["id"], b["id"]]})
    assert data.engine.runtime[room["id"]].override_scene_id == b["id"]
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id is None


async def test_time_period_ignores_stale_offset(hass: HomeAssistant):
    data = await setup(hass)
    sched = {"periods": [{"id": "p", "trigger": "time", "time": "18:50", "offset": -30, "scene_id": "x"}]}
    start = data.engine.period_start(sched["periods"][0], dt_util.now())
    assert (start.hour, start.minute) == (18, 50)


from homeassistant.core import Context
from homeassistant.helpers import area_registry as ar, entity_registry as er


async def _area_with_lights(hass, name, *object_ids):
    area = ar.async_get(hass).async_create(name)
    reg = er.async_get(hass)
    for oid in object_ids:
        ent = reg.async_get_or_create("light", "test", f"uid_{oid}", suggested_object_id=oid)
        reg.async_update_entity(ent.entity_id, area_id=area.id)
        hass.states.async_set(ent.entity_id, "off", COLOR)
    return area


async def test_area_rooms_synced_disabled_with_all_lights(hass: HomeAssistant):
    area = await _area_with_lights(hass, "Study", "study_a", "study_b")
    data = await setup(hass)
    await data.engine.async_sync_areas()
    await data.engine.async_reload()
    room = next(r for r in data.store.items("rooms").values() if r.get("area_id") == area.id)
    assert room["enabled"] is False
    assert data.engine.room_name(room["id"]) == "Study"
    assert data.engine.room_lights(room["id"]) == ["light.study_a", "light.study_b"]
    # Disabled rooms ignore actions.
    calls = async_mock_service(hass, "light", "turn_on")
    await data.engine.async_run_action([room["id"]], {"type": "on"})
    await hass.async_block_till_done()
    assert not calls
    room["enabled"] = True
    room["exclude"] = ["light.study_b"]
    await add(data, "rooms", room)
    assert data.engine.room_lights(room["id"]) == ["light.study_a"]
    await data.engine.async_run_action([room["id"]], {"type": "on"})
    await hass.async_block_till_done()
    assert [ents(c) for c in calls] == [["light.study_a"]]


async def test_relay_turned_on_before_lights(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "unavailable", COLOR)
    hass.states.async_set("switch.relay", "off")
    order = []

    async def relay_on(call):
        order.append("relay")
        hass.states.async_set("switch.relay", "on")
        hass.states.async_set("light.a", "on", COLOR)

    hass.services.async_register("switch", "turn_on", relay_on)

    async def light_on(call):
        order.extend(ents(call))

    hass.services.async_register("light", "turn_on", light_on)
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"],
                                     "relays": [{"entity_id": "switch.relay", "mode": "ensure_on", "settle": 0}]})
    await data.engine.async_run_action([room["id"]], {"type": "toggle"})
    await hass.async_block_till_done()
    assert order == ["relay", "light.a"]


async def test_external_change_left_alone_until_off(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    on_calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    a = await add(data, "scenes", {"name": "A", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    b = await add(data, "scenes", {"name": "B", "brightness": 90, "color_mode": "color_temp", "color_temp_kelvin": 4000})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_apply_scene(room["id"], a["id"])
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 128, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    await hass.async_block_till_done()
    assert "light.a" not in data.engine.external
    # Someone else changes it after the grace window.
    data.engine._expect["light.a"]["until"] = 0
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255, "color_mode": "color_temp", "color_temp_kelvin": 6000}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" in data.engine.external
    # Automatic sources skip it; explicit actions reclaim it.
    on_calls.clear()
    await data.engine.async_apply_scene(room["id"], b["id"], only_on=True, respect_external=True)
    await hass.async_block_till_done()
    assert not on_calls
    await data.engine.async_run_action([room["id"]], {"type": "scene", "scene_id": b["id"]})
    assert "light.a" not in data.engine.external
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    assert "light.a" not in data.engine.external


async def test_dynamic_scene_rotates_colours(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "D", "type": "dynamic", "brightness": 60, "palette": [[255, 0, 0], [0, 0, 255]], "effect": "rotate", "interval": 10, "transition": 2})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    first = {e: d["rgb_color"] for e, d in by_light(calls).items()}
    assert first == {"light.a": [255, 0, 0], "light.b": [0, 0, 255]}
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("light.b", "on", COLOR)
    await hass.async_block_till_done()
    calls.clear()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=11))
    await hass.async_block_till_done()
    assert {e: d["rgb_color"] for e, d in by_light(calls).items()} == {"light.a": [0, 0, 255], "light.b": [255, 0, 0]}
    assert data.engine.status()["rooms"][room["id"]]["dynamic"]


async def test_media_binding_sets_scene_per_state(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("media_player.tv", "idle")
    calls = async_mock_service(hass, "light", "turn_on")
    movie = await add(data, "scenes", {"name": "Movie", "brightness": 10})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await add(data, "bindings", {
        "name": "TV", "kind": "media", "rooms": [room["id"]],
        "config": {"entity_id": "media_player.tv", "only_if_on": True,
                   "states": {"playing": {"type": "scene", "scene_id": movie["id"]}, "idle": {"type": "auto"}}},
        "action": {"type": "none"},
    })
    hass.states.async_set("media_player.tv", "playing")
    await hass.async_block_till_done()
    assert calls and calls[-1].data["brightness_pct"] == 10
    assert data.engine.runtime[room["id"]].override_scene_id == movie["id"]
    hass.states.async_set("media_player.tv", "idle")
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id is None


async def test_colour_scenes_only_for_colour_rooms(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.ct", "off", {"supported_color_modes": ["color_temp"]})
    hass.states.async_set("light.rgb", "off", COLOR)
    white = await add(data, "rooms", {"name": "White", "lights": ["light.ct"]})
    colour = await add(data, "rooms", {"name": "Colour", "lights": ["light.ct", "light.rgb"]})
    assert not any(s.get("kind") == "colour" for s in data.engine.scenes_for_room(white["id"]))
    assert any(s.get("kind") == "colour" for s in data.engine.scenes_for_room(colour["id"]))
    await hass.async_block_till_done()
    assert "Aurora" not in hass.states.get("select.white_scene").attributes["options"]
    assert "Aurora" in hass.states.get("select.colour_scene").attributes["options"]


async def test_zigbee_group_used_when_members_match(hass: HomeAssistant):
    data = await setup(hass)
    for e in ("light.a", "light.b", "light.c"):
        hass.states.async_set(e, "off", COLOR)
    hass.states.async_set("light.grp", "off", {**COLOR, "entity_id": ["light.a", "light.b"]})
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 3000})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b", "light.c"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert len(calls) == 1 and ents(calls[0]) == ["light.grp", "light.c"]
    # Group not used if one member is left alone (external).
    calls.clear()
    data.engine.external.add("light.b")
    await data.engine.async_apply_scene(room["id"], scene["id"], respect_external=True)
    await hass.async_block_till_done()
    assert ents(calls[0]) == ["light.a", "light.c"]


async def test_kelvin_clamped_to_bulb_range(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", {**COLOR, "min_color_temp_kelvin": 2202, "max_color_temp_kelvin": 6500})
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 1800})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert calls[0].data["color_temp_kelvin"] == 2202


async def test_fade_precedence(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "fade_on": 4})
    data.store.meta["settings"] = {"fade_on": 2}
    await data.engine.async_run_action([room["id"]], {"type": "on"})
    await hass.async_block_till_done()
    assert calls[-1].data["transition"] == 4  # room beats global
    await data.engine.async_run_action([room["id"]], {"type": "on", "fade": 7})
    await hass.async_block_till_done()
    assert calls[-1].data["transition"] == 7  # trigger beats room


async def test_runtime_persisted_and_restored(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 50})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_set_override(room["id"], scene["id"])
    data.engine.external.add("light.a")
    data.engine.flush()
    saved = data.store.cache["runtime"]
    assert saved["rooms"][room["id"]]["override"] == scene["id"] and saved["external"] == ["light.a"]
    from custom_components.light_manager.engine import LightManagerEngine
    fresh = LightManagerEngine(hass, data.store)
    fresh._restore_runtime()
    assert fresh.runtime[room["id"]].override_scene_id == scene["id"] and "light.a" in fresh.external


async def test_power_return_reapplies_scene(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 30})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    calls.clear()
    data.engine._expect.clear()
    hass.states.async_set("light.a", "unavailable", COLOR)
    await hass.async_block_till_done()
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255}, context=Context())
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=4))
    await hass.async_block_till_done()
    assert calls and calls[-1].data["brightness_pct"] == 30


async def test_pale_colour_not_flagged(hass: HomeAssistant):
    data = await setup(hass)
    from homeassistant.core import State
    exp = {"until": 0, "bri": None, "kelvin": None, "rgb": [255, 230, 210]}
    st = State("light.a", "on", {"color_mode": "hs", "hs_color": [180, 12]})
    assert data.engine._matches_expected(st, exp)  # hue jumped, saturation close
    st2 = State("light.a", "on", {"color_mode": "hs", "hs_color": [180, 80]})
    assert not data.engine._matches_expected(st2, exp)


async def test_unique_scene_names(hass: HomeAssistant, hass_ws_client):
    await setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/save", "collection": "scenes", "item": {"name": "relax", "brightness": 5}})
    assert (await client.receive_json())["error"]["code"] == "duplicate_name"
    await client.send_json({"id": 2, "type": f"{DOMAIN}/save", "collection": "scenes", "item": {"name": "Auto", "brightness": 5}})
    assert not (await client.receive_json())["success"]


async def test_snapshot_and_undo(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    created = async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 30})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_snapshot([room["id"]])
    await data.engine.async_run_action([room["id"]], {"type": "scene", "scene_id": scene["id"]})
    assert await data.engine.async_undo()
    assert created[0].data["snapshot_entities"] == ["light.a"]
    assert restored[0].data["entity_id"] == "scene.light_manager_undo"
    assert data.engine.runtime[room["id"]].override_scene_id is None


async def test_relay_power_return_restores_scene(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("switch.relay", "on")
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 30})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "relays": [{"entity_id": "switch.relay", "settle": 2}]})
    data.engine.runtime[room["id"]].override_scene_id = scene["id"]
    hass.states.async_set("switch.relay", "off")
    await hass.async_block_till_done()
    hass.states.async_set("switch.relay", "on", context=Context())
    # Bulb reports its power-on default with no context: must not be flagged external.
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 254}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" not in data.engine.external
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3))
    await hass.async_block_till_done()
    assert calls and calls[-1].data["brightness_pct"] == 30


async def _two_scene_room(hass, data):
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("light.b", "on", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    cinema = await add(data, "scenes", {"name": "Cinema", "brightness": 10})
    day = await add(data, "scenes", {"name": "Day", "brightness": 90})
    room = await add(data, "rooms", {"name": "Lounge", "lights": ["light.a", "light.b"]})
    return calls, cinema, day, room


async def test_service_apply_scene_by_name_with_duration_hold(hass: HomeAssistant):
    data = await setup(hass)
    calls, cinema, day, room = await _two_scene_room(hass, data)
    with patch.object(data.engine, "scheduled_scene_id", return_value=day["id"]):
        await hass.services.async_call(DOMAIN, "apply_scene", {"room": "lounge", "scene": "cinema", "hold": "duration", "duration": {"minutes": 5}}, blocking=True)
        assert data.engine.runtime[room["id"]].override_scene_id == cinema["id"]
        assert calls[-1].data["brightness_pct"] == 10
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=6))
        await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id is None
    assert calls[-1].data["brightness_pct"] == 90


async def test_service_unknown_scene_errors(hass: HomeAssistant):
    import pytest
    from homeassistant.exceptions import ServiceValidationError
    data = await setup(hass)
    await _two_scene_room(hass, data)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "apply_scene", {"room": "Lounge", "scene": "nope"}, blocking=True)


async def test_hold_until_released_survives_off_and_next_period(hass: HomeAssistant):
    data = await setup(hass)
    calls, cinema, day, room = await _two_scene_room(hass, data)
    await add(data, "schedules", {"name": "Daytime", "rooms": [room["id"]],
                                  "periods": [{"id": "start", "time": "09:00", "scene_id": day["id"]}]})
    await hass.services.async_call(DOMAIN, "apply_scene", {"room": "Lounge", "scene": "Cinema", "hold": "until_released"}, blocking=True)
    await hass.async_block_till_done()
    calls.clear()
    boundary = dt_util.start_of_local_day() + timedelta(hours=9)
    data.engine._schedule_unsub()  # consume the scheduled callback before replaying it
    await data.engine._on_boundary(boundary, [data.engine.schedule_for_room(room["id"])["id"]])
    await hass.async_block_till_done()
    assert not calls
    assert data.engine.runtime[room["id"]].override_scene_id == cinema["id"]
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", COLOR)
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id == cinema["id"]
    await hass.services.async_call(DOMAIN, "resume", {"room": "Lounge"}, blocking=True)
    assert data.engine.runtime[room["id"]].override_scene_id is None


async def test_next_period_releases_hold_and_only_updates_managed_lights(hass):
    data = await setup(hass)
    calls, cinema, day, room = await _two_scene_room(hass, data)
    rid = room["id"]
    hass.states.async_set("light.c", "off", COLOR)
    await add(data, "rooms", {**room, "lights": ["light.a", "light.b", "light.c"]})
    # Capture the real scheduled callback and replay it at a fixed local boundary.
    data.store.items("schedules").clear()
    boundary = dt_util.start_of_local_day() + timedelta(hours=9)
    with patch("custom_components.light_manager.engine_plans.async_track_point_in_time") as timer:
        await add(data, "schedules", {"name": "Morning", "rooms": [rid], "transition": 14,
                                      "periods": [{"id": "start", "time": "09:00", "scene_id": day["id"]}]})
        await data.engine.async_set_override(rid, cinema["id"], hold="until_next_period")
        assert data.engine.runtime[rid].last_scene_id == cinema["id"]
        data.engine.external.add("light.b")
        await hass.async_block_till_done()
        calls.clear()
        callback = timer.call_args.args[1]
        timer.reset_mock()
        await callback(boundary)
        await hass.async_block_till_done()
        timer.assert_called_once()
    assert data.engine.runtime[rid].override_scene_id is None
    assert len(calls) == 1 and ents(calls[0]) == ["light.a"]
    assert calls[0].data["brightness_pct"] == 90 and calls[0].data["transition"] == 14
    assert "light.b" in data.engine.external


async def test_next_period_is_local_to_each_plan_even_with_a_shared_timer(hass):
    data = await setup(hass)
    calls, cinema, day, lounge = await _two_scene_room(hass, data)
    data.store.items("schedules").clear()
    start = dt_util.start_of_local_day() + timedelta(hours=18)
    with patch("custom_components.light_manager.engine_plans.async_track_point_in_time") as timer:
        rooms = [lounge]
        for name in ("study", "bedroom"):
            entity = f"light.{name}"
            hass.states.async_set(entity, "on", COLOR)
            rooms.append(await add(data, "rooms", {"name": name, "lights": [entity]}))
        for room, at in zip(rooms, ("19:00", "18:00", "18:00"), strict=True):
            await add(data, "schedules", {"name": room["name"], "rooms": [room["id"]],
                                          "periods": [{"id": "next", "time": at, "scene_id": day["id"]}]})
        for room in rooms:
            await data.engine.async_set_override(room["id"], cinema["id"], hold="until_next_period")
        calls.clear()
        with patch("custom_components.light_manager.engine_plans.dt_util.now", return_value=start - timedelta(minutes=1)):
            data.engine._schedule_next_boundary()
        with patch("custom_components.light_manager.engine_plans.dt_util.now", return_value=start):
            await timer.call_args.args[1](start)
        assert set(by_light(calls)) == {"light.study", "light.bedroom"}
        assert data.engine.runtime[lounge["id"]].override_scene_id == cinema["id"]
        assert timer.call_args.args[2] == start + timedelta(hours=1)
        calls.clear()
        await timer.call_args.args[1](start + timedelta(hours=1))
        assert set(by_light(calls)) == {"light.a", "light.b"}
        assert data.engine.runtime[lounge["id"]].override_scene_id is None


async def test_resume_single_light(hass: HomeAssistant):
    data = await setup(hass)
    calls, cinema, day, room = await _two_scene_room(hass, data)
    await data.engine.async_apply_scene(room["id"], cinema["id"])
    data.engine.external.add("light.b")
    calls.clear()
    await hass.services.async_call(DOMAIN, "resume", {"entity_id": "light.b"}, blocking=True)
    assert "light.b" not in data.engine.external
    assert by_light(calls) == {"light.b": calls[-1].data}
    # Resuming a light that isn't overridden does nothing.
    calls.clear()
    await hass.services.async_call(DOMAIN, "resume", {"entity_id": "light.a"}, blocking=True)
    assert not calls


async def test_media_returns_to_plan_after_stopped(hass: HomeAssistant):
    data = await setup(hass)
    calls, cinema, day, room = await _two_scene_room(hass, data)
    hass.states.async_set("media_player.tv", "idle")
    await add(data, "bindings", {
        "name": "TV", "kind": "media", "rooms": [room["id"]],
        "config": {"entity_id": "media_player.tv", "return_after": 2,
                   "states": {"playing": {"type": "scene", "scene_id": cinema["id"]}}},
        "action": {"type": "none"},
    })
    hass.states.async_set("media_player.tv", "playing")
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id == cinema["id"]
    hass.states.async_set("media_player.tv", "paused")
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=1))
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id == cinema["id"]
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=3))
    await hass.async_block_till_done()
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id is None


async def test_diagnostics(hass: HomeAssistant):
    from custom_components.light_manager.diagnostics import async_get_config_entry_diagnostics
    data = await setup(hass)
    _, _, _, room = await _two_scene_room(hass, data)
    hass.states.async_set("switch.relay", "on")
    await add(data, "rooms", {**room, "relays": [{"entity_id": "switch.relay"}]})
    # Only fixed count keys may reach the diagnostics download.
    example = {"url": "sample-link", "picture": "sample-image"}
    data.store.items("rooms")[room["id"]]["example"] = example
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    diag = await async_get_config_entry_diagnostics(hass, entry)
    assert diag == {
        key: len(data.store.items(key)) for key in ("rooms", "scenes", "schedules", "bindings")
    }
    assert diag["rooms"] > 0
    assert example == {"url": "sample-link", "picture": "sample-image"}


async def test_main_accent_parts(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.ceiling", "off", {"supported_color_modes": ["color_temp"]})
    hass.states.async_set("light.strip", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    relax = await add(data, "scenes", {"name": "Relax2", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2700,
                                       "accent": {"brightness": 30, "color_mode": "rgb", "rgb_color": [255, 180, 120]}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.ceiling", "light.strip"], "adjust_day": -10, "adjust_night": -10})
    assert data.engine.light_role(room["id"], "light.strip") == "accent"
    await data.engine.async_apply_scene(room["id"], relax["id"])
    await hass.async_block_till_done()
    got = by_light(calls)
    assert got["light.ceiling"]["brightness_pct"] == 30 and got["light.ceiling"]["color_temp_kelvin"] == 2700
    assert got["light.strip"]["brightness_pct"] == 20 and got["light.strip"]["rgb_color"] == [255, 180, 120]
    # Role override: strip as main gets the main part.
    room["roles"] = {"light.strip": "main"}
    await add(data, "rooms", room)
    calls.clear()
    await data.engine.async_apply_scene(room["id"], relax["id"])
    await hass.async_block_till_done()
    assert by_light(calls)["light.strip"]["color_temp_kelvin"] == 2700


async def test_scene_without_accent_part_unchanged(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.strip", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "Plain", "brightness": 60, "color_mode": "color_temp", "color_temp_kelvin": 3000})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.strip"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert calls[-1].data["brightness_pct"] == 60 and calls[-1].data["color_temp_kelvin"] == 3000


async def test_light_overrides_dropped_on_load(hass: HomeAssistant, hass_storage):
    """s7: per-light adjustments are gone; stored ones are removed when the store loads."""
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": {"a": {"id": "a", "name": "Night Music", "brightness": 10, "color_mode": "color_temp", "color_temp_kelvin": 2700,
                         "light_overrides": {"light.ceiling": 0}}},
        "rooms": {}, "schedules": {}, "bindings": {}, "meta": {}}}
    data = await setup(hass)
    assert "light_overrides" not in data.store.data["scenes"]["a"]


async def test_accent_only_dynamic(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.ceiling", "on", {"supported_color_modes": ["color_temp"]})
    hass.states.async_set("light.strip", "on", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "NM", "brightness": 10, "color_mode": "color_temp", "color_temp_kelvin": 2700,
                                       "accent": {"type": "dynamic", "brightness": 50, "palette": [[255, 0, 0], [0, 0, 255]], "effect": "rotate", "interval": 5}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.ceiling", "light.strip"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    calls.clear()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=6))
    await hass.async_block_till_done()
    assert set(by_light(calls)) == {"light.strip"}


async def test_export_import_and_undo(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/export"})
    exported = (await client.receive_json())["result"]
    assert exported["format"] == "light_manager" and len(exported["scenes"]) == 27
    trimmed = {**exported, "scenes": dict(list(exported["scenes"].items())[:2])}
    await client.send_json({"id": 2, "type": f"{DOMAIN}/import", "data": trimmed})
    assert (await client.receive_json())["result"]["counts"]["scenes"] == 2
    assert len(data.store.items("scenes")) == 2
    await client.send_json({"id": 3, "type": f"{DOMAIN}/import", "undo": True})
    assert (await client.receive_json())["success"]
    assert len(data.store.items("scenes")) == 27
    await client.send_json({"id": 4, "type": f"{DOMAIN}/import", "data": {"nope": 1}})
    assert (await client.receive_json())["error"]["code"] == "invalid_file"


async def test_guide_seen_setting(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/config"})
    assert (await client.receive_json())["result"]["settings"]["guide_seen"] is False
    await client.send_json({"id": 2, "type": f"{DOMAIN}/settings", "guide_seen": True})
    msg = await client.receive_json()
    assert msg["success"] and msg["result"]["guide_seen"] is True and msg["result"]["fade_on"] == 1
    assert data.store.meta["settings"]["guide_seen"] is True
    await client.send_json({"id": 3, "type": f"{DOMAIN}/settings", "guide_seen": "yes"})
    assert not (await client.receive_json())["success"]
    # importing an older export doesn't bring the guide back
    await client.send_json({"id": 4, "type": f"{DOMAIN}/export"})
    exported = (await client.receive_json())["result"]
    await client.send_json({"id": 5, "type": f"{DOMAIN}/import", "data": {**exported, "settings": {"fade_on": 3}}})
    assert (await client.receive_json())["success"]
    assert {k: data.engine.settings[k] for k in ("fade_on", "fade_off", "guide_seen")} == {"fade_on": 3, "fade_off": 1, "guide_seen": True}


async def test_live_preview_and_restore(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    calls = async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_preview(room["id"], {"name": "Draft", "brightness": 42, "color_mode": "color_temp", "color_temp_kelvin": 3300})
    await hass.async_block_till_done()
    assert calls[-1].data["brightness_pct"] == 42
    await data.engine.async_preview(room["id"], {"name": "Draft", "brightness": 60, "color_mode": "color_temp", "color_temp_kelvin": 3300})
    await hass.async_block_till_done()
    assert calls[-1].data["brightness_pct"] == 60
    await data.engine.async_preview_end(restore=True)
    assert restored and data.engine._preview is None


async def test_services_yaml_valid(hass: HomeAssistant, caplog):
    from homeassistant.helpers.service import async_get_all_descriptions
    await setup(hass)
    desc = await async_get_all_descriptions(hass)
    assert {"apply_scene", "resume", "run_action"} <= set(desc[DOMAIN])
    assert desc[DOMAIN]["apply_scene"]["fields"]["scene"]
    assert "Unable to parse services.yaml" not in caplog.text


async def test_saved_extras_cleaned_and_groups_skipped(hass: HomeAssistant):
    area = await _area_with_lights(hass, "Ensuite", "ens_1", "ens_2")
    reg = er.async_get(hass)
    grp = reg.async_get_or_create("light", "hue", "grp_ens", suggested_object_id="ensuite_bathroom")
    hass.states.async_set(grp.entity_id, "off", {**COLOR, "is_hue_group": True, "lights": ["Ensuite 1", "Ensuite 2"]})
    data = await setup(hass)
    room = await add(data, "rooms", {"name": "Ensuite", "area_id": area.id, "lights": ["light.ens_1", "light.ens_2", grp.entity_id]})
    await data.engine.async_sync_areas()
    await data.engine.async_reload()
    assert data.engine.room_lights(room["id"]) == ["light.ens_1", "light.ens_2"]
    assert data.store.get("rooms", room["id"])["lights"] == [grp.entity_id]


async def test_default_plans_seeded(hass: HomeAssistant):
    data = await setup(hass)
    names = {s["name"] for s in data.store.items("schedules").values()}
    assert {"Everyday", "Bedroom", "Living areas", "Kitchen", "Bathroom", "Study", "Kids' room"} == names
    assert all(not s["rooms"] for s in data.store.items("schedules").values())


async def test_scene_entities_and_pictures(hass: HomeAssistant, hass_client_no_auth):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    relax = next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")
    room = await add(data, "rooms", {"name": "Lounge", "lights": ["light.a"], "favorites": [relax["id"]]})
    await hass.async_block_till_done()
    reg = er.async_get(hass)
    ent_id = reg.async_get_entity_id("scene", DOMAIN, f"{DOMAIN}_{room['id']}_{relax['id']}")
    assert ent_id == "scene.lm_lounge_relax" and not reg.async_get(ent_id).disabled_by
    bright = next(s for s in data.store.items("scenes").values() if s["name"] == "Bright")
    other = reg.async_get_entity_id("scene", DOMAIN, f"{DOMAIN}_{room['id']}_{bright['id']}")
    assert reg.async_get(other).disabled_by is None  # f2: every scene entity is enabled, favourite or not
    st = hass.states.get(ent_id)
    assert st.attributes["entity_picture"].startswith("/api/light_manager/scene_image/")
    await hass.services.async_call("scene", "turn_on", {"entity_id": ent_id}, blocking=True)
    await hass.async_block_till_done()
    assert data.engine.runtime[room["id"]].override_scene_id == relax["id"]
    assert calls[-1].data["brightness_pct"] == 48  # colour light = accent part of Relax
    client = await hass_client_no_auth()
    resp = await client.get(st.attributes["entity_picture"])
    assert resp.status == 200 and "svg" in resp.headers["Content-Type"]


async def test_select_shows_manual_after_outside_change(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "Den", "lights": ["light.a"]})
    await hass.async_block_till_done()
    data.engine.external.add("light.a")
    data.engine.flush()
    await hass.async_block_till_done()
    st = hass.states.get("select.den_scene")
    assert st.state == "Manual" and "Manual" in st.attributes["options"]
    await hass.services.async_call("select", "select_option", {"entity_id": "select.den_scene", "option": "Relax"}, blocking=True)
    assert "light.a" not in data.engine.external


async def test_outside_change_cause_named(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    scene = await add(data, "scenes", {"name": "Half", "brightness": 50})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 128})
    await hass.async_block_till_done()
    data.engine._expect["light.a"]["until"] = 0
    ctx = Context()
    hass.states.async_set("automation.toggle_lounge", "on", {"friendly_name": "Toggle lounge"}, context=ctx)
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255}, context=ctx)
    await hass.async_block_till_done()
    assert data.engine.status()["rooms"][room["id"]]["external_causes"]["light.a"] == "automation: Toggle lounge"


async def test_scene_entity_migration_area_room(hass: HomeAssistant):
    area = await _area_with_lights(hass, "Living Room", "lr_1")
    data = await setup(hass)
    await data.engine.async_sync_areas()
    room_id = f"area_{area.id}"
    room = data.store.get("rooms", room_id)
    relax = next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")
    reg = er.async_get(hass)
    old = reg.async_get_or_create("scene", DOMAIN, f"{DOMAIN}_{room_id}_{relax['id']}", suggested_object_id="living_room_relax_2")
    from custom_components.light_manager.scene import _migrate_entity_ids
    _migrate_entity_ids(hass, data)
    assert reg.async_get(old.entity_id) is None
    assert reg.async_get_entity_id("scene", DOMAIN, f"{DOMAIN}_{room_id}_{relax['id']}") == "scene.lm_living_room_relax"
    assert room is not None


async def _plain_setup(hass, data):
    hass.states.async_set("light.a", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "Plan", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    data.engine.runtime[room["id"]].override_scene_id = None
    return calls, scene, room


async def test_plain_turn_on_from_elsewhere_stays_auto(hass: HomeAssistant):
    from homeassistant.const import EVENT_CALL_SERVICE
    data = await setup(hass)
    calls, scene, room = await _plain_setup(hass, data)
    with patch.object(data.engine, "current_scene_id", return_value=scene["id"]):
        ctx = Context()
        hass.bus.async_fire(EVENT_CALL_SERVICE, {"domain": "light", "service": "toggle", "service_data": {"entity_id": "light.a"}}, context=ctx)
        await hass.async_block_till_done()
        hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255}, context=ctx)
        await hass.async_block_till_done()
    assert "light.a" not in data.engine.external
    assert calls and calls[-1].data["brightness_pct"] == 40 and calls[-1].data["transition"] == 0.4


async def test_turn_on_with_brightness_is_outside_change(hass: HomeAssistant):
    from homeassistant.const import EVENT_CALL_SERVICE
    data = await setup(hass)
    calls, scene, room = await _plain_setup(hass, data)
    ctx = Context()
    hass.bus.async_fire(EVENT_CALL_SERVICE, {"domain": "light", "service": "turn_on", "service_data": {"entity_id": "light.a", "brightness_pct": 90}}, context=ctx)
    await hass.async_block_till_done()
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 230}, context=ctx)
    await hass.async_block_till_done()
    assert "light.a" in data.engine.external and not calls


async def test_turn_on_outside_ha_same_look_is_plain(hass: HomeAssistant):
    data = await setup(hass)
    calls, scene, room = await _plain_setup(hass, data)
    look = {**COLOR, "brightness": 100, "color_mode": "color_temp", "color_temp_kelvin": 2700}
    hass.states.async_set("light.a", "on", look)
    await hass.async_block_till_done()
    data.engine.external.discard("light.a")
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    with patch.object(data.engine, "current_scene_id", return_value=scene["id"]):
        calls.clear()
        hass.states.async_set("light.a", "on", look, context=Context())  # e.g. Hue app, same look
        await hass.async_block_till_done()
        assert not calls and "light.a" not in data.engine.external  # b3: waits for the light to settle first
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=4))
        await hass.async_block_till_done()
    assert "light.a" not in data.engine.external and calls and calls[-1].data["transition"] == 0.4
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    data.engine._expect.clear()  # past the grace window after our scene apply
    hass.states.async_set("light.a", "on", {**look, "brightness": 250}, context=Context())  # different look
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=8))
    await hass.async_block_till_done()
    assert "light.a" in data.engine.external


async def test_hue_app_scene_from_off_is_left_alone(hass: HomeAssistant):
    """b3: a Hue app scene recall reports the old look first, then the scene's; the plan must not replace it."""
    from homeassistant.helpers import area_registry as ar, entity_registry as er
    data = await setup(hass)
    calls, scene, room = await _plain_setup(hass, data)
    look = {**COLOR, "brightness": 100, "color_mode": "color_temp", "color_temp_kelvin": 2700}
    hass.states.async_set("light.a", "on", look)
    await hass.async_block_till_done()
    data.engine.external.discard("light.a")
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    reg = er.async_get(hass)
    sel = reg.async_get_or_create("select", "hue", "room-scene-1", suggested_object_id="r_scene_hue")
    area = ar.async_get(hass).async_create("R")
    reg.async_update_entity(sel.entity_id, area_id=area.id)
    await data.store.async_upsert("rooms", {**data.store.data["rooms"][room["id"]], "area_id": area.id})
    with patch.object(data.engine, "current_scene_id", return_value=scene["id"]):
        calls.clear()
        hass.states.async_set(sel.entity_id, "Dim")  # the Hue app recalls "Dim"
        await hass.async_block_till_done()
        hass.states.async_set("light.a", "on", look, context=Context())  # first report: the old look
        await hass.async_block_till_done()
        hass.states.async_set("light.a", "on", {**look, "brightness": 40}, context=Context())  # then the scene's
        await hass.async_block_till_done()
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=4))
        await hass.async_block_till_done()
    assert not calls and "light.a" in data.engine.external


async def test_select_attributes_for_cards(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    room = await add(data, "rooms", {"name": "Den", "lights": ["light.a"]})
    await hass.async_block_till_done()
    attrs = hass.states.get("select.den_scene").attributes
    assert attrs["room_id"] == room["id"] and attrs["lights"] == ["light.a"] and attrs["on"] is True
    relax = next(s for s in attrs["scenes"] if s["name"] == "Relax")
    assert relax["color"].startswith("#") and relax["picture"].startswith("/api/light_manager/scene_image/")
    from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
    assert any("light-manager-cards.js" in u for u in hass.data[DATA_EXTRA_MODULE_URL].urls)


async def test_pre_v4_store_gets_missing_defaults(hass: HomeAssistant, hass_storage):
    """A store from before defaults v4: the defaults it lacks are added; a v3 copy is upgraded, an edited one kept."""
    from .legacy_defaults import V3_SCENES
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": {"b": {"id": "b", "name": "Bright", **V3_SCENES["Bright"]},
                   "r": {"id": "r", "name": "Relax", "brightness": 70, "color_mode": "color_temp", "color_temp_kelvin": 2700},
                   "c": {"id": "c", "name": "Concentrate", "brightness": 100, "color_mode": "color_temp", "color_temp_kelvin": 5000}},
        "rooms": {}, "bindings": {},
        "schedules": {"p": {"id": "p", "name": "Everyday", "rooms": ["x"], "periods": [
            {"id": "1", "trigger": "time", "time": "07:00", "scene_id": "b"}]}},
        "meta": {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": 3}}}
    data = await setup(hass)
    scenes = {s["name"]: s for s in data.store.items("scenes").values()}
    assert scenes["Bright"]["id"] == "b" and scenes["Bright"]["color_temp_kelvin"] == 4500
    assert scenes["Bright"]["accent"]["brightness"] == 95 and scenes["Bright"]["edited"] is False  # v3 -> v9
    assert scenes["Relax"]["brightness"] == 70 and not scenes["Relax"].get("accent") and scenes["Relax"]["edited"] is True
    assert "default" not in scenes["Concentrate"]  # not recognised: left as the user's own scene
    assert {"Focus", "Movie night", "Chill", "Spa", "Dinner", "Sunrise", "Reading", "Halloween"} <= set(scenes)
    assert len(data.store.items("schedules")) == 7
    everyday = next(p for p in data.store.items("schedules").values() if p["name"] == "Everyday")
    assert everyday["rooms"] == ["x"] and len(everyday["periods"]) == 1 and everyday["edited"] is True
    eng = data.engine
    assert not eng.scene_is_color(scenes["Bright"]) and eng.scene_is_color(scenes["Chill"])
    hass.states.async_set("light.w", "off", {"supported_color_modes": ["color_temp"]})
    room = await add(data, "rooms", {"name": "W", "lights": ["light.w"]})
    names = {s["name"] for s in eng.scenes_for_room(room["id"])}
    assert "Bright" in names and "Chill" not in names


async def test_restore_defaults_and_undo(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    relax = next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")
    relax["brightness"] = 5
    mine = await add(data, "scenes", {"name": "Mine", "brightness": 33})
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/restore_defaults"})
    assert (await client.receive_json())["success"]
    relax = next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")
    assert relax["brightness"] == 52 and relax["accent"]["color_temp_kelvin"] == 2400
    assert data.store.get("scenes", mine["id"])["brightness"] == 33   # user's own scene kept
    await client.send_json({"id": 2, "type": f"{DOMAIN}/import", "undo": True})
    assert (await client.receive_json())["success"]
    assert next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")["brightness"] == 5


async def test_brightness_action_is_own_change(hass: HomeAssistant):
    """Panel/card sliders use the brightness action: never counted as an outside change; turns an off room on."""
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    on_calls = async_mock_service(hass, "light", "turn_on")
    a = await add(data, "scenes", {"name": "A", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await data.engine.async_set_override(room["id"], a["id"])
    await hass.async_block_till_done()
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 128, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    await hass.async_block_till_done()
    on_calls.clear()
    await data.engine.async_run_action([room["id"]], {"type": "brightness", "level": 30})
    await hass.async_block_till_done()
    assert on_calls and on_calls[-1].data["brightness_pct"] == 30
    hass.states.async_set("light.a", "on", {**COLOR, "brightness": 77, "color_mode": "color_temp", "color_temp_kelvin": 2700},
                          context=on_calls[-1].context)
    await hass.async_block_till_done()
    assert "light.a" not in data.engine.external
    # Starting without a default scene still sends the selected level once.
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    on_calls.clear()
    await data.engine.async_run_action([room["id"]], {"type": "brightness", "level": 60})
    await hass.async_block_till_done()
    assert [call.data.get("brightness_pct") for call in on_calls] == [60]
    assert data.engine.runtime[room["id"]].adjusted
    assert "light.a" not in data.engine.external


async def test_recent_colours_setting(hass: HomeAssistant, hass_ws_client):
    """The colour picker's Recent row is kept in the settings: up to 8 [r, g, b] values."""
    data = await setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/settings", "recent_colours": [[255, 120, 70], [60, 200, 190]]})
    msg = await client.receive_json()
    assert msg["success"] and msg["result"]["recent_colours"] == [[255, 120, 70], [60, 200, 190]]
    assert data.store.meta["settings"]["recent_colours"][0] == [255, 120, 70]
    await client.send_json({"id": 2, "type": f"{DOMAIN}/settings", "recent_colours": [[300, 0, 0]]})
    assert not (await client.receive_json())["success"]
    await client.send_json({"id": 3, "type": f"{DOMAIN}/settings", "recent_colours": [[1, 2, 3]] * 9})
    assert not (await client.receive_json())["success"]


async def test_step_transition_per_part(hass: HomeAssistant):
    """s6: main and accent dynamic parts fade with their own step_transition, sent as separate calls."""
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("light.b", "on", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "Two speeds", "type": "dynamic", "brightness": 50, "palette": [[255, 0, 0], [0, 0, 255]],
                                       "effect": "rotate", "interval": 10, "step_transition": 2,
                                       "accent": {"type": "dynamic", "brightness": 50, "palette": [[0, 255, 0], [255, 255, 0]],
                                                  "effect": "rotate", "interval": 10}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"], "roles": {"light.a": "main", "light.b": "accent"}})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    calls.clear()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=11))
    await hass.async_block_till_done()
    by = {tuple(ents(c)): c.data.get("transition") for c in calls}
    assert by[("light.a",)] == 2 and by[("light.b",)] == 8  # accent: default 0.8 × interval
    assert data.engine.step_transition({"interval": 10, "step_transition": 30}) == 10  # capped at the interval


async def test_step_transition_migration(hass: HomeAssistant, hass_storage):
    """s6: a dynamic scene's explicit transition becomes its step_transition once."""
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": {"d": {"id": "d", "name": "Party", "type": "dynamic", "brightness": 70, "palette": [[255, 0, 0]], "interval": 20, "transition": 5,
                         "accent": {"type": "dynamic", "palette": [[0, 0, 255]], "interval": 20}}},
        "rooms": {}, "schedules": {}, "bindings": {}, "meta": {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": 3}}}
    data = await setup(hass)
    d = data.store.data["scenes"]["d"]
    assert d["step_transition"] == 5 and d["accent"]["step_transition"] == 5 and d["transition"] == 5


async def test_favourites_model(hass: HomeAssistant, hass_ws_client):
    """f2: all-rooms stars, per-room adds and hides, order, no cap, suggestions, migration and delete clean-up."""
    data = await setup(hass)
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "off", {"supported_color_modes": ["color_temp"]})
    client = await hass_ws_client(hass)
    ids = [(await add(data, "scenes", {"name": f"S{i}", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 3000}))["id"] for i in range(5)]
    r1 = await add(data, "rooms", {"name": "R1", "lights": ["light.a"], "favorites": [ids[0]]})  # old model
    r2 = await add(data, "rooms", {"name": "R2", "lights": ["light.b"]})
    await data.store.async_load()  # migrate room.favorites
    assert data.store.data["rooms"][r1["id"]]["favorites_add"] == [ids[0]] and "favorites" not in data.store.data["rooms"][r1["id"]]
    assert data.engine.room_favourites(r2["id"])[1] is True  # nothing starred: suggestions
    n = 1
    async def ws(**kw):
        nonlocal n
        n += 1
        await client.send_json({"id": n, "type": f"{DOMAIN}/favourite", **kw})
        return await client.receive_json()
    # all rooms, except R2
    assert (await ws(scene_id=ids[1], all=True, rooms=[r1["id"]]))["success"]
    assert data.engine.favourite_scene_ids(r1["id"]) == [ids[0], ids[1]]
    assert data.engine.room_favourites(r2["id"])[1] is True and ids[1] in data.store.data["rooms"][r2["id"]]["favorites_hide"]
    # room stars: un-hide in R2, and four more stars in R1 (no cap of 3)
    await ws(scene_id=ids[1], room_id=r2["id"], on=True)
    assert data.engine.room_favourites(r2["id"]) == ([ids[1]], False)
    for sid in ids[2:]:
        await ws(scene_id=sid, room_id=r1["id"], on=True)
    assert data.engine.favourite_scene_ids(r1["id"]) == ids
    # unstarring an all-rooms favourite in one room hides it there only
    await ws(scene_id=ids[1], room_id=r1["id"], on=False)
    assert ids[1] not in data.engine.favourite_scene_ids(r1["id"]) and ids[1] in data.engine.favourite_scene_ids(r2["id"])
    # order
    await data.store.async_upsert("rooms", {**data.store.data["rooms"][r1["id"]], "favorites_order": [ids[4], ids[0]]})
    assert data.engine.favourite_scene_ids(r1["id"])[:2] == [ids[4], ids[0]]
    # deleting a scene removes it everywhere
    await data.store.async_delete("scenes", ids[4])
    assert all(ids[4] not in data.store.data["rooms"][r1["id"]].get(k, []) for k in ("favorites_add", "favorites_order"))


async def test_external_scenes(hass: HomeAssistant, hass_ws_client):
    """x1: a room offers its Hue/HA scenes; starring imports one; only starred ones can be used."""
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.z", "off", COLOR)
    hass.states.async_set("scene.movie", "scening", {"friendly_name": "Movie", "entity_id": ["light.a", "light.z"]})
    hass.states.async_set("scene.elsewhere", "scening", {"friendly_name": "Elsewhere", "entity_id": ["light.z"]})
    hass.states.async_set("scene.r_amber", "scening", {"name": "Amber bloom", "group_name": "R", "group_type": "room", "is_dynamic": True, "brightness": 60})
    scene_calls = async_mock_service(hass, "scene", "turn_on")
    hue_calls = async_mock_service(hass, "hue", "activate_scene")
    async_mock_service(hass, "light", "turn_on")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    rid = room["id"]
    # discovery: by HA scene lights (with how many are outside) and by Hue group name
    from homeassistant.helpers import area_registry as ar
    area = ar.async_get(hass).async_create("R")
    await data.store.async_upsert("rooms", {**data.store.data["rooms"][rid], "area_id": area.id})
    found = {x["entity_id"]: x for x in data.engine.external_scenes(rid)}
    assert set(found) == {"scene.movie", "scene.r_amber"} and found["scene.movie"]["outside"] == 1
    assert found["scene.r_amber"]["name"] == "Amber bloom" and found["scene.r_amber"]["dynamic"]
    # not starred: refused
    await data.engine.async_run_action([rid], {"type": "external_scene", "entity_id": "scene.movie"})
    assert not scene_calls
    client = await hass_ws_client(hass)
    for i, ref in enumerate(("entity:scene.movie", "entity:scene.r_amber")):
        await client.send_json({"id": i + 1, "type": f"{DOMAIN}/favourite", "scene_id": ref, "room_id": rid, "on": True})
        assert (await client.receive_json())["success"]
    assert "entity:scene.movie" in data.engine.favourite_scene_ids(rid)
    await data.engine.async_run_action([rid], {"type": "external_scene", "entity_id": "scene.movie"})
    await hass.async_block_till_done()
    assert scene_calls[-1].data["entity_id"] == "scene.movie"
    assert data.engine.current_scene_id(rid) == "entity:scene.movie"
    await data.engine.async_run_action([rid], {"type": "external_scene", "entity_id": "scene.r_amber"})
    await hass.async_block_till_done()
    assert hue_calls[-1].data["dynamic"] is True
    # the select entity offers starred ones
    sel = next(s for s in hass.states.async_all("select") if s.attributes.get("room_id") == rid)
    assert "Movie" in sel.attributes["options"] and "Amber bloom" in sel.attributes["options"]
    # an entity rename updates the reference
    from homeassistant.helpers import entity_registry as er
    hass.bus.async_fire(er.EVENT_ENTITY_REGISTRY_UPDATED, {"action": "update", "entity_id": "scene.cinema", "old_entity_id": "scene.movie", "changes": {}})
    await hass.async_block_till_done()
    assert "entity:scene.cinema" in data.store.data["rooms"][rid]["favorites_add"]


async def test_d2_restore_defaults(hass: HomeAssistant, hass_ws_client):
    """d2: Restore defaults removes Forest (unless used), merges the dropped plan into Everyday, renames
    Study & office, resets room favourites to the plan's scenes (+ colour favourites in colour rooms)."""
    data = await setup(hass)
    hass.states.async_set("light.c", "off", COLOR)
    hass.states.async_set("light.w", "off", {"supported_color_modes": ["color_temp"]})
    scenes = data.store.data["scenes"]
    fid = "forest"
    from .legacy_defaults import V3_SCENES
    scenes[fid] = {"id": fid, "name": "Forest", **copy.deepcopy(V3_SCENES["Forest"]), "default": "Forest",
                   "default_version": 3, "edited": False}
    colour_room = await add(data, "rooms", {"name": "C", "lights": ["light.c"], "enabled": True, "favorites_add": [fid]})
    white_room = await add(data, "rooms", {"name": "W", "lights": ["light.w"], "enabled": True})
    hall = await add(data, "schedules", {"name": "Hallway & bathroom", "enabled": True, "rooms": [white_room["id"]], "periods": []})
    study = next(p for p in data.store.data["schedules"].values() if p["name"] == "Study")
    study["name"] = "Study & office"
    study["rooms"] = [colour_room["id"]]
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/restore_defaults"})
    res = (await client.receive_json())["result"]
    assert "Forest" in res["scenes_removed"] and fid not in data.store.data["scenes"]
    assert res["plans_removed"] == ["Hallway & bathroom"] and hall["id"] not in data.store.data["schedules"]
    assert res["plans_renamed"] == ["Study & office → Study"] and res["rooms_moved"] == ["W"]
    everyday = next(p for p in data.store.data["schedules"].values() if p["name"] == "Everyday")
    assert white_room["id"] in everyday["rooms"]
    byid = data.store.data["scenes"]
    names = lambda ids: [byid[i]["name"] for i in ids]  # noqa: E731
    c = data.store.data["rooms"][colour_room["id"]]
    assert names(c["favorites_order"]) == ["Morning", "Focus", "Reading", "Relax", "Night", "Night light", "Listening"]
    w = data.store.data["rooms"][white_room["id"]]
    assert names(w["favorites_add"])[:2] == ["Morning", "Bright"] and "Party" not in names(w["favorites_add"])
    assert not any(s.get("favourite") for s in byid.values())
    # a retired scene that's still used by a plan stays, and says why
    keep = "f2"
    # The first restore published a replacement configuration. Seed the current one.
    byid[keep] = {"id": keep, "name": "Forest", **copy.deepcopy(V3_SCENES["Forest"]), "default": "Forest",
                    "default_version": 3, "edited": False}
    data.store.data["schedules"]["mine"] = {"id": "mine", "name": "Mine", "rooms": [], "periods": [{"id": "x", "trigger": "time", "time": "12:00", "scene_id": keep}]}
    await client.send_json({"id": 2, "type": f"{DOMAIN}/restore_defaults"})
    res = (await client.receive_json())["result"]
    assert keep in data.store.data["scenes"] and res["scenes_kept"] == [{"name": "Forest", "why": "used by the Mine plan"}]


async def test_main_colour_part(hass: HomeAssistant):
    """d2: colour-capable main lights use main_colour; white-only main lights keep the white main; accent as before."""
    data = await setup(hass)
    hass.states.async_set("light.c", "off", COLOR)
    hass.states.async_set("light.w", "off", {"supported_color_modes": ["color_temp"], "min_color_temp_kelvin": 2000, "max_color_temp_kelvin": 6500})
    calls = async_mock_service(hass, "light", "turn_on")
    sc = await add(data, "scenes", {"name": "MN", "brightness": 5, "color_mode": "color_temp", "color_temp_kelvin": 2200,
                                    "main_colour": {"type": "static", "brightness": 15, "color_mode": "rgb", "rgb_color": [255, 80, 25]}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.c", "light.w"], "roles": {"light.c": "main", "light.w": "main"}})
    await data.engine.async_apply_scene(room["id"], sc["id"])
    await hass.async_block_till_done()
    got = by_light(calls)
    assert got["light.c"]["rgb_color"] == [255, 80, 25] and got["light.c"]["brightness_pct"] == 15
    assert got["light.w"]["color_temp_kelvin"] == 2200 and got["light.w"]["brightness_pct"] == 5


async def test_switch_on_settings(hass: HomeAssistant, hass_ws_client):
    """c5: 'leave' for HA switch-ons and for outside switch-ons; off looks kept in the store."""
    from homeassistant.const import EVENT_CALL_SERVICE
    data = await setup(hass)
    calls, scene, room = await _plain_setup(hass, data)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/settings", "switch_on_ha": "leave", "switch_on_outside": "leave"})
    assert (await client.receive_json())["success"]
    with patch.object(data.engine, "current_scene_id", return_value=scene["id"]):
        ctx = Context()
        hass.bus.async_fire(EVENT_CALL_SERVICE, {"domain": "light", "service": "turn_on", "service_data": {"entity_id": "light.a"}}, context=ctx)
        await hass.async_block_till_done()
        hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255}, context=ctx)
        await hass.async_block_till_done()
        assert not calls and "light.a" in data.engine.external
        hass.states.async_set("light.a", "off", COLOR)
        await hass.async_block_till_done()
        assert "light.a" in data.store.cache["last_off"]
        hass.states.async_set("light.a", "on", {**COLOR, "brightness": 255}, context=Context())  # outside HA
        await hass.async_block_till_done()
        assert not calls and "light.a" in data.engine.external and "light.a" not in data.engine._settling
    await client.send_json({"id": 2, "type": f"{DOMAIN}/settings", "switch_on_ha": "maybe"})
    assert not (await client.receive_json())["success"]


async def test_breathe_migration_keeps_look(hass: HomeAssistant, hass_storage):
    """c7: effect breathe -> together + breathe {to 45, period 2 x interval}; colour step 2 x interval; fade kept."""
    hass_storage["light_manager"] = {"version": 1, "key": "light_manager", "data": {
        "scenes": {"c": {"id": "c", "name": "Mine", "type": "static", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2200,
                         "accent": {"type": "dynamic", "brightness": 35, "palette": [[255, 0, 0], [0, 0, 255]], "effect": "breathe", "interval": 10, "step_transition": 9}},
                   "r": {"id": "r", "name": "Rot", "type": "dynamic", "brightness": 50, "palette": [[1, 2, 3]], "effect": "rotate", "interval": 5}},
        "rooms": {}, "schedules": {}, "bindings": {}, "meta": {"seeded_plans": True, "seeded_dynamic": True, "defaults_version": 5, "step_transition": True}}}
    data = await setup(hass)
    acc = data.store.data["scenes"]["c"]["accent"]
    assert acc["effect"] == "together" and acc["interval"] == 20 and acc["step_transition"] == 9
    assert acc["breathe"] == {"on": True, "to": 45, "period_s": 20}
    assert data.store.data["scenes"]["r"]["effect"] == "rotate" and "breathe" not in data.store.data["scenes"]["r"]
    from custom_components.light_manager import defaults
    assert data.store.meta["defaults_version"] == defaults.DEFAULTS_VERSION
    for name in ("Cosy", "Romantic", "Fireplace"):
        from .legacy_defaults import V6_SCENES
        spec = V6_SCENES[name]
        part = next(p for p in (spec, spec.get("accent") or {}, spec.get("main_colour") or {}) if p.get("breathe"))
        assert part["effect"] == "together" and part["breathe"]["period_s"] == part["interval"]
    assert not any(p.get("effect") == "breathe" for s in defaults.SCENES.values() for p in (s, s.get("accent") or {}, s.get("main_colour") or {}))


async def test_breathe_own_clock_and_turns(hass: HomeAssistant):
    """c7: Breathe dims to its depth every half breath on its own clock; together shares a colour; turns staggers."""
    data = await setup(hass)
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "on", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "B", "type": "dynamic", "brightness": 80, "palette": [[255, 0, 0], [0, 0, 255]],
                                       "effect": "together", "interval": 30, "breathe": {"on": True, "to": 50, "period_s": 4}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    first = by_light(calls)
    assert first["light.a"]["rgb_color"] == first["light.b"]["rgb_color"] == [255, 0, 0]  # together
    calls.clear()
    now = dt_util.utcnow()
    async_fire_time_changed(hass, now + timedelta(seconds=2.1))  # half a breath: dim, colour unchanged
    await hass.async_block_till_done()
    got = by_light(calls)
    assert {e: d.get("brightness_pct") for e, d in got.items()} == {"light.a": 40, "light.b": 40}
    assert all("rgb_color" not in d for d in got.values()) and all(c.data.get("transition") == 2 for c in calls)
    calls.clear()
    async_fire_time_changed(hass, now + timedelta(seconds=4.2))  # back up
    await hass.async_block_till_done()
    assert {e: d.get("brightness_pct") for e, d in by_light(calls).items()} == {"light.a": 80, "light.b": 80}
    # take turns: the second light's breath starts half the period / 2 lights later
    sc = data.store.get("scenes", scene["id"])
    sc["timing"] = "turns"
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    calls.clear()
    now = dt_util.utcnow()
    async_fire_time_changed(hass, now + timedelta(seconds=2.1))
    await hass.async_block_till_done()
    assert [ents(c) for c in calls] == [["light.a"]]
    async_fire_time_changed(hass, now + timedelta(seconds=4.2))  # light.b's delayed half (2 s after light.a) plus the next tick
    await hass.async_block_till_done()
    assert ["light.b"] in [ents(c) for c in calls]


async def test_accent_off_follows_main_colour(hass: HomeAssistant):
    """c7: with no accent part, colour accent lights take the main_colour look like colour main lights."""
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "W", "type": "static", "brightness": 60, "color_mode": "color_temp", "color_temp_kelvin": 2700,
                                       "main_colour": {"type": "static", "brightness": 50, "color_mode": "rgb", "rgb_color": [255, 100, 0]}})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"], "roles": {"light.a": "main", "light.b": "accent"}})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    got = by_light(calls)
    assert got["light.a"]["rgb_color"] == got["light.b"]["rgb_color"] == [255, 100, 0]


def _age(exp, seconds):
    """Make an expectation look `seconds` older (as if that much time had passed since the command)."""
    for key in ("fade_end", "settle", "until"):
        if key in exp:
            exp[key] -= seconds


async def test_outside_change_after_fade_and_settle(hass: HomeAssistant):
    """A report that doesn't match what we sent counts as an outside change once the fade and a short settle are
    over, even inside the old 6 s grace; during the settle a late report of ours is tolerated."""
    from homeassistant.const import EVENT_CALL_SERVICE
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "S", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    eng = data.engine
    look = {**COLOR, "brightness": 128, "color_mode": "color_temp", "color_temp_kelvin": 2700}

    async def apply():
        eng.clear_external(room["id"])
        await eng.async_apply_scene(room["id"], scene["id"], transition=2)
        hass.states.async_set("light.a", "on", look)
        await hass.async_block_till_done()
        assert "light.a" not in eng.external

    await apply()
    _age(eng._expect["light.a"], 3)  # fade over, still settling: a late intermediate report is tolerated
    hass.states.async_set("light.a", "on", {**look, "brightness": 60}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" not in eng.external
    _age(eng._expect["light.a"], 2)  # 5 s after a 2 s fade: a matching report is still fine ...
    hass.states.async_set("light.a", "on", {**look, "brightness": 130}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" not in eng.external
    hass.states.async_set("light.a", "on", {**look, "brightness": 255}, context=Context())  # ... a different one isn't
    await hass.async_block_till_done()
    assert "light.a" in eng.external
    # an outside HA call right after the fade counts even within the settle
    await apply()
    _age(eng._expect["light.a"], 2.5)
    ctx = Context()
    hass.bus.async_fire(EVENT_CALL_SERVICE, {"domain": "light", "service": "turn_on",
                                             "service_data": {"entity_id": "light.a", "brightness": 255}}, context=ctx)
    hass.states.async_set("light.a", "on", {**look, "brightness": 255}, context=ctx)
    await hass.async_block_till_done()
    assert "light.a" in eng.external


async def test_favourite_sheet_untick_drops_order(hass: HomeAssistant, hass_ws_client):
    """The scene's favourite sheet (all / rooms): a room ticked off loses the scene from its order too."""
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("light.b", "off", COLOR)
    r1 = await add(data, "rooms", {"name": "One", "lights": ["light.a"], "enabled": True})
    r2 = await add(data, "rooms", {"name": "Two", "lights": ["light.b"], "enabled": True})
    sid = (await add(data, "scenes", {"name": "Fav", "brightness": 50}))["id"]
    client = await hass_ws_client(hass)
    order = lambda rid: data.store.data["rooms"][rid].get("favorites_order") or []  # noqa: E731
    for i, (on, rooms) in enumerate([(True, [r1["id"], r2["id"]]), (True, [r1["id"]]), (False, [r2["id"]]), (False, [])]):
        await client.send_json({"id": i + 1, "type": f"{DOMAIN}/favourite", "scene_id": sid, "all": on, "rooms": rooms})
        assert (await client.receive_json())["success"]
        assert [sid in order(r1["id"]), sid in order(r2["id"])] == [r1["id"] in rooms, r2["id"] in rooms], (on, rooms)
