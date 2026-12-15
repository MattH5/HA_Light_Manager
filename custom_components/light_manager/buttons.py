"""Which devices are buttons or remotes (the New control list).

A device counts when it has an event entity, button-type device triggers (ZHA "remote_button_short_press", Hue
"short_release", Zigbee2MQTT "action", ...), or is a wall switch with relay switches on a Zigbee/Z-Wave-style
integration. Config and diagnostic entities never count (a curtain motor's "Reverse motor direction" switch isn't a
button), and devices that are really something else (lights, covers, locks, ...) are left out unless they have an
event entity or button triggers. Device trigger lists are slow, so the result is worked out in the background and
cached; the engine refreshes it after registry changes.
"""

from __future__ import annotations

import logging
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

_LOGGER = logging.getLogger(__name__)

# a device whose main entities are one of these is that thing, not a button (unless it has events/button triggers)
NOT_BUTTONS = {"light", "media_player", "cover", "climate", "lock", "fan", "vacuum", "valve", "water_heater", "camera",
               "alarm_control_panel", "humidifier", "lawn_mower", "siren"}
# integrations whose plain relay switches belong to wall switches and remotes
SWITCH_PLATFORMS = {"zha", "hue", "deconz", "zwave_js", "mqtt", "matter", "lutron_caseta", "homekit_controller", "shelly"}
_HUBS = re.compile(r"bridge|coordinator|router|gateway|hub", re.I)
# device trigger types that are presses, turns or clicks (not "device offline", battery, ...)
_PRESS = re.compile(r"press|release|click|button|hold|repeat|rotat|action|shake|tap|double|triple|long|short|remote|dim_|turn_on|turn_off", re.I)
_NOT_PRESS = re.compile(r"offline|online|unavailable|battery|joined|left|temperature|illuminance|occupancy", re.I)


def is_button_trigger(trigger: dict[str, Any]) -> bool:
    """A device trigger for a press (no entity: entity-based triggers are state changes, not presses)."""
    if trigger.get("entity_id"):
        return False
    kind = f"{trigger.get('type', '')} {trigger.get('subtype', '')}"
    return bool(_PRESS.search(kind)) and not _NOT_PRESS.search(kind)


async def device_triggers(hass: HomeAssistant, device_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    """The device triggers of these devices (empty when device automations can't be listed)."""
    if not device_ids:
        return {}
    try:
        from homeassistant.components.device_automation import (  # noqa: PLC0415
            DeviceAutomationType,
            async_get_device_automations,
        )

        return dict(await async_get_device_automations(hass, DeviceAutomationType.TRIGGER, device_ids))
    except Exception:  # noqa: BLE001 - an integration's trigger list failed: fall back to entities only
        _LOGGER.debug("Couldn't list device triggers", exc_info=True)
        return {}


async def button_devices(hass: HomeAssistant) -> list[str]:
    """Device ids of buttons and remotes, for the New control list."""
    dev_reg, ent_reg = dr.async_get(hass), er.async_get(hass)
    out: set[str] = set()
    ask: list[str] = []  # devices only their device triggers can tell about
    # devices by config entry (using dev_reg.devices as a mapping is deprecated); a device can be in several entries
    seen: set[str] = set()
    devices = []
    for entry in hass.config_entries.async_entries():
        for dev in dr.async_entries_for_config_entry(dev_reg, entry.entry_id):
            if dev.id not in seen:
                seen.add(dev.id)
                devices.append(dev)
    for dev in devices:
        if dev.disabled_by or dev.entry_type is not None or _HUBS.search(f"{dev.model or ''} {dev.name or ''}"):
            continue
        ents = [e for e in er.async_entries_for_device(ent_reg, dev.id) if not e.disabled_by and e.entity_category is None]
        domains = {e.domain for e in ents}
        if "event" in domains:
            out.add(dev.id)
            continue
        if domains & NOT_BUTTONS:
            ask.append(dev.id)  # only button triggers can make it one
            continue
        platforms = {e.platform for e in ents}
        if platforms & SWITCH_PLATFORMS and ("switch" in domains or any(
                e.domain == "sensor" and re.search(r"action|button|click", e.entity_id) for e in ents)):
            out.add(dev.id)
            continue
        ask.append(dev.id)
    triggers = await device_triggers(hass, ask)
    for dev_id, items in triggers.items():
        if any(is_button_trigger(t) for t in items or []):
            out.add(dev_id)
    return sorted(out)
