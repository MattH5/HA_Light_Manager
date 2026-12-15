"""Room command lifetime, delayed sends and partial reports from a light group."""

import asyncio
from datetime import timedelta
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.util import dt as dt_util

from .test_engine import COLOR, add, ents, setup
from .test_ordering import Gate, rooms


@pytest.mark.parametrize("interrupt", [False, True])
async def test_off_between_relay_calls(hass, interrupt):
    """Only a still-current command may energise the next relay in a room."""
    data = await setup(hass)
    gate = Gate()
    started = []

    async def turn_on(call):
        relay = call.data["entity_id"]
        started.append(relay)
        if relay == "switch.first":
            await gate.wait()
        hass.states.async_set(relay, "on", context=call.context)

    relays = ["switch.first", "switch.second"]
    for relay in relays:
        hass.states.async_set(relay, "off")
    hass.states.async_set("light.a", "off", COLOR)
    hass.services.async_register("switch", "turn_on", turn_on)
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    await add(data, "rooms", {"id": "a", "name": "A", "lights": ["light.a"],
                              "relays": [{"entity_id": r, "settle": 0} for r in relays]})
    apply = hass.async_create_task(data.engine.async_apply_scene("a", None))
    try:
        await gate.entered()
        if interrupt:
            await data.engine.async_room_off("a")
    finally:
        gate.release.set()
    applied = await apply
    await hass.async_block_till_done()
    assert started == (relays[:1] if interrupt else relays)
    assert applied is not interrupt
    assert len(calls) == (0 if interrupt else 1)


async def test_recreated_room_does_not_inherit_pending_action(hass):
    """A replacement room can have the same ID and generation as the previous instance."""
    data, calls, scene = await rooms(hass)
    gate = Gate()
    with patch.object(data.engine, "_ensure_relays", gate.wait):
        group = hass.async_create_task(data.engine.async_run_action(["a", "b"], {"type": "on"}))
        try:
            await gate.entered()
            previous = data.store.data["rooms"].pop("b")
            await data.engine.async_reload()
            await add(data, "rooms", previous)
        finally:
            gate.release.set()
        await group
    await hass.async_block_till_done()
    assert [ents(call) for call in calls] == [["light.a"]]
    assert data.engine.runtime["b"].last_scene_id is None
    assert await data.engine.async_apply_scene("b", scene)
    await hass.async_block_till_done()
    assert ents(calls[-1]) == ["light.b"]


@pytest.mark.parametrize("member_trim", [False, True])
async def test_one_member_off_does_not_end_room_or_trigger_a_resend(hass, member_trim):
    """Exercise both a Hue-style group and separate parameter batches without a real bridge."""
    data = await setup(hass)
    bulbs = ["light.first", "light.second"]
    for bulb in bulbs:
        hass.states.async_set(bulb, "off", COLOR)
    hass.states.async_set("light.pair", "off", {"entity_id": bulbs, "is_hue_group": True})
    calls = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    scene = await add(data, "scenes", {"name": "Low", "brightness": 10, "type": "static"})
    room = {"name": "Pair", "lights": bulbs, "default_scene": scene["id"]}
    if member_trim:
        room["light_trims"] = {bulbs[1]: 50}
    rid = (await add(data, "rooms", room))["id"]
    engine = data.engine
    await engine.async_run_action([rid], {"type": "toggle"})
    await hass.async_block_till_done()
    expected = bulbs if member_trim else ["light.pair"]
    assert sorted(e for call in calls for e in ents(call)) == expected
    for bulb in bulbs:
        hass.states.async_set(bulb, "on", COLOR, context=calls[0].context)
        await hass.async_block_till_done()
    hass.states.async_set(bulbs[0], "off", COLOR)
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=22))
    await hass.async_block_till_done()
    assert engine.room_is_on(rid)
    assert engine.runtime[rid].last_scene_id == scene["id"]
    assert len(calls) == len(expected) and not off
    await engine.async_run_action([rid], {"type": "toggle"})
    await hass.async_block_till_done()
    assert [ents(call) for call in off] == [["light.pair"]]


@pytest.mark.parametrize("interruption", ["off", "static"])
async def test_undo_restarts_only_clocks_it_still_owns(hass, interruption):
    """A newer action in one room must not prevent restoring the other room."""
    data, _, static = await rooms(hass, on=True)
    engine = data.engine
    moving = await add(data, "scenes", {"name": "Slow", "type": "dynamic", "interval": 60,
                                        "palette": [[255, 0, 0], [0, 0, 255]]})
    for rid in ("a", "b"):
        await engine.async_apply_scene(rid, moving["id"])
        assert engine.runtime[rid].dyn_cancel
    async_mock_service(hass, "scene", "create")
    gate = Gate()
    hass.services.async_register("scene", "turn_on", gate.wait)
    revision = await engine.async_snapshot(["a", "b"])
    restore = hass.async_create_task(engine.async_undo(revision))
    try:
        await gate.entered()
        if interruption == "off":
            await engine.async_room_off("a")
        else:
            # Unlike Off, the new scene leaves the room on, so only the
            # generation check can prevent restarting the stale clock.
            assert await engine.async_apply_scene("a", static)
            assert engine.room_is_on("a")
    finally:
        gate.release.set()
    assert await restore
    if interruption == "static":
        assert engine.runtime["a"].last_scene_id == static
    assert engine.runtime["a"].dyn_cancel is None
    assert engine.runtime["b"].dyn_cancel is not None


async def test_relay_retry_cannot_outlive_preview_owner(hass):
    data, calls, _ = await rooms(hass)
    engine = data.engine
    async_mock_service(hass, "scene", "create")
    restored = async_mock_service(hass, "scene", "turn_on")
    owner = object()
    with patch.object(engine, "_ensure_relays", return_value=True):
        assert await engine.async_preview("a", {"brightness": 42}, owner)
    await engine.async_preview_end(True, object())
    assert engine.preview_owned_by(owner)
    await engine.async_preview_end(True, owner)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=6))
    await hass.async_block_till_done()
    assert not engine.preview_owned_by(owner)
    assert len(restored) == 1
    assert [c.data["brightness_pct"] for c in calls] == [42]
