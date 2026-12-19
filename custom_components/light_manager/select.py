"""Per-room scene select entities (Auto = follow schedule)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import area_registry as ar, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .external import is_ref, ref_entity
from .const import DOMAIN, SIGNAL_UPDATED
from .images import part_rgb, picture_url

AUTO_LABEL = "Auto"
MANUAL_LABEL = "Manual"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    data = hass.data[DOMAIN]
    entities: dict[str, RoomSceneSelect] = {}

    previous_revision = -1

    @callback
    def sync() -> None:
        nonlocal previous_revision
        if previous_revision == data.engine.config_revision:
            return
        previous_revision = data.engine.config_revision
        rooms = [rid for rid in data.store.items("rooms") if data.engine.room_enabled(rid)]
        new = [RoomSceneSelect(data, rid) for rid in rooms if rid not in entities]
        for ent in new:
            entities[ent.room_id] = ent
        if new:
            async_add_entities(new)
        registry = er.async_get(hass)
        for rid in [r for r in entities if r not in rooms]:
            ent = entities.pop(rid)
            if ent.entity_id and registry.async_get(ent.entity_id):
                registry.async_remove(ent.entity_id)

    sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_UPDATED, sync))


def _shown_part(scene: dict[str, Any]) -> dict[str, Any]:
    """The part a scene's dot shows: its colour main part, else a colour scene's accent, else its main part."""
    if scene.get("main_colour"):
        return {**scene, **scene["main_colour"]}
    if scene.get("kind") == "colour" and scene.get("accent"):
        return {**scene, **scene["accent"]}
    return scene


def _is_white(part: dict[str, Any]) -> bool:
    """A part shown by its colour temperature (not a palette or an RGB colour)."""
    return (not (part.get("type") == "dynamic" and part.get("palette")) and not (part.get("color_mode") == "rgb" and part.get("rgb_color"))
            and bool(part.get("color_temp_kelvin")))


class RoomSceneSelect(SelectEntity):
    """select.<room>_scene: Auto, the room's scenes and starred Hue/HA scenes (Manual after an outside change). Its
    attributes carry everything the dashboard cards need, so a card works from this one entity."""

    _attr_has_entity_name = False
    _attr_should_poll = False
    _attr_icon = "mdi:palette"
    # the card data is large and changes often; keep it out of the recorder
    _unrecorded_attributes = frozenset({"scenes", "lights", "room_icon", "room_name"})

    def __init__(self, data, room_id: str) -> None:
        self._data = data
        self.room_id = room_id
        self._attr_unique_id = f"{DOMAIN}_{room_id}_scene"

    @property
    def _room(self):
        return self._data.store.get("rooms", self.room_id) or {}

    @property
    def name(self) -> str:
        return f"{self._data.engine.room_name(self.room_id)} scene"

    def _manual(self) -> bool:
        engine = self._data.engine
        return any(e in engine.external for e in engine.room_lights(self.room_id))

    def _externals(self) -> dict[str, str]:
        """Starred Hue/HA scenes of this room: option label -> ref (" (Hue)"/" (HA)" added on a name clash)."""
        engine = self._data.engine
        ours = {s["name"].casefold() for s in engine.scenes_for_room(self.room_id)}
        out: dict[str, str] = {}
        for ref in engine.favourite_scene_ids(self.room_id):
            if not is_ref(ref):
                continue
            info = engine.external_info(ref)
            name = info.get("name") or ref
            if name.casefold() in ours or name in out:
                name = f"{name} ({'Hue' if info.get('source') == 'hue' else 'HA'})"
            out[name] = ref
        return out

    @property
    def options(self) -> list[str]:
        opts = [AUTO_LABEL] + [s["name"] for s in self._data.engine.scenes_for_room(self.room_id)] + list(self._externals())
        return opts + [MANUAL_LABEL] if self._manual() else opts

    @property
    def current_option(self) -> str | None:
        # After an outside change show "Manual", so picking the old scene again re-applies it.
        if self._manual():
            return MANUAL_LABEL
        rt = self._data.engine.runtime.get(self.room_id)
        if rt and is_ref(rt.override_scene_id):
            return next((k for k, v in self._externals().items() if v == rt.override_scene_id), AUTO_LABEL)
        scene = self._data.store.get("scenes", rt.override_scene_id if rt else None)
        return scene["name"] if scene else AUTO_LABEL

    @property
    def extra_state_attributes(self):
        """Everything Light Manager's dashboard cards need, so they work from this entity alone."""
        engine = self._data.engine
        sid = engine.current_scene_id(self.room_id)
        scene = self._data.store.get("scenes", sid)
        room = self._data.store.get("rooms", self.room_id) or {}
        area = ar.async_get(self.hass).async_get_area(room.get("area_id") or "")
        favs = engine.favourite_scene_ids(self.room_id)
        scenes = [
            {
                "id": s["id"],
                "name": s["name"],
                "icon": s.get("icon") or "mdi:palette",
                "color": "#{:02x}{:02x}{:02x}".format(*part_rgb(part := _shown_part(s))),
                # a white's colour temperature: the cards turn it into the same dot colour as the panel (look.ts)
                **({"kelvin": part["color_temp_kelvin"]} if _is_white(part) else {}),
                "picture": picture_url(self.hass, s),
                "favourite": s["id"] in favs,
            }
            for s in engine.scenes_for_room(self.room_id)
        ]
        for label, ref in self._externals().items():  # starred Hue/HA scenes: no picture
            info = engine.external_info(ref)
            # its colours in this room (from an HA scene's config, or captured when it was last shown) tint the buttons
            look = engine.ext_look(self.room_id, ref) or {}
            cols = look.get("colours") or []
            scenes.append({"id": ref, "name": label, "icon": "mdi:lightbulb-group" if info.get("source") == "hue" else "mdi:palette-outline",
                           "color": "#%02x%02x%02x" % tuple(cols[0]) if cols else "#d9d6cf", "picture": None, "favourite": True,
                           "source": info.get("source"), **({"colours": cols} if len(cols) > 1 else {})})
        # favourites first, in the room's order (the cards show them in this order)
        pos = {sid: i for i, sid in enumerate(favs)}
        scenes.sort(key=lambda x: pos.get(x["id"], len(pos)))
        return {
            "room_id": self.room_id,
            "room_name": engine.room_name(self.room_id),
            # HA rooms use their area's icon; only custom rooms have their own
            "room_icon": ((area.icon if area else None) if room.get("area_id") else room.get("icon")) or "mdi:sofa-outline",
            "lights": [e for e in engine.room_lights(self.room_id) if e.startswith("light.")],
            "on": engine.room_is_on(self.room_id),
            "active_scene": scene["name"] if scene else (engine.external_info(sid)["name"] if is_ref(sid) else None),
            "scenes": scenes,
        }

    async def async_select_option(self, option: str) -> None:
        scene_id = next(
            (s["id"] for s in self._data.engine.scenes_for_room(self.room_id) if s["name"] == option), None
        )
        if option == MANUAL_LABEL:
            return  # just a status, nothing to apply
        scene_id = scene_id or self._externals().get(option)
        if scene_id is None and option != AUTO_LABEL:
            raise ServiceValidationError(f"Unknown scene {option}")
        extra = (ref_entity(scene_id),) if is_ref(scene_id) else ()
        await self._data.engine.async_check_control(self._context, [self.room_id], entities=extra)
        await self._data.engine.async_set_override(self.room_id, scene_id, reason="scene selector")

    def _display_key(self) -> tuple:
        """All runtime inputs to this select. A config revision covers saved names and pictures."""
        engine = self._data.engine
        rid = self.room_id
        rt = engine.runtime.get(rid)
        current = engine.current_scene_id(rid)
        # A starred scene can disappear, change name or acquire a new captured look.
        refs = [ref for ref in self._room.get("favorites_add") or [] if is_ref(ref)]
        if is_ref(current) and current not in refs:
            refs.append(current)
        return (
            engine.config_revision, engine.room_color_capable(rid), engine.room_is_on(rid),
            self._manual(), current, rt.override_scene_id if rt else None,
            [engine.external_info_for(rid, ref) for ref in refs],
        )

    @callback
    def _refresh(self) -> None:
        key = self._display_key()
        if self._last_display != key:
            self.async_write_ha_state()
            self._last_display = key

    async def async_added_to_hass(self) -> None:
        self._last_display = self._display_key()
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_UPDATED, self._refresh))
