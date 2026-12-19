"""One native Home Assistant switch for the enabled flag of each control."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_UPDATED


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    data = hass.data[DOMAIN]
    entities: dict[str, ControlSwitch] = {}
    revision = -1

    @callback
    def sync() -> None:
        nonlocal revision
        if revision == data.engine.config_revision:
            return
        revision = data.engine.config_revision
        bindings = data.store.items("bindings")
        new = []
        for bid in bindings:
            if bid not in entities:
                entities[bid] = ControlSwitch(data, bid)
                new.append(entities[bid])
            elif entities[bid].hass:
                entities[bid].async_write_ha_state()
        if new:
            async_add_entities(new)
        registry = er.async_get(hass)
        for bid in entities.keys() - bindings.keys():
            entity = entities.pop(bid)
            if entity.entity_id and registry.async_get(entity.entity_id):
                registry.async_remove(entity.entity_id)

    sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_UPDATED, sync))


class ControlSwitch(SwitchEntity):
    """Use the stored binding as the single source of truth, including after restart."""

    _attr_should_poll = False
    _attr_icon = "mdi:gesture-tap-button"

    def __init__(self, data, bid: str) -> None:
        self._data = data
        self._bid = bid
        self._attr_unique_id = f"{DOMAIN}_control_{bid}"

    @property
    def name(self) -> str:
        binding = self._data.store.get("bindings", self._bid) or {}
        return f"Light Manager {binding.get('name') or 'control'}"

    @property
    def is_on(self) -> bool:
        binding = self._data.store.get("bindings", self._bid)
        return bool(binding and binding.get("enabled", True))

    async def _set_enabled(self, enabled: bool) -> None:
        async with self._data.engine.changing():
            binding = self._data.store.get("bindings", self._bid)
            if not binding or self.is_on == enabled:
                return
            await self._data.engine.async_check_control(self._context, binding.get("rooms", []))
            await self._data.store.async_upsert("bindings", {**binding, "enabled": enabled})
            await self._data.engine.async_reload()

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._set_enabled(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._set_enabled(False)
