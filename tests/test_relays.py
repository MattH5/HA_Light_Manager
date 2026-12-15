"""Multi-gang wall switches: each gang is paired with its own detach switch; saved relays with another gang's are fixed."""

from datetime import timedelta

from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed, async_mock_service

from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er

from custom_components.light_manager.relays import device_gangs, gang_label

from .test_engine import add, setup


async def test_keep_on_restores_only_relays_still_off(hass):
    data = await setup(hass)
    calls = async_mock_service(hass, "switch", "turn_on")
    relays = ["switch.supply", "switch.recovered"]
    for eid in relays:
        hass.states.async_set(eid, "on")
    await add(data, "rooms", {"name": "R", "lights": [],
                              "relays": [{"entity_id": e, "mode": "keep_on"} for e in relays]})
    for eid in relays:
        hass.states.async_set(eid, "off")
    await hass.async_block_till_done()
    hass.states.async_set(relays[1], "on", context=data.engine._ctx())
    await hass.async_block_till_done()
    now = dt_util.utcnow()
    async_fire_time_changed(hass, now + timedelta(seconds=2))
    await hass.async_block_till_done()
    assert not calls
    async_fire_time_changed(hass, now + timedelta(seconds=4))
    await hass.async_block_till_done()
    assert [c.data["entity_id"] for c in calls] == [relays[0]]


def _device(hass, name, gangs, detaches, platform="mqtt", area_id=None, gang_ids=None):
    entry = MockConfigEntry(domain=platform)
    entry.add_to_hass(hass)
    dev = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, identifiers={(platform, name)}, name=name)
    if area_id:
        dr.async_get(hass).async_update_device(dev.id, area_id=area_id)
    reg = er.async_get(hass)
    slug = name.lower().replace(" ", "_")
    out = {"gangs": [], "detach": []}
    for i, suffix in enumerate(gang_ids or (["switch"] + [f"switch_{n}" for n in range(2, gangs + 1)])[:gangs]):
        e = reg.async_get_or_create("switch", platform, f"{slug}-{suffix}", device_id=dev.id, config_entry=entry,
                                    suggested_object_id=f"{slug}_{suffix}", original_name="Switch")
        out["gangs"].append(e.entity_id)
    for label in detaches:
        e = reg.async_get_or_create("switch", platform, f"{slug}-{label}", device_id=dev.id, config_entry=entry,
                                    suggested_object_id=f"{slug}_{label.lower().replace(' ', '_')}", original_name=label,
                                    entity_category=EntityCategory.CONFIG)
        out["detach"].append(e.entity_id)
    return dev, out


async def test_three_gangs_paired_by_number(hass: HomeAssistant):
    await setup(hass)
    dev, ids = _device(hass, "Hall wall", 3, ["Detach relay 1", "Detach relay 2", "Detach relay 3"])
    info = device_gangs(hass, dev.id)
    assert [info["pairs"][g] for g in ids["gangs"]] == ids["detach"]
    assert [gang_label(hass, g) for g in ids["gangs"]] == ["Hall wall · Gang 1", "Hall wall · Gang 2", "Hall wall · Gang 3"]
    er.async_get(hass).async_update_entity(ids["gangs"][1], name="Hall pendant")  # renamed by the user
    assert gang_label(hass, ids["gangs"][1]) == "Hall pendant"


async def test_two_gangs_and_single_gang(hass: HomeAssistant):
    await setup(hass)
    dev2, ids2 = _device(hass, "Two way", 2, ["Detach relay 2", "Detach relay 1"])
    assert device_gangs(hass, dev2.id)["pairs"] == {ids2["gangs"][0]: ids2["detach"][1], ids2["gangs"][1]: ids2["detach"][0]}
    dev1, ids1 = _device(hass, "Single", 1, ["Detach relay"])
    assert device_gangs(hass, dev1.id)["pairs"] == {ids1["gangs"][0]: ids1["detach"][0]}
    assert gang_label(hass, ids1["gangs"][0]) is None  # single gang keeps the usual label


async def test_unknown_numbering_leaves_detach_unset(hass: HomeAssistant):
    await setup(hass)
    dev, ids = _device(hass, "Odd", 2, ["Detach relay 1", "Detach relay 2"], gang_ids=["left", "right"])
    assert set(device_gangs(hass, dev.id)["pairs"].values()) == {None}
    dev3, ids3 = _device(hass, "One detach", 3, ["Detach relay"])  # one detach switch for three gangs: not sure
    assert set(device_gangs(hass, dev3.id)["pairs"].values()) == {None}


async def test_candidates_and_saved_relay_fix(hass: HomeAssistant):
    data = await setup(hass)
    area = ar.async_get(hass).async_create("Hall")
    dev, ids = _device(hass, "Hall wall", 3, ["Detach relay 1", "Detach relay 2", "Detach relay 3"], area_id=area.id)
    cands = {c["entity_id"]: c for c in data.engine.relay_candidates(area.id)}
    assert set(cands) == set(ids["gangs"])
    assert cands[ids["gangs"][2]]["detach_entity"] == ids["detach"][2] and cands[ids["gangs"][2]]["gangs"] == 3
    assert cands[ids["gangs"][2]]["label"] == "Hall wall · Gang 3"
    # saved before the fix: gangs 2 and 3 got gang 1's detach switch; gang 1 is right and stays
    room = await add(data, "rooms", {"name": "R", "lights": [], "relays": [
        {"entity_id": g, "mode": "ensure_on", "detach_entity": ids["detach"][0], "keep_detached": True} for g in ids["gangs"]]})
    fixed = data.engine._fix_relay_gangs()
    relays = data.store.get("rooms", room["id"])["relays"]
    assert [r["detach_entity"] for r in relays] == ids["detach"] and len(fixed) == 2
    assert data.store.cache["relay_gang_fixes"] == fixed
    assert data.engine._fix_relay_gangs() == []  # idempotent
    assert data.engine.status()["rooms"][room["id"]]["relay_labels"][ids["gangs"][1]] == "Hall wall · Gang 2"
