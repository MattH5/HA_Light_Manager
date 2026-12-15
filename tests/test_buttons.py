"""The New control list: only devices with buttons (events, press triggers, wall switch relays)."""

from unittest.mock import patch

from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from custom_components.light_manager import buttons
from custom_components.light_manager.buttons import button_devices, is_button_trigger

from .test_engine import setup


def _dev(hass, name, platform, entities, model=None):
    entry = MockConfigEntry(domain=platform)
    entry.add_to_hass(hass)
    dev = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, identifiers={(platform, name)}, name=name, model=model)
    reg = er.async_get(hass)
    for domain, obj, cat in entities:
        reg.async_get_or_create(domain, platform, f"{name}-{obj}", device_id=dev.id, config_entry=entry,
                                suggested_object_id=f"{name}_{obj}", entity_category=cat)
    return dev.id


def test_press_triggers():
    assert is_button_trigger({"type": "remote_button_short_press", "subtype": "turn_on"})
    assert is_button_trigger({"type": "short_release", "subtype": "1"})
    assert is_button_trigger({"type": "action", "subtype": "on"})
    assert not is_button_trigger({"type": "turned_on", "entity_id": "switch.x"})  # an entity's state change
    assert not is_button_trigger({"type": "device_offline"})
    assert not is_button_trigger({"type": "turn_on", "entity_id": "switch.x"})


async def test_button_devices(hass: HomeAssistant):
    await setup(hass)
    curtain = _dev(hass, "curtain", "matter", [("cover", "curtain", None), ("switch", "reverse_motor_direction", EntityCategory.CONFIG)], "Curtain 3")
    dimmer = _dev(hass, "rwl022", "zha", [("sensor", "battery", EntityCategory.DIAGNOSTIC)], "RWL022")
    wall = _dev(hass, "hall_wall", "zha", [("switch", "switch", None), ("switch", "switch_2", None), ("switch", "switch_3", None),
                                            ("switch", "detach_relay_1", EntityCategory.CONFIG)])
    hue_remote = _dev(hass, "hue_tap", "hue", [("event", "button_1", None), ("sensor", "battery", EntityCategory.DIAGNOSTIC)])
    bulb = _dev(hass, "bulb", "hue", [("light", "bulb", None)])
    bridge = _dev(hass, "bridge", "hue", [("switch", "automation", None)], "BSB002")
    plug_config = _dev(hass, "lock", "zwave_js", [("lock", "door", None), ("switch", "auto_relock", EntityCategory.CONFIG)])

    async def triggers(_hass, ids):
        return {i: ([{"type": "remote_button_short_press", "subtype": "turn_on", "device_id": i}] if i == dimmer
                    else [{"type": "turned_on", "entity_id": "x", "device_id": i}]) for i in ids}

    with patch.object(buttons, "device_triggers", triggers):
        got = set(await button_devices(hass))
    assert {dimmer, wall, hue_remote} <= got
    assert not got & {curtain, bulb, bridge, plug_config}


async def test_engine_caches_button_devices(hass: HomeAssistant):
    data = await setup(hass)
    dev = _dev(hass, "tap", "hue", [("event", "button_1", None)])
    await data.engine.async_refresh_buttons()
    assert dev in data.engine.button_devices
