"""Synthetic control permissions and photo access for a private test installation."""

from types import SimpleNamespace
from unittest.mock import patch

import pytest
from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.core import Context
from homeassistant.exceptions import Unauthorized

from custom_components.light_manager.const import DOMAIN
from custom_components.light_manager.images import SceneImageView
from custom_components.light_manager.scene import RoomScene
from custom_components.light_manager.select import RoomSceneSelect
from custom_components.light_manager.switch import ControlSwitch

from .test_engine import add, setup
from .test_ordering import rooms


def restricted(*allowed):
    def check(entity, policy):
        assert policy == POLICY_CONTROL
        return entity in allowed

    return SimpleNamespace(is_active=True, is_admin=False, permissions=SimpleNamespace(check_entity=check))


@pytest.mark.parametrize("service", ["run_action", "apply_scene", "resume"])
async def test_permission_check_precedes_first_room(hass, service):
    data, calls, sid = await rooms(hass, on=True)
    data.engine.external.update(["light.a", "light.b"])
    args = {"rooms": ["a", "b"]}
    if service == "run_action":
        args["action"] = "on"
    elif service == "apply_scene":
        args["scene"] = sid
    with patch.object(hass.auth, "async_get_user", return_value=restricted("light.a")):
        with pytest.raises(Unauthorized):
            await hass.services.async_call(DOMAIN, service, args, blocking=True, context=Context(user_id="guest"))
    assert data.engine.external == {"light.a", "light.b"}
    assert not calls


async def test_authorised_single_room_and_individual_resume(hass):
    data, calls, _ = await rooms(hass, on=True)
    ctx = Context(user_id="guest")
    with patch.object(hass.auth, "async_get_user", return_value=restricted("light.a")):
        await hass.services.async_call(DOMAIN, "run_action", {"room": "a", "action": "on"}, blocking=True, context=ctx)
        await hass.async_block_till_done()
        assert len(calls) == 1
        data.engine.external.add("light.b")
        with pytest.raises(Unauthorized):
            await hass.services.async_call(DOMAIN, "resume", {"entity_id": "light.b"}, blocking=True, context=ctx)
        assert "light.b" in data.engine.external
        with pytest.raises(Unauthorized):
            await data.engine.async_run_action(["a"], {"type": "external_scene", "entity_id": "scene.movie"}, context=ctx)


@pytest.mark.parametrize("kind", ["scene", "switch", "select"])
async def test_entity_controls_respect_room_relays(hass, kind):
    data, calls, sid = await rooms(hass)
    await add(data, "rooms", {**data.store.get("rooms", "a"), "relays": [{"entity_id": "switch.power"}]})
    if kind == "switch":
        await add(data, "bindings", {"id": "entry", "name": "Entry", "kind": "motion",
                                     "config": {"entities": ["binary_sensor.entry"]}, "rooms": ["a"]})
        entity = ControlSwitch(data, "entry")
        run = entity.async_turn_off
    elif kind == "select":
        entity = RoomSceneSelect(data, "a")
        run = lambda: entity.async_select_option("Test level")
    else:
        entity = RoomScene(data, "a", sid, True)
        run = entity.async_activate
    entity.async_set_context(Context(user_id="guest"))
    with patch.object(hass.auth, "async_get_user", return_value=restricted("light.a")):
        with pytest.raises(Unauthorized):
            await run()
    assert not calls
    if kind == "switch":
        assert entity.is_on


async def test_unknown_user_is_rejected(hass):
    data = await setup(hass)
    with patch.object(hass.auth, "async_get_user", return_value=None):
        with pytest.raises(Unauthorized):
            await data.engine.async_check_control(Context(user_id="unknown"), [])


async def test_private_photo_cache_policy(hass, tmp_path):
    data = await setup(hass)
    sid = next(iter(data.store.items("scenes")))
    path = tmp_path / "synthetic.png"
    path.write_bytes(b"fixture")
    view = SceneImageView(hass)
    request = SimpleNamespace(get=lambda key: False, query={})
    with patch("custom_components.light_manager.images.uploaded", return_value=path), \
         patch("custom_components.light_manager.images.photo_token", return_value="test-value"):
        for given in ("", "different", "☀"):
            request.query["token"] = given
            assert (await view.get(request, sid)).status == 403
        request.query["token"] = "test-value"
        response = await view.get(request, sid)
        assert response.status == 200
        assert response.headers["Cache-Control"] == "private, no-store"
