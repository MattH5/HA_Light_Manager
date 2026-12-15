"""Persistent storage: the config store and the runtime store.

Two HA Stores (both in .storage, both in HA backups):
- config (key `light_manager`): `data` (scenes, rooms, schedules, bindings, by id) and `meta` (settings and the
  migration markers). Written when the config changes.
- runtime (key `light_manager.runtime`): `cache` (room runtime, each light's look when it went off, captured Hue/HA
  scene looks, photo tokens, the import/restore undo slot, relay gang fixes). Written on its own delayed save, so
  room state churn never rewrites the config file.
Older installs kept everything in the config store; `async_load` moves the runtime keys over once.
"""

from __future__ import annotations

import logging
import re
from typing import Any
import uuid

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from . import migrations
from .const import COLLECTIONS, RUNTIME_STORAGE_KEY, STORAGE_KEY, STORAGE_VERSION

_LOGGER = logging.getLogger(__name__)

# What lives in the runtime store (and moves there from an older single-file store)
RUNTIME_KEYS = ("runtime", "last_off", "ext_looks", "photo_tokens", "pre_import", "pre_import_kind", "relay_gang_fixes")


# Item ids: scene ids name photo files, so only plain characters. Room ids can be "area_" + a long area id.
_ID_CHARS = re.compile(r"^[A-Za-z0-9_-]+$")
ID_MAX = {"scenes": 64}
ID_MAX_OTHER = 128


def new_id() -> str:
    return uuid.uuid4().hex[:12]


def valid_id(collection: str, item_id: Any) -> bool:
    """An id that is safe as a file name and storage key."""
    return (isinstance(item_id, str) and 0 < len(item_id) <= ID_MAX.get(collection, ID_MAX_OTHER)
            and bool(_ID_CHARS.match(item_id)))


class LightManagerStore:
    """The config store (`data`, `meta`) and the runtime store (`cache`)."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._cache_store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, RUNTIME_STORAGE_KEY)
        self.data: dict[str, dict[str, dict[str, Any]]] = {c: {} for c in COLLECTIONS}
        self.meta: dict[str, Any] = {}
        self.cache: dict[str, Any] = {}

    async def async_load(self) -> None:
        """Load both stores (or seed defaults on a fresh install), move runtime keys out of an older single-file
        config, and run the config migrations."""
        stored = await self._store.async_load()
        self.cache = await self._cache_store.async_load() or {}
        if stored is None:
            self.data, self.meta = migrations.fresh_config()
        else:
            for c in COLLECTIONS:
                self.data[c] = stored.get(c, {})
            self.meta = stored.get("meta", {})
        moved = [key for key in RUNTIME_KEYS if key in self.meta]
        for key in moved:
            value = self.meta.pop(key)
            self.cache.setdefault(key, value)  # a copy already in the runtime store wins (an earlier move)
        if moved:
            _LOGGER.info("Moved %s from the config store to the runtime store", ", ".join(moved))
            await self.async_save_cache()  # before the config is rewritten without them
        migrations.migrate_config(self.data, self.meta)
        await self.async_save()

    def _config(self) -> dict[str, Any]:
        return {**self.data, "meta": self.meta}

    @callback
    def async_delay_save(self, delay: float = 5) -> None:
        """Save the config a little later (changes the engine makes to it, e.g. relay gang fixes)."""
        self._store.async_delay_save(self._config, delay)

    async def async_save(self) -> None:
        """Save the config now."""
        await self._store.async_save(self._config())

    @callback
    def async_delay_save_cache(self, delay: float = 5) -> None:
        """Save the runtime store a little later (room runtime, off looks, captured looks)."""
        self._cache_store.async_delay_save(lambda: self.cache, delay)

    async def async_save_cache(self) -> None:
        """Save the runtime store now (photo tokens and the undo slot go with a config save)."""
        await self._cache_store.async_save(self.cache)

    async def async_save_all(self) -> None:
        await self.async_save_cache()
        await self.async_save()

    def items(self, collection: str) -> dict[str, dict[str, Any]]:
        return self.data[collection]

    def get(self, collection: str, item_id: str | None) -> dict[str, Any] | None:
        if item_id is None:
            return None
        return self.data[collection].get(item_id)

    async def async_upsert(self, collection: str, item: dict[str, Any]) -> dict[str, Any]:
        item = dict(item)
        item_id = item.get("id") or new_id()
        if not valid_id(collection, item_id):
            raise ValueError(f"Invalid id: {str(item_id)[:80]!r}")
        item["id"] = item_id
        self.plan_or_default(collection, item)
        self.data[collection][item_id] = item
        await self.async_save()
        return item

    def plan_or_default(self, collection: str, item: dict[str, Any]) -> None:
        """A room runs a daily plan or a default scene, not both: a room given a default scene leaves its plans, and
        rooms joining a plan drop their default scene. A Hue/HA default scene is starred in the room (the import step)."""
        if collection == "rooms" and item.get("default_scene"):
            rid, ref = item.get("id"), item["default_scene"]
            for sched in self.data["schedules"].values():
                if rid in (sched.get("rooms") or []):
                    sched["rooms"] = [r for r in sched["rooms"] if r != rid]
            if isinstance(ref, str) and ref.startswith("entity:"):
                for key in ("favorites_add", "favorites_order"):
                    if ref not in (item.get(key) or []):
                        item[key] = [*(item.get(key) or []), ref]
        elif collection == "schedules" and item.get("enabled", True):
            for rid in item.get("rooms") or []:
                room = self.data["rooms"].get(rid)
                if room and room.get("default_scene"):
                    room["default_scene"] = None

    async def async_delete(self, collection: str, item_id: str) -> None:
        self.data[collection].pop(item_id, None)
        # Remove dangling references.
        if collection == "rooms":
            for coll in ("schedules", "bindings"):
                for item in self.data[coll].values():
                    if item_id in item.get("rooms", []):
                        item["rooms"] = [r for r in item["rooms"] if r != item_id]
        elif collection == "scenes":
            for room in self.data["rooms"].values():
                for key in ("favorites_add", "favorites_hide", "favorites_order"):
                    if item_id in (room.get(key) or []):
                        room[key] = [s for s in room[key] if s != item_id]
                if room.get("default_scene") == item_id:
                    room["default_scene"] = None
            for sched in self.data["schedules"].values():
                sched["periods"] = [p for p in sched.get("periods", []) if p.get("scene_id") != item_id]
            for b in self.data["bindings"].values():
                action = b.get("action", {})
                if action.get("scene_id") == item_id:
                    action["scene_id"] = None
                if item_id in action.get("scenes", []):
                    action["scenes"] = [s for s in action["scenes"] if s != item_id]
        await self.async_save()
