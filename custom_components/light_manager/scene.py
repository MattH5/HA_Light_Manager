"""Integration-owned scene entities: one per room and scene (e.g. scene.lounge_relax).

Activating one applies the Light Manager scene to that room (room brightness, main/accent
parts, hold rules) instead of storing fixed light states like an HA scene would.
All are enabled: favourites only affect Light Manager's own cards and lists.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.scene import Scene
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import slugify

from .const import DOMAIN, SIGNAL_UPDATED
from .images import picture_url


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    data = hass.data[DOMAIN]
    entities: dict[tuple[str, str], RoomScene] = {}

    engine = data.engine
    previous_revision = -1
    colours: dict[str, bool] = {}
    active: dict[str, str | None] = {}

    @callback
    def sync() -> None:
        nonlocal previous_revision, colours, active
        # A bulb gaining or losing colour support changes the available scene set
        # even without a config edit. Otherwise only the old/new active flags can change.
        current_colours = {rid: engine.room_color_capable(rid) for rid in data.store.items("rooms")
                           if engine.room_enabled(rid)}
        current = {rid: rt.last_scene_id if rt.last_scene_id and engine.room_is_on(rid) else None
                   for rid, rt in engine.runtime.items() if rid in current_colours}
        previous, active = active, current
        if previous_revision == engine.config_revision and colours == current_colours:
            for rid, sid in current.items():
                old = previous.get(rid)
                if old != sid:
                    for changed in (old, sid):
                        if changed and (entity := entities.get((rid, changed))):
                            entity.refresh()
            return

        previous_revision = engine.config_revision
        colours = current_colours
        wanted: set[tuple[str, str]] = set()
        new = []
        for rid in colours:
            for scene in data.engine.scenes_for_room(rid):
                key = (rid, scene["id"])
                wanted.add(key)
                if key in entities:
                    entities[key].refresh()
                else:
                    ent = RoomScene(data, rid, scene["id"], enabled=True)
                    ent.entity_id = f"scene.{_object_id(data, rid, scene)}"
                    entities[key] = ent
                    new.append(ent)
        if new:
            async_add_entities(new)
        registry = er.async_get(hass)
        for key in [k for k in entities if k not in wanted]:
            ent = entities.pop(key)
            if ent.entity_id and registry.async_get(ent.entity_id):
                registry.async_remove(ent.entity_id)

    _migrate_entity_ids(hass, data)
    _enable_scenes(hass)
    sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_UPDATED, sync))


def _object_id(data: Any, room_id: str, scene: dict[str, Any]) -> str:
    """scene.lm_<room>_<scene>: the lm_ prefix keeps clear of Hue/HA scenes with the same names."""
    return f"lm_{slugify(data.engine.room_name(room_id))}_{slugify(scene.get('name', 'scene'))}"


@callback
def _enable_scenes(hass: HomeAssistant) -> None:
    """Scene entities used to start disabled unless they were favourites (until v0.21). Enable the ones the
    integration disabled; leave any that a person disabled by hand."""
    registry = er.async_get(hass)
    for entry in list(registry.entities.values()):
        if entry.platform == DOMAIN and entry.domain == "scene" and entry.disabled_by == er.RegistryEntryDisabler.INTEGRATION:
            registry.async_update_entity(entry.entity_id, disabled_by=None)


@callback
def _migrate_entity_ids(hass: HomeAssistant, data: Any) -> None:
    """v0.9.0 created scene.<room>_<scene>; rename to the lm_ form where that id is free."""
    registry = er.async_get(hass)
    for entry in list(registry.entities.values()):
        if entry.platform != DOMAIN or entry.domain != "scene" or entry.entity_id.startswith("scene.lm_"):
            continue
        # unique_id is light_manager_<room_id>_<scene_id>; room ids can contain "_" (area_living_room).
        room_id, _, scene_id = entry.unique_id.removeprefix(f"{DOMAIN}_").rpartition("_")
        if not room_id or not (scene := data.store.get("scenes", scene_id)):
            continue
        new_id = f"scene.{_object_id(data, room_id, scene)}"
        if not registry.async_get(new_id):
            registry.async_update_entity(entry.entity_id, new_entity_id=new_id)


class RoomScene(Scene):
    """scene.lm_<room>_<scene>: activating it applies the Light Manager scene to the room (as a held scene)."""

    _attr_has_entity_name = False
    _attr_should_poll = False

    def __init__(self, data: Any, room_id: str, scene_id: str, enabled: bool) -> None:
        self._data = data
        self.room_id = room_id
        self.scene_id = scene_id
        self._attr_unique_id = f"{DOMAIN}_{room_id}_{scene_id}"
        self._attr_entity_registry_enabled_default = enabled

    @property
    def _scene(self) -> dict[str, Any]:
        return self._data.store.get("scenes", self.scene_id) or {}

    @property
    def name(self) -> str:
        return f"{self._data.engine.room_name(self.room_id)} {self._scene.get('name', 'scene')}"

    @property
    def icon(self) -> str | None:
        return self._scene.get("icon") or "mdi:palette"

    @property
    def entity_picture(self) -> str | None:
        return picture_url(self.hass, self._scene) if self._scene else None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        rt = self._data.engine.runtime.get(self.room_id)
        return {
            "room": self._data.engine.room_name(self.room_id),
            "scene": self._scene.get("name"),
            "active": bool(rt and rt.last_scene_id == self.scene_id and self._data.engine.room_is_on(self.room_id)),
        }

    async def async_activate(self, **kwargs: Any) -> None:
        await self._data.engine.async_check_control(self._context, [self.room_id])
        await self._data.engine.async_set_override(
            self.room_id, self.scene_id, fade=kwargs.get("transition"), reason="scene"
        )

    _attached = False

    async def async_added_to_hass(self) -> None:
        self._attached = True
        self.async_on_remove(self._detach)

    @callback
    def _detach(self) -> None:
        self._attached = False

    @callback
    def refresh(self) -> None:
        # Disabled or still-pending additions have no HA state to update.
        if self._attached:
            self.async_write_ha_state()
