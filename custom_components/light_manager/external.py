"""Hue and Home Assistant scenes a room can use.

A room offers the Hue scenes of its Hue room (or of a zone whose lights are all in the room) and the Home
Assistant scenes that set any of its lights. They are always room-only. Starring one in the room's scene list is
the import step: its reference ("entity:scene.x") goes into the room's favorites_add, and only starred ones can
be used anywhere (room list, cards, select entity, run_action).
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN
from .light_groups import group_members

REF = "entity:"


def is_ref(value: Any) -> bool:
    return isinstance(value, str) and value.startswith(REF)


def ref_entity(ref: str) -> str:
    return ref[len(REF):]


def _entity_area(hass: HomeAssistant, entry: er.RegistryEntry | None) -> str | None:
    if entry is None:
        return None
    if entry.area_id:
        return entry.area_id
    if entry.device_id:
        from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

        dev = dr.async_get(hass).async_get(entry.device_id)
        return dev.area_id if dev else None
    return None


def describe(hass: HomeAssistant, entity_id: str) -> dict[str, Any] | None:
    """What the room list needs to show one external scene; None if it isn't a Hue or HA scene."""
    st = hass.states.get(entity_id)
    entry = er.async_get(hass).async_get(entity_id)
    if entry is not None and entry.platform == DOMAIN:
        return None  # ours
    if st is None:
        return {"ref": REF + entity_id, "entity_id": entity_id, "name": entity_id, "source": "", "available": False}
    attrs = st.attributes
    hue = (entry is not None and entry.platform == "hue") or "group_name" in attrs
    if not hue and not isinstance(attrs.get("entity_id"), list):
        return None
    bri = attrs.get("brightness")
    return {
        "ref": REF + entity_id,
        "entity_id": entity_id,
        "name": (attrs.get("name") if hue else None) or attrs.get("friendly_name") or entity_id,
        "source": "hue" if hue else "ha",
        "zone": hue and attrs.get("group_type") == "zone",
        "smart": hue and "is_active" in attrs,
        "dynamic": bool(attrs.get("is_dynamic")),
        "brightness": round(float(bri)) if isinstance(bri, (int, float)) else None,
        "available": st.state != "unavailable",
    }


def _hue_groups(hass: HomeAssistant) -> dict[str, frozenset[str]]:
    """Hue scenes identify a group by name. Ambiguous names cannot prove containment."""
    groups = {}
    for state in hass.states.async_all("light"):
        name = state.attributes.get("friendly_name")
        if state.attributes.get("is_hue_group") and isinstance(name, str) and name.strip():
            key = name.casefold()
            groups[key] = group_members(state) if key not in groups else frozenset()
    return groups


def scene_members(hass: HomeAssistant, ref: str) -> frozenset[str]:
    """Limit automatic shutoff to known HA scene or unambiguous Hue group members."""
    state = hass.states.get(ref_entity(ref))
    if not state:
        return frozenset()
    name = state.attributes.get("group_name")
    if isinstance(name, str):
        return _hue_groups(hass).get(name.casefold(), frozenset())
    members = state.attributes.get("entity_id")
    return frozenset(e for e in members if isinstance(e, str)) if isinstance(members, list) else frozenset()


def zone_in_room(hass: HomeAssistant, entity_id: str, room_lights: list[str]) -> bool:
    """A starred zone may have changed since discovery."""
    state = hass.states.get(entity_id)
    if not state:
        return False
    name = state.attributes.get("group_name")
    members = _hue_groups(hass).get(name.casefold()) if isinstance(name, str) else None
    return bool(members and members.issubset(room_lights))


def room_scenes(hass: HomeAssistant, area_id: str | None, room_lights: list[str]) -> list[dict[str, Any]]:
    """The Hue and HA scenes a room offers (the room scene list's "From Hue and Home Assistant" section), sorted by name."""
    registry = er.async_get(hass)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    area_name = (area.name if area else "").casefold()
    lights = set(room_lights)
    groups = _hue_groups(hass)
    out = []
    for st in hass.states.async_all("scene"):
        info = describe(hass, st.entity_id)
        if not info or not info["available"]:
            continue
        if info["source"] == "hue":
            name = st.attributes.get("group_name")
            group = name.casefold() if isinstance(name, str) else ""
            if info["zone"]:
                members = groups.get(group)
                if not members or not members <= lights:
                    continue  # a zone that reaches outside the room would change other rooms
            elif not ((area_id and _entity_area(hass, registry.async_get(st.entity_id)) == area_id) or (area_name and group == area_name)):
                continue
        else:
            scene_lights = [e for e in st.attributes.get("entity_id") or [] if e.startswith("light.")]
            if not lights.intersection(scene_lights):
                continue
            outside = len([e for e in scene_lights if e not in lights])
            if outside:
                info["outside"] = outside
        out.append(info)
    return sorted(out, key=lambda x: x["name"].casefold())


MAX_LOOK_COLOURS = 6


def _rgb_of(state: Any) -> list[int] | None:
    """A light state's colour as rgb (from rgb_color, else its colour temperature)."""
    attrs = getattr(state, "attributes", None) or {}
    rgb = attrs.get("rgb_color")
    if isinstance(rgb, (list, tuple)) and len(rgb) == 3:
        return [int(c) for c in rgb]
    kelvin = attrs.get("color_temp_kelvin")
    if isinstance(kelvin, (int, float)) and kelvin > 0:
        from homeassistant.util.color import color_temperature_to_rgb  # noqa: PLC0415

        return [round(c) for c in color_temperature_to_rgb(kelvin)]
    return None


def look_of(states: list[Any]) -> dict[str, Any] | None:
    """A small look from light states that are on: up to 6 distinct colours and the typical brightness (%)."""
    colours: list[list[int]] = []
    levels: list[float] = []
    for st in states:
        if getattr(st, "state", None) != "on":
            continue
        bri = (st.attributes or {}).get("brightness")
        if isinstance(bri, (int, float)):
            levels.append(bri / 2.55)
        rgb = _rgb_of(st)
        if rgb and len(colours) < MAX_LOOK_COLOURS and all(sum(abs(a - b) for a, b in zip(rgb, c)) > 40 for c in colours):
            colours.append(rgb)
    if not colours:
        return None
    return {"colours": colours, "brightness": round(sum(levels) / len(levels)) if levels else None}


def ha_scene_look(hass: HomeAssistant, entity_id: str, lights: list[str]) -> dict[str, Any] | None:
    """The look stored in a Home Assistant scene's own config (its light states), for the room's lights if it sets
    any of them. None for other scenes (Hue scenes don't expose their colours to HA)."""
    try:
        from homeassistant.components.scene import DATA_COMPONENT  # noqa: PLC0415

        entity = hass.data[DATA_COMPONENT].get_entity(entity_id)
        states = dict(getattr(getattr(entity, "scene_config", None), "states", None) or {})
    except Exception:  # noqa: BLE001 - not an HA scene, or HA changed its internals: capture on use instead
        return None
    lit = {e: s for e, s in states.items() if e.startswith("light.")}
    mine = [s for e, s in lit.items() if e in lights] or list(lit.values())
    return look_of(mine)
