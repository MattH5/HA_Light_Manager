"""Light Manager: visual light/scene/switch configuration for Home Assistant."""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
from pathlib import Path

import voluptuous as vol

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.loader import async_get_integration

from . import websocket_api
from .const import (
    ACTIONS,
    DOMAIN,
    PANEL_ELEMENT,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL,
    STATIC_URL,
)
from .images import SceneImageView
from .engine import LightManagerEngine
from .engine_shared import HOLD_DURATION, HOLD_UNTIL_OFF, HOLDS
from .store import LightManagerStore

PLATFORMS = [Platform.SELECT, Platform.SCENE, Platform.SWITCH]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

SERVICE_RUN = "run_action"
SERVICE_APPLY = "apply_scene"
SERVICE_RESUME = "resume"

TARGET_FIELDS = {
    vol.Optional("room"): vol.All(cv.ensure_list, [cv.string]),
    vol.Optional("rooms"): vol.All(cv.ensure_list, [cv.string]),  # legacy name for run_action
    vol.Optional("area_id"): vol.All(cv.ensure_list, [cv.string]),
    vol.Optional("entity_id"): cv.entity_ids,
    vol.Optional("device_id"): vol.All(cv.ensure_list, [cv.string]),
    vol.Optional("floor_id"): vol.All(cv.ensure_list, [cv.string]),
    vol.Optional("label_id"): vol.All(cv.ensure_list, [cv.string]),
}
RUN_SCHEMA = vol.Schema(
    {
        **TARGET_FIELDS,
        vol.Required("action"): vol.In(ACTIONS),
        vol.Optional("scene"): cv.string,
        vol.Optional("scene_id"): cv.string,
        vol.Optional("step"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100)),
        vol.Optional("level"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100)),
        vol.Optional("scene_entity"): cv.entity_id,  # external_scene: a Hue or HA scene starred in the room
        vol.Optional("fade"): vol.All(vol.Coerce(float), vol.Range(min=0, max=3600)),
    }
)
APPLY_SCHEMA = vol.Schema(
    {
        **TARGET_FIELDS,
        vol.Required("scene"): cv.string,
        vol.Optional("hold", default=HOLD_UNTIL_OFF): vol.In(HOLDS),
        vol.Optional("duration"): cv.positive_time_period,
        vol.Optional("transition"): vol.All(vol.Coerce(float), vol.Range(min=0, max=3600)),
        vol.Optional("only_if_on", default=False): cv.boolean,
    }
)
RESUME_SCHEMA = vol.Schema({**TARGET_FIELDS, vol.Optional("apply", default=True): cv.boolean})


def _rooms_from_call(engine: LightManagerEngine, data: dict) -> list[str]:
    rooms = engine.resolve_rooms(
        (data.get("room") or []) + (data.get("rooms") or []),
        data.get("area_id") or [],
        [e for e in data.get("entity_id") or [] if e.startswith("light.")],
    )
    if not rooms:
        raise ServiceValidationError("No enabled Light Manager room matches the target")
    return rooms


def _scene_from_call(engine: LightManagerEngine, ref: str | None) -> str | None:
    if not ref:
        return None
    scene_id = engine.resolve_scene(ref)
    if not scene_id:
        raise ServiceValidationError(f"Unknown Light Manager scene: {ref}")
    return scene_id


@dataclass
class LightManagerData:
    """What the integration keeps in hass.data[DOMAIN]: the store, the engine and the installed version."""

    store: LightManagerStore
    engine: LightManagerEngine
    version: str = ""


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load the store, start the engine, register the websocket API, panel, cards bundle, services and platforms."""
    store = LightManagerStore(hass)
    await store.async_load()
    engine = LightManagerEngine(hass, store)
    integration = await async_get_integration(hass, DOMAIN)
    hass.data[DOMAIN] = LightManagerData(store, engine, str(integration.version or ""))

    if not hass.data.get(f"{DOMAIN}_ws"):
        websocket_api.async_register(hass)
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), cache_headers=False)]
        )
        hass.http.register_view(SceneImageView(hass))
        hass.data[f"{DOMAIN}_ws"] = True

    # Content hash busts browser caches when only the panel bundle changes.
    js_path = Path(__file__).parent / "frontend" / "light-manager-panel.js"
    js_hash = await hass.async_add_executor_job(lambda: hashlib.md5(js_path.read_bytes()).hexdigest()[:10])
    # Dashboard cards: loaded on every frontend page so they can be used in any dashboard
    # without adding a Lovelace resource by hand.
    cards_path = Path(__file__).parent / "frontend" / "light-manager-cards.js"
    cards_hash = await hass.async_add_executor_job(lambda: hashlib.md5(cards_path.read_bytes()).hexdigest()[:10])
    cards_url = f"{STATIC_URL}/light-manager-cards.js?v={cards_hash}"
    frontend.add_extra_js_url(hass, cards_url)
    hass.data[f"{DOMAIN}_cards_url"] = cards_url
    await panel_custom.async_register_panel(
        hass,
        webcomponent_name=PANEL_ELEMENT,
        frontend_url_path=PANEL_URL,
        module_url=f"{STATIC_URL}/light-manager-panel.js?v={js_hash}",
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        require_admin=True,
        config={},
    )

    async def handle_run(call: ServiceCall) -> None:
        rooms = _rooms_from_call(engine, call.data)
        action = {"type": call.data["action"]}
        scene_id = _scene_from_call(engine, call.data.get("scene") or call.data.get("scene_id"))
        if scene_id:
            action["scene_id"] = scene_id
        for key in ("step", "level", "fade"):
            if key in call.data:
                action[key] = call.data[key]
        if "scene_entity" in call.data:
            action["entity_id"] = call.data["scene_entity"]
        await engine.async_run_action(rooms, action, reason="automation", context=call.context)

    async def handle_apply(call: ServiceCall) -> None:
        rooms = _rooms_from_call(engine, call.data)
        scene_id = _scene_from_call(engine, call.data["scene"])
        hold = call.data["hold"]
        duration = call.data["duration"].total_seconds() if call.data.get("duration") else None
        if hold == HOLD_DURATION and not duration:
            raise ServiceValidationError("hold: duration needs a duration")
        await engine.async_check_control(call.context, rooms)
        for room_id, _ in engine.current_targets(rooms):
            if call.data["only_if_on"] and not engine.room_is_on(room_id):
                continue
            await engine.async_set_override(
                room_id, scene_id, fade=call.data.get("transition"), reason="automation", hold=hold, duration=duration
            )

    async def handle_resume(call: ServiceCall) -> None:
        lights = [e for e in call.data.get("entity_id") or [] if e.startswith("light.")]
        if lights and not any(call.data.get(key) for key in ("room", "rooms", "area_id")):
            await engine.async_check_control(call.context, [], entities=tuple(lights))
            await engine.async_resume_lights(lights, apply=call.data["apply"])
            return
        rooms = _rooms_from_call(engine, call.data)
        await engine.async_check_control(call.context, rooms)
        for room_id in rooms:
            await engine.async_resume_room(room_id, apply=call.data["apply"])

    hass.services.async_register(DOMAIN, SERVICE_RUN, handle_run, schema=RUN_SCHEMA)
    hass.services.async_register(DOMAIN, SERVICE_APPLY, handle_apply, schema=APPLY_SCHEMA)
    hass.services.async_register(DOMAIN, SERVICE_RESUME, handle_resume, schema=RESUME_SCHEMA)

    await engine.async_start()
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if ok:
        data: LightManagerData = hass.data.pop(DOMAIN)
        await data.engine.async_stop()
        for svc in (SERVICE_RUN, SERVICE_APPLY, SERVICE_RESUME):
            hass.services.async_remove(DOMAIN, svc)
        frontend.async_remove_panel(hass, PANEL_URL)
        if url := hass.data.pop(f"{DOMAIN}_cards_url", None):
            frontend.remove_extra_js_url(hass, url)
    return ok
