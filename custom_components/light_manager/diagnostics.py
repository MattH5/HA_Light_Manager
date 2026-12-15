"""Report aggregate counts only. User-defined keys and values may identify a home."""

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import COLLECTIONS, DOMAIN


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, int]:
    """Keep names, device IDs, activity, raw trigger data and photos out of downloads."""
    store = hass.data[DOMAIN].store
    return {key: len(store.items(key)) for key in COLLECTIONS}
