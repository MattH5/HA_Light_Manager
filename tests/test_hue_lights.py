"""The panel learns which room lights come from the Hue integration (for the scene editor's fast-change note)."""

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .test_engine import COLOR, add, setup


async def test_status_lists_hue_lights(hass: HomeAssistant):
    data = await setup(hass)
    reg = er.async_get(hass)
    hue = reg.async_get_or_create("light", "hue", "bulb-1", suggested_object_id="hue_bulb").entity_id
    zha = reg.async_get_or_create("light", "zha", "bulb-2", suggested_object_id="zha_bulb").entity_id
    for e in (hue, zha):
        hass.states.async_set(e, "off", COLOR)
    room = await add(data, "rooms", {"name": "R", "lights": [hue, zha]})
    assert data.engine.status()["rooms"][room["id"]]["hue_lights"] == [hue]
