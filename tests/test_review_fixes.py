"""Coalesced updates, reload/timer races, id and photo safety, config validation."""

import asyncio
import base64
from datetime import timedelta
from unittest.mock import patch

import pytest

from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util

from custom_components.light_manager.const import DOMAIN, SIGNAL_UPDATED
from custom_components.light_manager.images import _photo_path

from .test_engine import COLOR, add, ents, setup

PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 64


async def test_light_reports_coalesced_and_attribute_only_ignored(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    async_mock_service(hass, "light", "turn_on")
    await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await hass.async_block_till_done()
    signals = []
    async_dispatcher_connect(hass, SIGNAL_UPDATED, lambda: signals.append(1))
    for b in range(20, 200, 10):  # a busy light reporting brightness (our own changes)
        hass.states.async_set("light.a", "on", {**COLOR, "brightness": b}, context=data.engine._ctx())
        await hass.async_block_till_done()
    assert data.engine._notify_unsub is None  # attribute-only reports schedule no update
    for _ in range(10):
        data.engine._notify()
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    assert signals == []  # coalesced: nothing yet
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=1))
    await hass.async_block_till_done()
    assert len(signals) == 1


async def test_overlapping_reloads_attach_once(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    hass.states.async_set("input_boolean.sw", "off")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    await add(data, "bindings", {"name": "Sw", "kind": "state", "rooms": [room["id"]],
                                 "config": {"entity_id": "input_boolean.sw"}, "action": {"type": "toggle"}})
    # Pause the first attachment. State-only bindings normally never yield, so
    # gather alone can execute all reloads sequentially even without the lock.
    entered, release, competing = asyncio.Event(), asyncio.Event(), asyncio.Event()
    attach = data.engine._attach_binding
    calls = async_mock_service(hass, "light", "turn_on")
    active = 0
    peak = 0

    async def slow_attach(binding):
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        entered.set()
        try:
            await release.wait()
            await attach(binding)
        finally:
            active -= 1

    async def reload_again():
        competing.set()
        await data.engine.async_reload()

    with patch.object(data.engine, "_attach_binding", slow_attach):
        first = hass.async_create_task(data.engine.async_reload())
        try:
            await asyncio.wait_for(entered.wait(), 5)
            second = hass.async_create_task(reload_again())
            await asyncio.wait_for(competing.wait(), 5)
        finally:
            release.set()
        await asyncio.gather(first, second)
    assert peak == 1
    hass.states.async_set("input_boolean.sw", "on")
    await hass.async_block_till_done()
    assert len(calls) == 1 and ents(calls[0]) == ["light.a"]


async def test_relay_resend_skipped_after_room_off(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "unavailable", COLOR)
    hass.states.async_set("switch.relay", "off")

    async def relay_on(call):
        hass.states.async_set("switch.relay", "on", context=call.context)
        hass.states.async_set("light.a", "on", COLOR, context=call.context)

    hass.services.async_register("switch", "turn_on", relay_on)
    on_calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    scene = await add(data, "scenes", {"name": "S", "brightness": 40})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"],
                                     "relays": [{"entity_id": "switch.relay", "settle": 0}]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await data.engine.async_room_off(room["id"])
    await hass.async_block_till_done()
    assert len(on_calls) == 1
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=6))
    await hass.async_block_till_done()
    assert len(on_calls) == 1  # the re-send didn't turn the room back on


async def test_power_return_skipped_after_room_off(hass: HomeAssistant):
    data = await setup(hass)
    hass.states.async_set("light.a", "on", COLOR)
    hass.states.async_set("switch.relay", "on")
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"], "relays": [{"entity_id": "switch.relay", "settle": 2}]})
    hass.states.async_set("switch.relay", "off")
    await hass.async_block_till_done()
    hass.states.async_set("switch.relay", "on", context=Context())
    await hass.async_block_till_done()
    await data.engine.async_room_off(room["id"])
    hass.states.async_set("light.a", "off", COLOR)
    await hass.async_block_till_done()
    for s in (3, 8):
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=s))
        await hass.async_block_till_done()
    assert not calls


async def test_take_turns_old_sends_dropped_on_scene_change(hass: HomeAssistant):
    data = await setup(hass)
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "on", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    turns = await add(data, "scenes", {"name": "T", "type": "dynamic", "brightness": 80, "palette": [[255, 0, 0], [0, 0, 255]],
                                       "effect": "rotate", "interval": 4, "step_transition": 0, "timing": "turns"})
    plain = await add(data, "scenes", {"name": "P", "brightness": 50})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"]})
    await data.engine.async_apply_scene(room["id"], turns["id"])
    now = dt_util.utcnow()
    async_fire_time_changed(hass, now + timedelta(seconds=4.1))  # light.a now, light.b 2 s later
    await hass.async_block_till_done()
    rt = data.engine.runtime[room["id"]]
    assert len(rt.dyn_pending) == 1
    await data.engine.async_apply_scene(room["id"], plain["id"])
    await hass.async_block_till_done()
    calls.clear()
    async_fire_time_changed(hass, now + timedelta(seconds=6.5))
    await hass.async_block_till_done()
    assert not any("rgb_color" in c.data for c in calls)
    assert not rt.dyn_pending


async def test_unload_after_start_is_clean(hass: HomeAssistant, caplog):
    await setup(hass)
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert "Unable to remove unknown job listener" not in caplog.text


async def test_bad_ids_rejected(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/save", "collection": "scenes",
                            "item": {"id": "../../configuration", "name": "Evil", "brightness": 5}})
    assert (await client.receive_json())["error"]["code"] == "invalid_format"
    await client.send_json({"id": 2, "type": f"{DOMAIN}/export"})
    exported = (await client.receive_json())["result"]
    good = next(iter(exported["scenes"]))
    bad = {"../x": {"name": "Bad"}, "ok_id": {"name": "Too bright", "brightness": 500}}
    await client.send_json({"id": 3, "type": f"{DOMAIN}/import", "allow_partial": True,
                            "data": {**exported, "scenes": {good: exported["scenes"][good], **bad},
                                     "settings": {"fade_on": "x", "fade_off": 2, "evil": 1}}})
    res = (await client.receive_json())["result"]
    assert res["counts"]["scenes"] == 1 and res["skipped"] == 2
    assert [item["name"] for item in res["skipped_items"]] == ["Bad", "Too bright"]
    assert res["ignored_settings"] == ["evil", "fade_on"]
    assert data.store.meta["settings"] == {"fade_off": 2.0}
    with pytest.raises(ValueError):
        _photo_path(hass, "../x", "png")


async def test_config_validation(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    client = await hass_ws_client(hass)
    for i, (coll, item) in enumerate([
        ("schedules", {"name": "P", "periods": [{"trigger": "time", "time": "25:99"}]}),
        ("scenes", {"name": "Fast", "type": "dynamic", "interval": 0.1}),
        ("scenes", {"name": "Neg", "transition": -1}),
        ("scenes", {"name": "Acc", "accent": {"brightness": 101}}),
    ]):
        await client.send_json({"id": i + 1, "type": f"{DOMAIN}/save", "collection": coll, "item": item})
        res = await client.receive_json()
        assert not res["success"] and res["error"]["code"] == "invalid_format", (item, res)
    await client.send_json({"id": 8, "type": f"{DOMAIN}/save", "collection": "scenes",
                            "item": {"name": "Floor", "type": "dynamic", "interval": 0.25, "palette": [[255, 0, 0]]}})
    assert (await client.receive_json())["success"]  # the floor itself is allowed
    await client.send_json({"id": 9, "type": f"{DOMAIN}/run", "rooms": [], "action": {"type": "brightness", "level": 0}})
    assert not (await client.receive_json())["success"]
    # a bad plan already in the store must not break the others or the status
    room = await add(data, "rooms", {"name": "R", "lights": []})
    scene = next(iter(data.store.items("scenes")))
    data.store.data["schedules"]["bad"] = {"id": "bad", "name": "Bad", "rooms": [room["id"]],
                                           "periods": [{"id": "x", "trigger": "time", "time": "nope", "scene_id": scene}]}
    await data.engine.async_reload()
    assert data.engine.status()["schedules"]["bad"]["active_period_id"] is None


async def test_photo_needs_token(hass: HomeAssistant, hass_ws_client, hass_client_no_auth):
    data = await setup(hass)
    hass.states.async_set("light.a", "off", COLOR)
    await add(data, "rooms", {"name": "Lounge", "lights": ["light.a"]})
    relax = next(s for s in data.store.items("scenes").values() if s["name"] == "Relax")
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/scene_image", "scene_id": relax["id"],
                            "content_type": "image/png", "data": base64.b64encode(b"GIF89a" + b"\0" * 20).decode()})
    assert (await client.receive_json())["error"]["code"] == "invalid_image"  # not really a PNG
    await client.send_json({"id": 2, "type": f"{DOMAIN}/scene_image", "scene_id": relax["id"],
                            "content_type": "image/png", "data": "not base64!"})
    assert (await client.receive_json())["error"]["code"] == "invalid_image"
    await client.send_json({"id": 3, "type": f"{DOMAIN}/scene_image", "scene_id": relax["id"],
                            "content_type": "image/png", "data": base64.b64encode(PNG).decode()})
    assert (await client.receive_json())["success"]
    await hass.async_block_till_done()
    url = hass.states.get("scene.lm_lounge_relax").attributes["entity_picture"]
    assert "token=" in url
    web = await hass_client_no_auth()
    resp = await web.get(url)
    assert resp.status == 200 and await resp.read() == PNG and resp.headers["X-Content-Type-Options"] == "nosniff"
    assert (await web.get(url.split("&token=")[0])).status == 403
    assert (await web.get(url.split("&token=")[0] + "&token=wrong")).status == 403
    await client.send_json({"id": 4, "type": f"{DOMAIN}/config"})
    assert (await client.receive_json())["result"]["pictures"][relax["id"]] == url
    # swatches stay public
    bright = next(s for s in data.store.items("scenes").values() if s["name"] == "Bright")
    resp = await web.get(f"/api/light_manager/scene_image/{bright['id']}")
    assert resp.status == 200 and "svg" in resp.headers["Content-Type"]


async def test_upload_type_mismatch_message(hass: HomeAssistant):
    """A PNG declared as JPEG says the contents don't match; something that isn't an image says so."""
    from custom_components.light_manager.images import async_save_upload

    png = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 32).decode()
    with pytest.raises(ValueError, match="contents don't match its type"):
        await async_save_upload(hass, "s1", "image/jpeg", png)
    with pytest.raises(ValueError, match="isn't a JPEG, PNG or WebP"):
        await async_save_upload(hass, "s1", "image/jpeg", base64.b64encode(b"hello world").decode())


async def test_unstarring_own_scene_drops_it_from_order(hass: HomeAssistant, hass_ws_client):
    """A room star taken off an own scene left its id in favorites_order (refs dropped it)."""
    data = await setup(hass)
    hass.states.async_set("light.a", "off", {"supported_color_modes": ["color_temp"]})
    sc = await add(data, "scenes", {"name": "S", "brightness": 50, "color_mode": "color_temp", "color_temp_kelvin": 3000})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a"]})
    client = await hass_ws_client(hass)
    for n, on in ((1, True), (2, False)):
        await client.send_json({"id": n, "type": f"{DOMAIN}/favourite", "scene_id": sc["id"], "room_id": room["id"], "on": on})
        assert (await client.receive_json())["success"]
    r = data.store.data["rooms"][room["id"]]
    assert sc["id"] not in r.get("favorites_add", []) and sc["id"] not in r.get("favorites_order", [])
