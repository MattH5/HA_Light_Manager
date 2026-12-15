"""Network health in the engine: the light -> network map, the decision tick, dropouts, the logbook lines, the
Repairs issue and the saved state (runtime store `network_health`), and the scene load estimate for the editor.

The measuring and deciding is in network_health.py (HealthMonitor, `engine.health`, shared with the Sender); this
mixin wires it to HA. Mixed into LightManagerEngine (engine.py).
"""

from __future__ import annotations

from datetime import timedelta
import logging
import time
from typing import Any

from homeassistant.const import EVENT_STATE_CHANGED, STATE_UNAVAILABLE
from homeassistant.core import Event, callback
from homeassistant.helpers import entity_registry as er, issue_registry as ir
from homeassistant.helpers.event import async_track_time_interval

from .const import DOMAIN
from .engine_shared import COLOR_MODES_RGB, MIN_DYNAMIC_INTERVAL
from .network_health import TICK, build_network_map, estimate_scene

_LOGGER = logging.getLogger(__name__)
ISSUE_PREFIX = "network_overloaded_"


@callback
def _went_unavailable(event_data: Any) -> bool:
    """Cheap filter: a state change into unavailable (from a known, available state)."""
    new, old = event_data.get("new_state"), event_data.get("old_state")
    return new is not None and old is not None and new.state == STATE_UNAVAILABLE and old.state != STATE_UNAVAILABLE


def issue_id(nid: str) -> str:
    return ISSUE_PREFIX + "".join(c if c.isalnum() else "_" for c in nid)


class NetworkHealthMixin:
    """Feeds the health monitor from HA and acts on its decisions."""

    def _start_health(self) -> None:
        """Global listeners (async_start): the decision tick and device dropouts."""
        self.health.describe = self._describe_scene
        self._global_unsubs.append(async_track_time_interval(self.hass, self._health_tick, timedelta(seconds=TICK)))
        self._global_unsubs.append(
            self.hass.bus.async_listen(EVENT_STATE_CHANGED, self._on_dropout, event_filter=_went_unavailable)
        )

    def _map_networks(self, lights: set[str]) -> None:
        """Rebuild the light -> network map (reload; registry changes come through a reload too)."""
        try:
            self.health.set_networks(*build_network_map(self.hass, lights))
        except Exception:  # noqa: BLE001 - health is advisory: never break a reload
            _LOGGER.exception("Can't work out the light networks")

    @callback
    def _on_dropout(self, event: Event) -> None:
        entry = er.async_get(self.hass).async_get(event.data["entity_id"])
        if entry is not None and entry.device_id:
            self.health.dropout(entry.device_id, time.monotonic())

    @callback
    def _health_tick(self, _: Any = None) -> None:
        if self._stopped:
            return
        save = False
        for kind, nid in self.health.tick(time.monotonic(), time.time()):
            net = self.health.nets.get(nid)
            if kind == "throttle_start" and net:
                _LOGGER.info("%s is busy; slowing changing scenes on it (%s)", net.name, ", ".join(net.reasons))
                self._log_global(f"{net.name} is busy; changing scenes on it are slowed down for now")
            elif kind == "throttle_stop" and net:
                _LOGGER.info("%s keeps up again; changing scenes run at full speed", net.name)
                self._log_global(f"{net.name} keeps up again; changing scenes run at full speed")
                self.sender.drain(nid)  # whatever still waits goes out now
            elif kind == "issue_create" and net:
                scenes = self.health.flagged_names(nid)
                ir.async_create_issue(
                    self.hass, DOMAIN, issue_id(nid), is_fixable=False, severity=ir.IssueSeverity.WARNING,
                    translation_key="network_overloaded",
                    translation_placeholders={"network": net.name, "scenes": ", ".join(scenes) if scenes else "-"},
                )
            elif kind == "issue_clear":
                ir.async_delete_issue(self.hass, DOMAIN, issue_id(nid))
            elif kind == "changed":
                self._notify()
            elif kind == "save":
                save = True
        if save:
            self.store.cache["network_health"] = self.health.export()
            self.store.async_delay_save_cache()

    def _clear_health_issues(self) -> None:
        """At start: issues left from before a restart are cleared (the monitor starts healthy)."""
        reg = ir.async_get(self.hass)
        for (domain, iid) in list(reg.issues):
            if domain == DOMAIN and iid.startswith(ISSUE_PREFIX):
                ir.async_delete_issue(self.hass, DOMAIN, iid)

    @callback
    def _log_global(self, message: str) -> None:
        if "logbook" not in self.hass.config.components:
            return
        from homeassistant.components.logbook import async_log_entry  # noqa: PLC0415

        async_log_entry(self.hass, "Light Manager", message, DOMAIN)

    # ------------------------------------------------------------------ scene load
    def _describe_scene(self, room_id: str, scene_id: str) -> dict[str, Any]:
        """Names and the number of changing lights, for a scene flag."""
        scene = self._scene(scene_id)
        lights = 0
        if scene:
            lights = sum(p.get("lights", 0) for p in self._load_parts(room_id, scene).values())
        return {"scene": (scene or {}).get("name"), "room": self.room_name(room_id), "lights": lights}

    def _load_parts(self, room_id: str, scene: dict[str, Any]) -> dict[str, dict[str, Any]]:
        """The changing parts of a scene in a room, as network_health.part_rate takes them (all the room's lights
        that play the part, on or off)."""
        out = {}
        for role, part in self._dynamic_parts(scene).items():
            lights = [e for e in self.room_lights(room_id) if e.startswith("light.")
                      and self.part_role(room_id, e, scene) == role and not self.white_only(scene, e, role)]
            colour = [e for e in lights if self._modes(e) & COLOR_MODES_RGB]
            f = self.part_flicker(part)
            b = self.part_breathe(part)
            dynamic = part.get("type") == "dynamic" and part.get("palette")
            out[role] = {
                "lights": len(lights), "colour_lights": len(colour) if dynamic else 0,
                "interval": max(MIN_DYNAMIC_INTERVAL, float(part.get("interval", 20))) if dynamic else None,
                "effect": part.get("effect", "rotate"), "timing": part.get("timing", "sync"),
                "breathe_period": b["period_s"] if b else None, "flicker_speed": f["speed"] if f else None,
            }
        return out

    def scene_load(self, room_id: str, scene: dict[str, Any]) -> dict[str, Any]:
        """Estimated commands per second of a scene in a room, per part, with ways to lighten it."""
        return estimate_scene(self._load_parts(room_id, {"id": scene.get("id", ""), **scene}))
