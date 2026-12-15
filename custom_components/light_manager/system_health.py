"""System Health line: how each light network keeps up with Light Manager's own commands (network_health.py)."""

from __future__ import annotations

from typing import Any

from homeassistant.components import system_health
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN


@callback
def async_register(hass: HomeAssistant, register: system_health.SystemHealthRegistration) -> None:
    register.async_register_info(system_health_info)


def summary(networks: list[dict[str, Any]]) -> str:
    """One line: each network's state, typical delay and, when slowed, since when."""
    parts = []
    for n in networks:
        text = f"{n['name']}: {n['state']}"
        if n.get("typical_ms") is not None:
            text += f", typical {n['typical_ms']} ms"
        if n.get("throttled_since"):
            text += f", changing scenes slowed since {n['throttled_since']}"
        parts.append(text)
    return "; ".join(parts) or "no lights yet"


async def system_health_info(hass: HomeAssistant) -> dict[str, Any]:
    data = hass.data.get(DOMAIN)
    if data is None:
        return {"networks": "not loaded"}
    return {"networks": summary(data.engine.health.networks())}
