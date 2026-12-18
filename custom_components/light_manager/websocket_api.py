"""WebSocket commands used by the Light Manager panel."""

from __future__ import annotations

import copy
from functools import wraps
import logging
import re
import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from . import migrations
from .const import ACTIONS, COLLECTIONS, DOMAIN, SIGNAL_UPDATED
from .engine_shared import HOLDS, MIN_DYNAMIC_INTERVAL
from .external import is_ref
from .images import picture_url
from .store import LightManagerStore, new_id, valid_id

_LOGGER = logging.getLogger(__name__)


# ---------------------------------------------------------------- validation
# Light checks on what the panel (or an imported file) sends: ids, times and numbers in range. Unknown keys are
# kept, so newer panels and older exports still work; empty values (None, "") mean "use the default".
def _num(lo: float | None = None, hi: float | None = None) -> Any:
    """A number in [lo, hi] (or empty); the value is kept as given."""
    def check(value: Any) -> Any:
        if value in (None, ""):
            return value
        if isinstance(value, bool):
            raise vol.Invalid("expected a number")
        try:
            num = float(value)
        except (TypeError, ValueError) as err:
            raise vol.Invalid("expected a number") from err
        if num != num or (lo is not None and num < lo) or (hi is not None and num > hi):
            raise vol.Invalid(f"must be between {lo} and {hi}" if hi is not None else f"must be at least {lo}")
        return value
    return check


def _hhmm(value: Any) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"([01]?\d|2[0-3]):[0-5]\d", value):
        raise vol.Invalid("time must be HH:MM")
    return value


RGB = vol.All([vol.All(vol.Coerce(int), vol.Range(min=0, max=255))], vol.Length(min=3, max=3))
# Flicker: a random level between low and high (% of the part's brightness) per light, at irregular moments
FLICKER_SCHEMA = vol.Schema(
    {vol.Optional("on"): bool, vol.Optional("low"): _num(5, 100), vol.Optional("high"): _num(5, 100),
     vol.Optional("speed"): vol.In(["slow", "medium", "fast"])},
    extra=vol.ALLOW_EXTRA,
)
PART_FIELDS = {
    vol.Optional("flicker"): vol.Any(None, FLICKER_SCHEMA),
    vol.Optional("brightness"): _num(0, 100),
    vol.Optional("color_temp_kelvin"): _num(1000, 12000),
    vol.Optional("interval"): _num(MIN_DYNAMIC_INTERVAL),
    vol.Optional("transition"): _num(0),
    vol.Optional("step_transition"): _num(0),
    vol.Optional("rgb_color"): vol.Any(None, RGB),
    vol.Optional("palette"): vol.Any(None, [RGB]),
}
PART_SCHEMA = vol.Schema(PART_FIELDS, extra=vol.ALLOW_EXTRA)
ACTION_SCHEMA = vol.Schema(
    {
        vol.Optional("type"): vol.Any(*ACTIONS, "none"),
        vol.Optional("scene_id"): vol.Any(None, str),
        vol.Optional("scenes"): [str],
        vol.Optional("level"): _num(1, 100),
        vol.Optional("step"): _num(1, 100),
        vol.Optional("fade"): _num(0),
        vol.Optional("hold"): vol.In(HOLDS),
        vol.Optional("duration"): _num(0),
        vol.Optional("entity_id"): str,
    },
    extra=vol.ALLOW_EXTRA,
)
PERIOD_SCHEMA = vol.Schema(
    {
        vol.Optional("trigger"): vol.In(["time", "sunrise", "sunset", "dawn", "dusk"]),
        vol.Optional("time"): vol.Any(None, _hhmm),
        vol.Optional("offset"): _num(-1440, 1440),
        vol.Optional("scene_id"): vol.Any(None, str),
    },
    extra=vol.ALLOW_EXTRA,
)
# white-only main lights in a colour scene: same as the main lights, dimmed to a level, or off
WHITE_ONLY_SCHEMA = vol.Schema(
    {vol.Optional("mode"): vol.In(["same", "dim", "off"]), vol.Optional("brightness"): _num(1, 100)}, extra=vol.ALLOW_EXTRA
)
# default scene/plan bookkeeping (set by the integration; a saved item's comes from the stored copy)
BOOKKEEPING_FIELDS = {
    vol.Optional("default"): vol.Any(None, str),
    vol.Optional("default_version"): vol.Any(None, int),
    vol.Optional("edited"): vol.Any(None, bool),
}
ITEM_SCHEMAS = {
    "scenes": vol.Schema(
        {**PART_FIELDS, **BOOKKEEPING_FIELDS, vol.Optional("daylight"): _num(-50, 50), vol.Optional("accent"): vol.Any(None, PART_SCHEMA), vol.Optional("main_colour"): vol.Any(None, PART_SCHEMA),
         vol.Optional("white_only"): vol.Any(None, WHITE_ONLY_SCHEMA)},
        extra=vol.ALLOW_EXTRA,
    ),
    "rooms": vol.Schema(
        {
            # older multipliers (100 = normal); migrated to the adjustments on save and import
            vol.Optional("modifier"): _num(1, 200),
            vol.Optional("modifier_day"): _num(1, 200),
            vol.Optional("modifier_night"): _num(1, 200),
            # brightness adjustment in points added to the scene's level, by day and by night
            vol.Optional("adjust_day"): vol.All(vol.Coerce(int), vol.Range(min=-50, max=50)),
            vol.Optional("adjust_night"): vol.All(vol.Coerce(int), vol.Range(min=-50, max=50)),
            vol.Optional("light_trims"): vol.Any(None, {str: _num(25, 150)}),
            # what Auto shows when the room has no daily plan: a scene id or a Hue/HA scene ref ("entity:scene.x")
            vol.Optional("default_scene"): vol.Any(None, vol.All(str, vol.Length(max=255))),
            vol.Optional("fade_on"): _num(0),
            vol.Optional("fade_off"): _num(0),
        },
        extra=vol.ALLOW_EXTRA,
    ),
    "schedules": vol.Schema({vol.Optional("periods"): [PERIOD_SCHEMA], vol.Optional("transition"): _num(0), **BOOKKEEPING_FIELDS},
                            extra=vol.ALLOW_EXTRA),
    "bindings": vol.Schema({
        vol.Optional("action"): ACTION_SCHEMA, vol.Optional("enabled"): bool,
        vol.Optional("config"): vol.Schema({
            vol.Optional("priority"): vol.In(["tv", "music"]),
            vol.Optional("sources"): [vol.All(str, vol.Length(min=1, max=255))],
            vol.Optional("power_entity"): vol.Any(None, "", vol.Match(r"^[a-z0-9_]+[.][a-z0-9_]+$")),
            vol.Optional("delays"): {vol.Optional(group): _num(0, 3600) for group in ("playing", "paused", "idle", "off")},
            vol.Optional("states"): {str: ACTION_SCHEMA},
            vol.Optional("return_after"): _num(0, 10080),
            vol.Optional("night_only"): bool, vol.Optional("inverted"): bool,
            vol.Optional("max_minutes"): _num(0, 10080),
            vol.Optional("off_delay"): _num(0, 604800),
            vol.Optional("lux_below"): _num(0),
        }, extra=vol.ALLOW_EXTRA),
    }, extra=vol.ALLOW_EXTRA),
}


def validate_item(collection: str, item: dict[str, Any]) -> dict[str, Any]:
    """Check an item before it is stored; raises vol.Invalid."""
    if "id" in item and item["id"] not in (None, "") and not valid_id(collection, item["id"]):
        raise vol.Invalid("ids may only use letters, digits, _ and - (at most 64 for scenes)")
    return ITEM_SCHEMAS[collection](item)


SETTINGS_FIELDS = {
    vol.Optional("fade_on"): vol.All(vol.Coerce(float), vol.Range(min=0, max=3600)),
    vol.Optional("fade_off"): vol.All(vol.Coerce(float), vol.Range(min=0, max=3600)),
    vol.Optional("guide_seen"): bool,
    vol.Optional("switch_on_ha"): vol.In(["scene", "leave"]),
    vol.Optional("switch_on_outside"): vol.In(["scene", "leave"]),
    # colour picker "Recent" row: up to 8 [r, g, b] colours, newest first
    vol.Optional("recent_colours"): vol.All([RGB], vol.Length(max=8)),
}
SETTINGS_KEYS = [k.schema for k in SETTINGS_FIELDS]


def clean_settings(settings: dict[str, Any]) -> dict[str, Any]:
    """Imported settings through the same checks as the settings command; unknown or invalid keys are dropped."""
    out = {}
    for marker, check in SETTINGS_FIELDS.items():
        key = marker.schema
        if key in settings:
            try:
                out[key] = vol.Schema(check)(settings[key])
            except vol.Invalid:
                _LOGGER.warning("Ignoring imported setting %s: invalid value", key)
    return out


def _data(hass: HomeAssistant):
    return hass.data[DOMAIN]


@callback
def async_register(hass: HomeAssistant) -> None:
    for cmd in (
        ws_config, ws_save, ws_delete, ws_run, ws_subscribe, ws_settings, ws_snapshot, ws_undo,
        ws_export, ws_import_preview, ws_import, ws_preview, ws_preview_end, ws_image,
        ws_restore_defaults, ws_favourite, ws_external_scenes, ws_scene_load,
    ):
        websocket_api.async_register_command(hass, cmd)


def _payload(hass: HomeAssistant) -> dict[str, Any]:
    """Everything the panel shows: the config, settings, live status, scene picture URLs and undo/version info.
    Built once per update however many panels are open."""
    return _data(hass).engine.memoized("panel_payload", lambda: _build_payload(hass))


def _build_payload(hass: HomeAssistant) -> dict[str, Any]:
    d = _data(hass)
    return {
        **d.store.data, "settings": d.engine.settings, **_live_payload(hass),
        "pictures": {sid: picture_url(hass, s) for sid, s in d.store.items("scenes").items()},
        "can_undo_import": bool(d.store.cache.get("pre_import")),
        "undo_kind": d.store.cache.get("pre_import_kind"),
        "undo_id": (d.store.cache.get("pre_import") or {}).get("undo_id"),
        "version": getattr(d, "version", ""),
    }


def _live_payload(hass: HomeAssistant) -> dict[str, Any]:
    engine = _data(hass).engine
    return engine.memoized("panel_live", lambda: {
        "status": engine.status(),
        "button_devices": engine.button_devices,
    })


def _config_writer(handler):
    """Serialize the entire edit, including validation, file I/O and listener replacement."""
    @wraps(handler)
    async def write(hass, connection, msg):
        async with _data(hass).engine.changing():
            await handler(hass, connection, msg)
    return write


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/config"})
@websocket_api.require_admin
@callback
def ws_config(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], _payload(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save",
        vol.Required("collection"): vol.In(COLLECTIONS),
        vol.Required("item"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    d = _data(hass)
    try:
        msg["item"] = validate_item(msg["collection"], msg["item"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
        return
    migrations.migrate_item(msg["collection"], msg["item"])  # an older panel may still send older shapes
    migrations.carry_bookkeeping(msg["collection"], msg["item"], d.store.get(msg["collection"], msg["item"].get("id")))
    if msg["collection"] == "scenes":
        name = str(msg["item"].get("name", "")).strip()
        if not name:
            connection.send_error(msg["id"], "invalid_name", "Scene name is required")
            return
        if name.lower() == "auto":
            connection.send_error(msg["id"], "invalid_name", '"Auto" is reserved')
            return
        if any(
            s["name"].strip().lower() == name.lower() and s["id"] != msg["item"].get("id")
            for s in d.store.items("scenes").values()
        ):
            connection.send_error(msg["id"], "duplicate_name", f'A scene called "{name}" already exists')
            return
        msg["item"]["name"] = name
    item = await d.store.async_upsert(msg["collection"], msg["item"])
    await d.engine.async_reload()
    connection.send_result(msg["id"], item)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/delete",
        vol.Required("collection"): vol.In(COLLECTIONS),
        vol.Required("item_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    d = _data(hass)
    if msg["collection"] == "scenes" and msg["item_id"] in d.store.items("scenes"):
        from .images import async_delete_upload  # noqa: PLC0415

        await async_delete_upload(hass, msg["item_id"])
    await d.store.async_delete(msg["collection"], msg["item_id"])
    await d.engine.async_reload()
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/run",
        vol.Required("rooms"): [str],
        vol.Required("action"): ACTION_SCHEMA,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_run(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await _data(hass).engine.async_run_action(msg["rooms"], msg["action"], reason="Light Manager panel")
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe", vol.Optional("compact"): bool})
@websocket_api.require_admin
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    engine = _data(hass).engine
    sent_revision = None

    @callback
    def forward() -> None:
        nonlocal sent_revision
        # Every new subscription starts full. Old clients always get a full snapshot.
        if msg.get("compact") and sent_revision == engine.config_revision:
            payload = _live_payload(hass)
        else:
            payload = _payload(hass)
        connection.send_message(websocket_api.event_message(msg["id"], payload))
        sent_revision = engine.config_revision

    unsubscribe = async_dispatcher_connect(hass, SIGNAL_UPDATED, forward)

    @callback
    def disconnect() -> None:
        unsubscribe()
        if engine.preview_owned_by(connection):
            engine._spawn(engine.async_preview_end(True, connection))

    connection.subscriptions[msg["id"]] = disconnect
    connection.send_result(msg["id"])
    forward()


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings",
        **SETTINGS_FIELDS,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    d = _data(hass)
    updates = {k: v for k, v in msg.items() if k in SETTINGS_KEYS}
    if updates:
        d.store.meta["settings"] = {**d.store.meta.get("settings", {}), **updates}
        await d.store.async_save()
        if set(updates) - {"guide_seen", "recent_colours", "switch_on_ha", "switch_on_outside"}:
            await d.engine.async_reload()
        else:
            d.engine.flush(config=True)  # push the new settings to open panels without reloading the engine
    connection.send_result(msg["id"], d.engine.settings)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/snapshot", vol.Required("rooms"): [str]})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_snapshot(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    revision = await _data(hass).engine.async_snapshot(msg["rooms"])
    if revision is None:
        connection.send_error(msg["id"], "preview_active", "Stop the preview before applying to this room")
        return
    connection.send_result(msg["id"], {"revision": revision})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/undo", vol.Optional("revision"): int})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"undone": await _data(hass).engine.async_undo(msg.get("revision"))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/export"})
@websocket_api.require_admin
@callback
def ws_export(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    d = _data(hass)
    connection.send_result(msg["id"], {
        "format": "light_manager", "version": 1,
        **{c: d.store.data[c] for c in COLLECTIONS},
        "settings": d.store.meta.get("settings", {}),
    })


# These containers are traversed directly by the engine. Keep optional fields and
# extension keys, but reject malformed lists and mappings before they reach a reload.
_IMPORT_FIELDS = {
    "rooms": {
        **{vol.Optional(key): [str] for key in (
            "lights", "exclude", "favorites", "favorites_add", "favorites_hide", "favorites_order"
        )},
        vol.Optional("area_id"): vol.Any(None, str),
        vol.Optional("roles"): {str: str},
        vol.Optional("relays"): [vol.Schema({vol.Required("entity_id"): str}, extra=vol.ALLOW_EXTRA)],
    },
    "schedules": {vol.Optional("rooms"): [str]},
    "bindings": {vol.Optional("rooms"): [str], vol.Optional("config"): dict},
}
_IMPORT_SCHEMAS = {
    c: vol.Schema({vol.Optional("name"): str, **_IMPORT_FIELDS.get(c, {})}, extra=vol.ALLOW_EXTRA)
    for c in COLLECTIONS
}


def _prepare_import(data: dict[str, Any], *, undo: bool = False) -> tuple[dict, dict | None, dict]:
    """Validate and migrate a detached candidate. Preview and commit use the same checks."""
    # Older recovery copies were internal snapshots without an export version.
    version = data.get("version", 1 if undo else None)
    if data.get("format") != DOMAIN or type(version) is not int or version != 1:
        raise vol.Invalid("Choose a version 1 Light Manager export.")
    if not all(isinstance(data.get(c), dict) for c in COLLECTIONS) or not isinstance(data.get("settings", {}), dict):
        raise vol.Invalid("The backup must include rooms, scenes, plans and controls in the correct format.")

    candidate = {c: {} for c in COLLECTIONS}
    skipped = []
    for collection, items in candidate.items():
        for key, value in data[collection].items():
            try:
                if not valid_id(collection, key) or not isinstance(value, dict):
                    raise vol.Invalid("Invalid entry")
                item = _IMPORT_SCHEMAS[collection](copy.deepcopy(value))
                if collection == "scenes" and not item.get("name", "").strip():
                    raise vol.Invalid("Missing scene name")
                items[key] = validate_item(collection, {**item, "id": key})
            except (vol.Invalid, TypeError, ValueError, OverflowError):
                name = value.get("name") if isinstance(value, dict) else None
                label = name.strip() if isinstance(name, str) else ""
                skipped.append({"collection": collection, "name": (label or key or "Unnamed item")[:120]})

    try:
        migrations.migrate_config(candidate)
        settings = clean_settings(data["settings"]) if "settings" in data else None
    except (AttributeError, KeyError, TypeError, ValueError, OverflowError) as err:
        raise vol.Invalid("This backup could not be converted. Check the file and try again.") from err
    report = {
        "counts": {c: len(candidate[c]) for c in COLLECTIONS},
        "skipped": len(skipped),
        "skipped_items": skipped,
        "ignored_settings": sorted(data.get("settings", {}).keys() - (settings or {}).keys()),
        "can_apply": all(not data[c] or candidate[c] for c in COLLECTIONS) and (not data.get("settings") or bool(settings)),
    }
    return candidate, settings, report


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/import_preview", vol.Required("data"): dict})
@websocket_api.require_admin
@callback
def ws_import_preview(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """A separate read-only command prevents a preview from invoking import on older servers."""
    try:
        _, _, report = _prepare_import(msg["data"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_file", str(err))
        return
    connection.send_result(msg["id"], report)


async def _save_replacement(store: LightManagerStore, candidate: dict, settings: dict | None, kind: str) -> None:
    """Persist recovery before replacement. Undo consumes its copy only after a successful config save."""
    previous, meta = store.data, store.meta
    slot = {key: store.cache[key] for key in ("pre_import", "pre_import_kind") if key in store.cache}
    try:
        if kind != "undo":
            store.cache["pre_import"] = {
                "format": DOMAIN, "version": 1, "undo_id": new_id(),
                **copy.deepcopy(previous), "settings": copy.deepcopy(meta.get("settings", {})),
            }
            store.cache["pre_import_kind"] = kind
            await store.async_save_cache()
        store.data = candidate
        if settings is not None:
            if meta.get("settings", {}).get("guide_seen"):
                settings["guide_seen"] = True
            store.meta = {**meta, "settings": settings}
        await store.async_save()
    except Exception:
        store.data, store.meta = previous, meta
        if kind != "undo":
            store.cache.pop("pre_import", None)
            store.cache.pop("pre_import_kind", None)
            store.cache.update(slot)
            await store.async_save_cache()
        raise
    if kind == "undo":
        store.cache.pop("pre_import", None)
        store.cache.pop("pre_import_kind", None)
        try:
            await store.async_save_cache()
        except (OSError, HomeAssistantError):
            # The configuration is already committed. Still reload it and retry cleanup.
            _LOGGER.warning("Could not clear the saved Undo copy immediately, retrying")
            store.async_delay_save_cache()


@websocket_api.websocket_command({
    vol.Required("type"): f"{DOMAIN}/import", vol.Optional("data"): dict, vol.Optional("undo", default=False): bool,
    vol.Optional("allow_partial"): bool, vol.Optional("undo_id"): vol.Any(None, str),
})
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_import(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    d = _data(hass)
    undo = msg["undo"]
    data = d.store.cache.get("pre_import") if undo else msg.get("data")
    if undo and not data:
        connection.send_error(msg["id"], "nothing_to_undo", "There is no saved configuration to restore.")
        return
    if undo and "undo_id" in msg and msg["undo_id"] != data.get("undo_id"):
        connection.send_error(msg["id"], "stale_undo", "A newer backup has replaced this Undo.")
        return
    try:
        candidate, settings, report = _prepare_import(data or {}, undo=undo)
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_file", str(err))
        return
    partial = report["skipped"] or report["ignored_settings"]
    if not report["can_apply"] or (undo and partial):
        connection.send_error(msg["id"], "invalid_file", "This backup cannot be restored safely. Nothing was changed.")
        return
    if partial and not msg.get("allow_partial"):
        connection.send_error(msg["id"], "confirmation_required", "Review skipped items before replacing your setup.")
        return
    try:
        await _save_replacement(d.store, candidate, settings, "undo" if undo else "import")
    except (OSError, HomeAssistantError):
        connection.send_error(msg["id"], "save_failed", "Could not save the configuration. Check storage and try again.")
        return
    await d.engine.async_sync_areas()
    await d.engine.async_reload()
    report["counts"] = {c: len(d.store.items(c)) for c in COLLECTIONS}
    report["undone"] = undo
    report["undo_id"] = d.store.cache.get("pre_import", {}).get("undo_id")
    connection.send_result(msg["id"], report)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/preview", vol.Required("room_id"): str, vol.Required("scene"): dict,
     vol.Optional("update", default=False): bool}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_preview(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not await _data(hass).engine.async_preview(msg["room_id"], msg["scene"], connection, update=msg["update"]):
        connection.send_error(msg["id"], "preview_unavailable", "The room is unavailable or another preview is running")
        return
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/preview_end", vol.Optional("restore", default=True): bool}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_preview_end(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await _data(hass).engine.async_preview_end(msg["restore"], connection)
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/scene_image",
        vol.Required("scene_id"): str,
        vol.Optional("content_type"): str,
        vol.Optional("data"): str,  # base64; omit to remove the photo
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_image(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .images import async_delete_upload, async_save_upload  # noqa: PLC0415

    d = _data(hass)
    scene = d.store.get("scenes", msg["scene_id"])
    if not scene:
        connection.send_error(msg["id"], "not_found", "Unknown scene")
        return
    try:
        if msg.get("data"):
            await async_save_upload(hass, msg["scene_id"], msg.get("content_type", ""), msg["data"])
            scene["photo"] = time.time()
        else:
            await async_delete_upload(hass, msg["scene_id"])
            scene.pop("photo", None)
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_image", str(err))
        return
    await d.store.async_save_all()  # the photo's token is in the runtime store
    await d.engine.async_reload()
    connection.send_result(msg["id"], {"photo": bool(scene.get("photo"))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/restore_defaults"})
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_restore_defaults(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Restore default scenes and plans. The previous config is kept for 'Undo' (same as import)."""
    from .defaults import restore_all  # noqa: PLC0415

    d = _data(hass)
    candidate = copy.deepcopy(d.store.data)
    result = restore_all(candidate, d.engine.room_color_capable)
    result["rooms_moved"] = [d.engine.room_name(r) for r in result["rooms_moved"]]
    try:
        await _save_replacement(d.store, candidate, None, "restore")
    except (OSError, HomeAssistantError):
        connection.send_error(msg["id"], "save_failed", "Could not save defaults. Check storage and try again.")
        return
    result["undo_id"] = d.store.cache["pre_import"]["undo_id"]
    await d.engine.async_reload()
    connection.send_result(msg["id"], {**result, "scenes": len(d.store.data["scenes"]), "plans": len(d.store.data["schedules"])})


async def _save_and_reload(d: Any) -> None:
    """Save the store and reload the engine as one config change (runs sent meanwhile wait for it)."""
    await d.store.async_save()
    await d.engine.async_reload()


def _add_to(room: dict[str, Any], key: str, scene_id: str) -> None:
    if scene_id not in room.setdefault(key, []):
        room[key].append(scene_id)


def _drop_from(room: dict[str, Any], key: str, scene_id: str) -> None:
    if scene_id in (room.get(key) or []):
        room[key] = [s for s in room[key] if s != scene_id]


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/favourite",
        vol.Required("scene_id"): str,
        # a room's own star (room scene list) ...
        vol.Optional("room_id"): str,
        vol.Optional("on"): bool,
        # ... or where a scene is a favourite (Scenes page): all rooms (minus the unticked ones) or just `rooms`
        vol.Optional("all"): bool,
        vol.Optional("rooms"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_config_writer
async def ws_favourite(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Star a scene for one room, or set the rooms it is a favourite in. Saves straight away."""
    d = _data(hass)
    rooms = d.store.data["rooms"]
    if is_ref(msg["scene_id"]):  # a Hue or HA scene: room-only; starring imports it, unstarring removes it
        room = rooms.get(msg.get("room_id", ""))
        if room is None or "on" not in msg:
            connection.send_error(msg["id"], "invalid", "Hue and HA scenes are starred per room (room_id and on)")
            return
        ref = msg["scene_id"]
        if msg["on"]:
            _add_to(room, "favorites_add", ref)
            _add_to(room, "favorites_order", ref)
        else:
            _drop_from(room, "favorites_add", ref)
            _drop_from(room, "favorites_order", ref)
        await _save_and_reload(d)
        connection.send_result(msg["id"], {"favourites": {rid: d.engine.favourite_scene_ids(rid) for rid in rooms}})
        return
    scene = d.store.get("scenes", msg["scene_id"])
    if not scene:
        connection.send_error(msg["id"], "not_found", "Unknown scene")
        return
    sid = scene["id"]
    if "room_id" in msg:
        room = rooms.get(msg["room_id"])
        if room is None or "on" not in msg:
            connection.send_error(msg["id"], "invalid", "room_id and on are required together")
            return
        if scene.get("favourite"):  # an all-rooms favourite: starring here un-hides it, unstarring hides it here
            (_drop_from if msg["on"] else _add_to)(room, "favorites_hide", sid)
        elif msg["on"]:
            _add_to(room, "favorites_add", sid)
        else:
            _drop_from(room, "favorites_add", sid)
        if msg["on"]:
            _add_to(room, "favorites_order", sid)  # new favourites go last
        else:
            _drop_from(room, "favorites_order", sid)  # like a Hue/HA scene: a later star puts it last again
    elif "all" in msg:
        picked = set(msg.get("rooms") or [])
        playable = [rid for rid in rooms if any(x["id"] == sid for x in d.engine.scenes_for_room(rid))]
        scene["favourite"] = msg["all"]
        for rid, room in rooms.items():
            _drop_from(room, "favorites_add", sid)
            _drop_from(room, "favorites_hide", sid)
            if msg["all"] and rid in playable and rid not in picked and "rooms" in msg:
                _add_to(room, "favorites_hide", sid)
            if not msg["all"] and rid in picked:
                _add_to(room, "favorites_add", sid)
            if (msg["all"] and (rid in picked or "rooms" not in msg)) or (not msg["all"] and rid in picked):
                _add_to(room, "favorites_order", sid)
            else:
                _drop_from(room, "favorites_order", sid)  # unticked here: a later star puts it last again
    else:
        connection.send_error(msg["id"], "invalid", "Give room_id + on, or all (+ rooms)")
        return
    await _save_and_reload(d)
    connection.send_result(msg["id"], {"favourites": {rid: d.engine.favourite_scene_ids(rid) for rid in rooms}})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/external_scenes", vol.Required("room_id"): str})
@websocket_api.require_admin
@callback
def ws_external_scenes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The Hue and HA scenes a room offers (for the room scene list's "From Hue and Home Assistant" section)."""
    connection.send_result(msg["id"], _data(hass).engine.external_scenes(msg["room_id"]))


@websocket_api.websocket_command({
    vol.Required("type"): f"{DOMAIN}/scene_load", vol.Required("room_id"): str,
    vol.Exclusive("scene_id", "scene"): str, vol.Exclusive("scene", "scene"): dict,
})
@websocket_api.require_admin
@callback
def ws_scene_load(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Estimated commands per second a scene (saved, or as edited) sends in a room, per changing part, with ways
    to lighten it (codes: longer_interval, flicker_fewer_lights, flicker_slower, together)."""
    d = _data(hass)
    scene = msg.get("scene") if "scene" in msg else d.store.get("scenes", msg.get("scene_id", ""))
    if not isinstance(scene, dict) or msg["room_id"] not in d.store.items("rooms"):
        connection.send_error(msg["id"], "not_found", "Unknown room or scene")
        return
    connection.send_result(msg["id"], d.engine.scene_load(msg["room_id"], scene))
