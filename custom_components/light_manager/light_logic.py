"""Pure functions behind the engine: the brightness pipeline, scene-part resolution and command parameters.

No Home Assistant objects here: callers pass the room and scene dicts, a light's supported colour modes and its
kelvin range, and the sun's elevation. The engine wraps these (`engine.level`, `light_level`, `part_role`, ...) and
the Sender uses `buckets` / `targets` / `expectation`.

Brightness pipeline: final % = (part brightness + room adjustment) x scale x trim, clamped to 1-100 (never off).
Room adjustment = Day + (Night - Day) x w, w = the night weight: 0 with the sun at or above the horizon, 1 at 6 degrees
below or more, linear between. Scale is a Breathe dip or a flicker share (1 otherwise); trim is the light's 25-150%.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
import json
from typing import Any

from .engine_shared import (
    COLOR_MODES_DIM,
    COLOR_MODES_RGB,
    COLOR_MODES_TEMP,
    EXPECT_SETTLE,
    GRACE_SECONDS,
    ROLE_ACCENT,
    ROLE_MAIN,
    ROLE_MAIN_COLOUR,
)


# ---------------------------------------------------------------- brightness pipeline
def night_weight(elevation: float | None) -> float:
    """0 by day (sun at or above the horizon), 1 at night (6 degrees below or more), linear through civil twilight."""
    if elevation is None or elevation >= 0:
        return 0.0
    if elevation <= -6:
        return 1.0
    return -elevation / 6


def room_adjust(room: dict[str, Any], elevation: Callable[[], float | None]) -> float:
    """The room's brightness adjustment in points: Day + (Night - Day) x the night weight. `elevation` is only
    called when Day and Night differ."""
    try:
        day = max(-50.0, min(50.0, float(room.get("adjust_day") or 0)))
        night = max(-50.0, min(50.0, float(room.get("adjust_night") or 0)))
    except (TypeError, ValueError):
        return 0.0
    if day == night:
        return day
    return day + (night - day) * night_weight(elevation())


def light_trim(room: dict[str, Any], entity_id: str | None) -> float:
    """The light's trim as a factor (0.25-1.5; 1 when unset or unreadable)."""
    trims = room.get("light_trims") or {}
    try:
        return max(25.0, min(150.0, float(trims.get(entity_id, 100)))) / 100
    except (TypeError, ValueError):
        return 1.0


def level(base: float, adjust: float, trim: float = 1.0, scale: float = 1.0) -> int:
    """Final brightness %: (base + adjust) x scale x trim, clamped to 1-100."""
    return max(1, min(100, round((base + adjust) * scale * trim)))


# ---------------------------------------------------------------- scene parts
def _has(scene: dict[str, Any], key: str) -> bool:
    return isinstance(scene.get(key), dict) and bool(scene[key])


def scene_part(scene: dict[str, Any], role: str) -> dict[str, Any]:
    """The scene settings for a role. Without its own accent part, accent lights use main; main lights that can do
    colour use the main_colour part when the scene has one (else the white main)."""
    key = "accent" if role == ROLE_ACCENT else "main_colour" if role == ROLE_MAIN_COLOUR else None
    part = scene.get(key) if key else None
    if isinstance(part, dict) and part:
        return {"id": scene["id"], "transition": scene.get("transition"), **part}
    return scene


def light_role(room: dict[str, Any], entity_id: str, colour: bool) -> str:
    """Main or accent: the room's choice, else colour-capable lights are accent and the rest main."""
    role = (room.get("roles") or {}).get(entity_id)
    if role in (ROLE_MAIN, ROLE_ACCENT):
        return role
    return ROLE_ACCENT if colour else ROLE_MAIN


def part_role(role: str, scene: dict[str, Any] | None, colour: bool) -> str:
    """Which scene part a light plays: its role, or main_colour for colour-capable main lights (and for
    colour-capable accent lights when the scene has no accent part)."""
    if scene and colour and _has(scene, "main_colour") and (role == ROLE_MAIN or not _has(scene, "accent")):
        return ROLE_MAIN_COLOUR
    return role


def white_only(scene: dict[str, Any] | None, role: str, colour: bool) -> dict[str, Any] | None:
    """The scene's choice for white-only main lights ({mode: dim | off, brightness}) when it applies to this light."""
    w = (scene or {}).get("white_only")
    if not isinstance(w, dict) or w.get("mode") not in ("dim", "off") or role != ROLE_MAIN or colour:
        return None
    return w


def static_base(scene: dict[str, Any], role: str, colour: bool) -> float | None:
    """A light's base brightness in a scene before the pipeline; None when the scene switches it off."""
    part = scene_part(scene, role)
    if wo := white_only(scene, role, colour):
        if wo["mode"] == "off":
            return None
        return float(wo.get("brightness") or part.get("brightness", 100))
    return part.get("brightness", 100)


# ---------------------------------------------------------------- command parameters
def clamp_kelvin(kelvin: float, lo: Any = None, hi: Any = None) -> int:
    """Limit kelvin to what the bulb can do, so reported values match what we expect."""
    if lo:
        kelvin = max(kelvin, int(lo))
    if hi:
        kelvin = min(kelvin, int(hi))
    return int(kelvin)


def light_params(modes: set[str], scene: dict[str, Any] | None, brightness: int | None, index: int = 0,
                 kelvin_range: tuple[Any, Any] = (None, None)) -> dict[str, Any]:
    """light.turn_on parameters for a scene part on a light with these colour modes (the light's index picks its
    palette colour unless the part shows one colour together)."""
    params: dict[str, Any] = {}
    if scene is None:
        return params
    if brightness is not None and (modes & COLOR_MODES_DIM or not modes):
        params["brightness_pct"] = brightness
    if scene.get("type") == "dynamic":
        palette = scene.get("palette") or []
        if palette and modes & COLOR_MODES_RGB:
            params["rgb_color"] = list(palette[0 if scene.get("effect") == "together" else index % len(palette)])
        elif modes & COLOR_MODES_TEMP and scene.get("color_temp_kelvin"):
            params["color_temp_kelvin"] = clamp_kelvin(scene["color_temp_kelvin"], *kelvin_range)
        return params
    mode = scene.get("color_mode")
    if mode == "rgb" and not modes & COLOR_MODES_RGB:
        # A tunable white lamp assigned to accent can use the part's fallback white.
        mode = "color_temp"
    if mode == "color_temp" and modes & COLOR_MODES_TEMP and scene.get("color_temp_kelvin"):
        params["color_temp_kelvin"] = clamp_kelvin(scene["color_temp_kelvin"], *kelvin_range)
    elif mode == "rgb" and modes & COLOR_MODES_RGB and scene.get("rgb_color"):
        params["rgb_color"] = list(scene["rgb_color"])
    return params


def expectation(params: dict[str, Any] | None, transition: float | None, now: float) -> dict[str, Any]:
    """What a light should report after a command (None = turned off). Any report is tolerated until `settle` (the
    fade plus EXPECT_SETTLE); after that only matching ones, until `until` (the fade plus the grace window)."""
    fade = transition or 0
    exp: dict[str, Any] = {"fade_end": now + fade, "settle": now + fade + EXPECT_SETTLE, "until": now + fade + GRACE_SECONDS}
    if params is None:
        exp["off"] = True
    else:
        exp["bri"] = params.get("brightness_pct")
        exp["kelvin"] = params.get("color_temp_kelvin")
        exp["rgb"] = params.get("rgb_color")
    return exp


def buckets(items: Iterable[tuple[str, dict[str, Any]]]) -> list[tuple[dict[str, Any], list[str]]]:
    """Lights grouped by identical parameters (one service call each), in first-seen order."""
    out: dict[str, tuple[dict[str, Any], list[str]]] = {}
    for entity_id, params in items:
        out.setdefault(json.dumps(params, sort_keys=True), (params, []))[1].append(entity_id)
    return list(out.values())


def targets(entity_ids: Iterable[str], groups: list[tuple[str, frozenset[str]]]) -> list[str]:
    """Replace sets of lights by a group entity when all the group's members are included (groups largest first)."""
    remaining = set(entity_ids)
    out: list[str] = []
    for gid, members in groups:
        if members <= remaining:
            out.append(gid)
            remaining -= members
    return out + sorted(remaining)
