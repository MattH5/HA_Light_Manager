"""Synthetic native group targeting and Hue zone containment."""

from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import async_mock_service

from .test_engine import COLOR, _area_with_lights, add, by_light, ents, setup

BULBS = ["light.a", "light.b", "light.c", "light.d"]
GROUP = "light.quartet"
HUE = {"is_hue_group": True, "friendly_name": "Quartet", "lights": {"A", "B", "C", "D"}}
PARAMS = {"brightness_pct": 85, "color_temp_kelvin": 3200}


@pytest.mark.parametrize("collection", [list, set, frozenset])
async def test_native_on_and_off(hass, collection):
    engine = (await setup(hass)).engine
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    attrs = {**HUE, "entity_id": collection(BULBS)}
    hass.states.async_set(GROUP, "off", attrs)
    await engine.sender.send_on([(e, PARAMS) for e in BULBS], 1, engine.sender.ctx())
    await hass.async_block_till_done()
    assert [dict(c.data) for c in on] == [{"entity_id": [GROUP], **PARAMS, "transition": 1}]
    hass.states.async_set(GROUP, "on", attrs)
    await engine.sender.send_off(BULBS, 1, engine.sender.ctx())
    await hass.async_block_till_done()
    assert [dict(c.data) for c in off] == [{"entity_id": [GROUP], "transition": 1}]


async def test_partial_and_mixed_batches(hass):
    sender = (await setup(hass)).engine.sender
    hass.states.async_set(GROUP, "on", {**HUE, "entity_id": set(BULBS)})
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    await sender.send_off(BULBS[:-1], 1, sender.ctx())
    await sender.send_on([(e, PARAMS) for e in BULBS[:-1]], 1, sender.ctx())
    await hass.async_block_till_done()
    assert [ents(c) for c in off] == [BULBS[:-1]]
    assert [ents(c) for c in on] == [BULBS[:-1]]
    on.clear()
    settings = [(e, {**PARAMS, "color_temp_kelvin": 4000} if e == BULBS[0] else PARAMS) for e in BULBS]
    await sender.send_on(settings, 1, sender.ctx())
    await hass.async_block_till_done()
    assert len(on) == 2
    assert {e: d["color_temp_kelvin"] for e, d in by_light(on).items()} == {
        e: params["color_temp_kelvin"] for e, params in settings
    }


async def test_group_cannot_span_network_batches(hass):
    sender = (await setup(hass)).engine.sender
    hass.states.async_set(GROUP, "on", {**HUE, "entity_id": set(BULBS)})
    sender.health.light_net[BULBS[0]] = "second_bridge"
    off = async_mock_service(hass, "light", "turn_off")
    await sender.send_off(BULBS, 1, sender.ctx())
    await hass.async_block_till_done()
    assert len(off) == 2
    assert sorted(e for call in off for e in ents(call)) == BULBS


async def test_trim_splits_scene(hass):
    data = await setup(hass)
    for e in BULBS:
        hass.states.async_set(e, "off", COLOR)
    hass.states.async_set(GROUP, "off", {**HUE, "entity_id": set(BULBS)})
    on = async_mock_service(hass, "light", "turn_on")
    scene = await add(data, "scenes", {"name": "Warm", "brightness": 80, "color_mode": "color_temp",
                                      "color_temp_kelvin": 3200})
    room = await add(data, "rooms", {"name": "Lab", "lights": BULBS, "light_trims": {BULBS[0]: 50}})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    assert len(on) == 2
    assert {e: d["brightness_pct"] for e, d in by_light(on).items()} == dict(zip(BULBS, [40, 80, 80, 80]))


async def test_reject_untrustworthy_groups(hass):
    sender = (await setup(hass)).engine.sender
    for ids in (None, [], BULBS[:1], BULBS[0], dict.fromkeys(BULBS), [*BULBS, BULBS[0]],
                [*BULBS, GROUP], [*BULBS, "Kitchen"], [*BULBS, "light.bad id"],
                [*BULBS, "switch.other"], [*BULBS, None], [*BULBS, []], [*BULBS, "light.other\n"]):
        hass.states.async_set(GROUP, "on", {**HUE, "entity_id": ids})
        assert sender.group_candidates() == []
    hass.states.async_set(GROUP, "off", {**HUE, "lights": set(BULBS)})
    assert sender.group_candidates() == []
    for state in ("unknown", "unavailable"):
        hass.states.async_set(GROUP, state, {**HUE, "entity_id": set(BULBS)})
        assert sender.group_candidates() == []


async def test_area_and_unregistered_extras(hass):
    area = await _area_with_lights(hass, "Lab", "a", "pair", "names")
    hass.states.async_set("light.pair", "off", {"entity_id": set(BULBS)})
    hass.states.async_set("light.names", "off", {"lights": frozenset({"A", "B"})})
    hass.states.async_set(GROUP, "off", {"entity_id": frozenset(BULBS)})
    data = await setup(hass)
    assert data.engine.area_lights(area.id) == ["light.a"]
    room = await add(data, "rooms", {"name": "Extra", "lights": ["light.a", GROUP, "light.names"]})
    assert data.engine.room_lights(room["id"]) == ["light.a"]


async def test_zone_must_still_fit_at_recall(hass):
    data = await setup(hass)
    engine = data.engine
    ref = "entity:scene.warm"
    hass.states.async_set("scene.warm", "scening", {"group_name": "Quartet", "group_type": "zone"})
    room = await add(data, "rooms", {"name": "Lab", "lights": BULBS, "favorites_add": [ref]})
    rid = room["id"]
    calls = async_mock_service(hass, "scene", "turn_on")
    for state, ids in (("unavailable", set(BULBS)), ("on", [*BULBS, []]), ("on", {*BULBS, "light.other"})):
        hass.states.async_set(GROUP, state, {**HUE, "entity_id": ids})
        assert not engine.external_scenes(rid)
        assert not await engine.async_apply_external(rid, ref)

    hass.states.async_set(GROUP, "on", {**HUE, "entity_id": set(BULBS)})
    hass.states.async_set("light.duplicate", "on", {**HUE, "entity_id": set(BULBS)})
    assert not engine.external_scenes(rid)
    assert not await engine.async_apply_external(rid, ref)
    hass.states.async_remove("light.duplicate")

    async def expand_zone(room_id):
        hass.states.async_set(GROUP, "on", {**HUE, "entity_id": {*BULBS, "light.other"}})
        return True

    assert [s["ref"] for s in engine.external_scenes(rid)] == [ref]
    with patch.object(engine, "_ensure_relays", expand_zone):
        assert not await engine.async_apply_external(rid, ref)
    await hass.async_block_till_done()
    assert not calls
    hass.states.async_set(GROUP, "on", {**HUE, "entity_id": frozenset(BULBS)})
    assert await engine.async_apply_external(rid, ref)
    await hass.async_block_till_done()
    assert len(calls) == 1
