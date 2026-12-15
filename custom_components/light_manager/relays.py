"""Wall switch power: pairing each gang of a multi-gang wall switch with its own "detach relay" switch.

A Zigbee wall switch with smart-bulb support is one device with a relay switch per gang (`..._switch`,
`..._switch_2`, ...) and a config switch per gang that detaches the relay ("Detach relay 1", "Detach relay 2", ...).
Gangs and detach switches are matched by number, read from the entity's translation key, unique id, entity id or
name. When the numbering isn't certain the gang gets no detach switch rather than another gang's.
"""

from __future__ import annotations

import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

# a trailing gang/channel number: "_2", " 2", "_l2", "-2", "relay_2", "channel 3"
_TRAIL = re.compile(r"(?:^|[ _\-.](?:l|ch|channel|gang|relay|switch|state|left|right)?[ _\-]?)(\d{1,2})$", re.I)


def _number(text: str | None) -> int | None:
    if not text:
        return None
    m = _TRAIL.search(text.strip())
    return int(m.group(1)) if m and 1 <= int(m.group(1)) <= 16 else None


def is_detach(entry: er.RegistryEntry) -> bool:
    """A 'detach relay' switch: by its name or translation key, or a config switch with 'detach' in its id."""
    if entry.domain != "switch":
        return False
    named = "detach" in ((entry.original_name or "") + " " + (entry.translation_key or "")).lower()
    return named or (entry.entity_category is not None and "detach" in entry.entity_id.lower())


# ZHA unique ids are "<ieee>-<endpoint>-<cluster>": the endpoint is the gang
_ZHA = re.compile(r"^[0-9a-f]{2}(?::[0-9a-f]{2}){7}-(\d{1,2})(?:-\d+)?$", re.I)


def _gang_number(entry: er.RegistryEntry) -> int | None:
    """The number in the entity's translation key, entity id, original name or unique id (first one found)."""
    for text in (entry.translation_key, entry.entity_id, entry.original_name):
        if (n := _number(text)) is not None:
            return n
    if entry.platform == "zha" and (m := _ZHA.match(entry.unique_id or "")):
        return int(m.group(1))
    return _number(entry.unique_id) if entry.platform != "zha" else None


def _numbered(entries: list[er.RegistryEntry]) -> dict[str, int] | None:
    """entity_id -> gang number for a device's gangs (or detach switches). One entry without a number counts as 1
    when the others are numbered 2, 3, ... (`..._switch`, `..._switch_2`). None if the numbering isn't certain."""
    if len(entries) == 1:
        return {entries[0].entity_id: 1}
    nums = {e.entity_id: _gang_number(e) for e in entries}
    missing = [e for e, n in nums.items() if n is None]
    if len(missing) == 1 and 1 not in nums.values():
        nums[missing[0]] = 1
    values = list(nums.values())
    if None in values or len(set(values)) != len(values):
        return None
    return nums  # type: ignore[return-value]


def device_gangs(hass: HomeAssistant, device_id: str) -> dict[str, Any]:
    """A device's gang (relay) switches and detach switches, paired by number:
    {"gangs": {entity_id: n | None}, "pairs": {gang entity_id: detach entity_id | None}}."""
    ent_reg = er.async_get(hass)
    entries = [e for e in er.async_entries_for_device(ent_reg, device_id) if e.domain == "switch" and not e.disabled_by]
    detaches = [e for e in entries if is_detach(e)]
    gangs = [e for e in entries if not is_detach(e) and e.entity_category is None]
    g_num = _numbered(gangs) if gangs else {}
    d_num = _numbered(detaches) if len(detaches) > 1 else {}
    if len(detaches) == 1 and (n := _gang_number(detaches[0])) is not None:
        d_num = {detaches[0].entity_id: n}  # a lone detach switch counts only if it names its gang
    pairs: dict[str, str | None] = {}
    for g in gangs:
        if not detaches:
            pairs[g.entity_id] = None
        elif len(gangs) == 1 and len(detaches) == 1:
            pairs[g.entity_id] = detaches[0].entity_id
        elif g_num and d_num:
            n = g_num[g.entity_id]
            pairs[g.entity_id] = next((d for d, m in d_num.items() if m == n), None)
        else:
            pairs[g.entity_id] = None  # not sure which detach switch is this gang's: leave it unset
    return {"gangs": {g.entity_id: (g_num or {}).get(g.entity_id) for g in gangs}, "pairs": pairs}


def gang_label(hass: HomeAssistant, entity_id: str) -> str | None:
    """'<device> · Gang 2' for a gang of a multi-gang switch, or the entity's own name if the user renamed it.
    None for single-gang switches (the panel keeps its usual label)."""
    ent_reg = er.async_get(hass)
    entry = ent_reg.async_get(entity_id)
    if entry is None or not entry.device_id:
        return None
    info = device_gangs(hass, entry.device_id)
    if len(info["gangs"]) < 2:
        return None
    if entry.name:
        return entry.name
    dev = dr.async_get(hass).async_get(entry.device_id)
    device = (dev.name_by_user or dev.name) if dev else None
    n = info["gangs"].get(entity_id)
    gang = f"Gang {n}" if n else (entry.original_name or entity_id)
    return f"{device} · {gang}" if device else gang
