"""Default scenes and daily plans, and "Restore defaults".

SCENES and PLANS are the current defaults (v11). Seeded copies carry bookkeeping (`default`, `default_version`,
`edited`, below) so upgrades only touch the ones the user hasn't changed; the upgrade itself is in migrations.py.

Scene model reminder: the top-level fields are the *main* part (white for these defaults); `accent`
holds the accent part and `main_colour` optionally gives colour-capable main lights their own look.
The daily plans stick to steady whites. Colour effects are picked separately, by hand or through
a control. `group` sorts scenes into the Scenes tab's sections;
`kind: "colour"` marks the colour collection (only offered in rooms with colour lights).
"""

from __future__ import annotations

import copy
from typing import Any, Callable
import uuid

DEFAULTS_VERSION = 11


# Renamed defaults (old name -> new name).
RENAMES = {"Concentrate": "Focus", "Movie ambience": "Movie night"}


def _white(kelvin: int, brightness: int) -> dict[str, Any]:
    """Steady white on a tunable bulb, with Home Assistant handling RGB-only lights."""
    return {"type": "static", "brightness": brightness, "color_mode": "color_temp", "color_temp_kelvin": kelvin}


def _one(rgb: tuple[int, int, int], brightness: int) -> dict[str, Any]:
    """A static one-colour part."""
    return {"type": "static", "brightness": brightness, "color_mode": "rgb", "rgb_color": list(rgb)}


def _changing(palette: list[tuple[int, int, int]], effect: str, interval: float, fade: float, brightness: int, *,
              turns: bool = False, breathe: tuple[int, float] | None = None,
              flicker: tuple[int, int, str] | None = None) -> dict[str, Any]:
    """A changing-colours part: palette, pattern, change every `interval` s fading over `fade` s.
    breathe = (dims to %, seconds per breath); flicker = (low %, high %, speed)."""
    part: dict[str, Any] = {"type": "dynamic", "brightness": brightness, "color_mode": "rgb",
                            "palette": [list(c) for c in palette], "effect": effect, "interval": interval, "step_transition": fade}
    if turns:
        part["timing"] = "turns"
    if breathe:
        part["breathe"] = {"on": True, "to": breathe[0], "period_s": breathe[1]}
    if flicker:
        part["flicker"] = {"on": True, "low": flicker[0], "high": flicker[1], "speed": flicker[2]}
    return part


def _scene(group: str, icon: str, brightness: int, kelvin: int, fade_in: float, accent: dict[str, Any], *,
           main_colour: dict[str, Any] | None = None, white_only: dict[str, Any] | None = None) -> dict[str, Any]:
    """A default scene: white main part, accent part, optional colour-main part and white-only choice."""
    spec: dict[str, Any] = {"icon": icon, "group": group, **_white(kelvin, brightness),
                            "transition": fade_in, "accent": {"color_temp_kelvin": kelvin, **accent}}
    # Dinner lives under Entertainment but works in a white-only room too.
    if main_colour or accent["color_mode"] == "rgb":
        spec["kind"] = "colour"
    if main_colour:
        spec["main_colour"] = {**main_colour, "color_temp_kelvin": kelvin}
    if white_only:
        spec["white_only"] = white_only
    return spec


OFF = {"mode": "off"}  # white-only main lights off while the scene is on


FIRE = [(255, 90, 15), (255, 130, 30), (220, 60, 10), (255, 170, 60)]
PARTY = [(255, 35, 110), (60, 100, 255), (0, 220, 200), (255, 165, 30), (190, 45, 255)]

SCENES: dict[str, dict[str, Any]] = {
    # Colour-capable lights start out as accents, so these may be the only lights
    # in a room. Both roles start at 25% or more in daily plans, before any
    # room adjustments and light trims. Manual scenes can go lower.
    "Wake up": _scene("Everyday", "mdi:weather-sunset-up", 35, 2400, 4, _white(2200, 35)),
    "Morning": _scene("Everyday", "mdi:coffee-outline", 60, 3300, 2, _white(3100, 55)),
    "Bright": _scene("Everyday", "mdi:white-balance-sunny", 100, 4500, 2, _white(4500, 95)),
    "Focus": _scene("Everyday", "mdi:target", 100, 5000, 2, _white(4800, 90)),
    "Reading": _scene("Everyday", "mdi:book-open-page-variant-outline", 80, 3500, 2, _white(3200, 70)),
    "Golden hour": _scene("Everyday", "mdi:weather-sunset-down", 72, 3000, 2, _white(2600, 65)),
    "Relax": _scene("Everyday", "mdi:sofa", 52, 2700, 2, _white(2400, 48)),
    "Evening": _scene("Everyday", "mdi:weather-sunset", 42, 2500, 2, _white(2300, 44)),
    "Cosy": _scene("Everyday", "mdi:candle", 35, 2300, 3, _white(2100, 38)),
    "Night": _scene("Everyday", "mdi:weather-night", 30, 2200, 3, _white(2000, 32)),
    "Night light": _scene("Everyday", "mdi:lightbulb-night-outline", 25, 2000, 1, _white(2000, 25)),

    # Unwind. Keep faces warm and steady for conversation. Listening is darker,
    # with a much slower drift overhead than on the lamps and strips.
    "Chill": _scene("Unwind", "mdi:glass-cocktail", 26, 2700, 3,
                    _changing([(255, 155, 85), (255, 185, 120), (255, 130, 115), (255, 165, 100)],
                              "rotate", 60, 52, 54, turns=True)),
    "Listening": _scene("Unwind", "mdi:music-note", 6, 2300, 4,
                        _changing([(95, 80, 255), (160, 70, 235), (240, 85, 155), (155, 80, 230)],
                                  "rotate", 30, 26, 34, turns=True),
                        main_colour=_changing([(125, 110, 230), (195, 115, 185), (160, 105, 220)], "rotate", 90, 80, 12)),
    "Spa": _scene("Unwind", "mdi:spa-outline", 18, 2700, 4,
                  _changing([(60, 200, 190), (110, 190, 255), (150, 140, 255), (120, 220, 200)], "rotate", 90, 80, 45),
                  main_colour=_one((150, 225, 220), 22)),
    "Romantic": _scene("Unwind", "mdi:heart-outline", 8, 2200, 4,
                       _changing([(255, 65, 95), (235, 55, 135), (255, 105, 75)], "rotate", 60, 50, 38, turns=True),
                       main_colour=_one((255, 110, 100), 14)),
    "Bedtime": _scene("Unwind", "mdi:bed-outline", 4, 2000, 6, _one((255, 90, 25), 10),
                      main_colour=_one((255, 115, 45), 5)),

    # Entertainment. Steady light for screens and food. Party changes colour in
    # staggered fades at a fixed brightness, with a slower pace on the ceiling.
    "Movie night": _scene("Entertainment", "mdi:movie-open", 3, 2400, 4, _white(3000, 16),
                          main_colour=_one((255, 180, 125), 6), white_only=OFF),
    "Gaming": _scene("Entertainment", "mdi:controller", 10, 4000, 2,
                     _changing([(150, 50, 255), (0, 200, 255), (255, 40, 160)], "rotate", 8, 5, 65, turns=True),
                     main_colour=_changing([(120, 80, 230), (40, 150, 230), (210, 70, 170)], "rotate", 24, 18, 18)),
    "Dinner": _scene("Entertainment", "mdi:silverware-fork-knife", 55, 2900, 3, _white(2400, 68)),
    "Party": _scene("Entertainment", "mdi:party-popper", 12, 3000, 1,
                    _changing(PARTY, "rotate", 1.5, 1, 82, turns=True),
                    main_colour=_changing(PARTY, "rotate", 4.5, 3, 32, turns=True)),

    # Nature
    "Sunrise": _scene("Nature", "mdi:weather-sunset-up", 25, 2700, 8,
                      _changing([(255, 120, 70), (255, 160, 90), (255, 190, 120), (255, 140, 110)], "rotate", 60, 50, 55),
                      main_colour=_one((255, 170, 110), 32)),
    "Sunset glow": _scene("Nature", "mdi:weather-sunset", 20, 2400, 3,
                          _changing([(255, 94, 58), (255, 154, 68), (255, 70, 110), (170, 70, 200)], "rotate", 60, 50, 62),
                          main_colour=_changing([(255, 140, 90), (255, 170, 110), (255, 130, 130)], "rotate", 120, 100, 28)),
    "Ocean": _scene("Nature", "mdi:waves", 15, 4000, 3,
                    _changing([(0, 110, 230), (0, 190, 200), (40, 140, 255), (0, 160, 140)], "rotate", 24, 18, 55, turns=True,
                              breathe=(85, 20)),
                    main_colour=_changing([(70, 150, 230), (60, 190, 210), (100, 170, 255)], "rotate", 90, 80, 20)),
    "Aurora": _scene("Nature", "mdi:aurora", 6, 2700, 4,
                     _changing([(40, 255, 140), (0, 200, 255), (150, 70, 255), (200, 90, 230)], "random", 14, 12, 58, turns=True),
                     main_colour=_one((40, 160, 150), 12), white_only=OFF),
    "Fireplace": _scene("Nature", "mdi:fireplace", 10, 2000, 3,
                        _changing(FIRE, "random", 2, 1, 55, flicker=(60, 100, "medium")),
                        main_colour=_one((255, 120, 40), 14), white_only=OFF),

    # Seasonal
    "Festive": _scene("Seasonal", "mdi:pine-tree-variant", 25, 2700, 2,
                      _changing([(220, 30, 45), (30, 170, 70), (255, 180, 60), (255, 215, 160)], "rotate", 6, 3, 72, turns=True),
                      main_colour=_one((255, 185, 90), 32)),
    "Halloween": _scene("Seasonal", "mdi:halloween", 6, 2200, 2,
                        _changing([(255, 110, 0), (130, 0, 220), (80, 220, 40)], "rotate", 5, 3, 58, turns=True),
                        main_colour=_one((110, 40, 190), 12)),
}

# Periods are (trigger, local time or None, offset minutes, scene name).
# Follow the seasons in Everyday. Keep work hours, meal prep and bedtimes
# predictable in the room plans even when sunset is very early or late.
# The last period also sets the starting level when someone turns the room on
# after midnight. Reserve Night light for sleeping rooms. A kitchen needs enough
# light to find a glass, and someone at a desk may still be working.
PLANS: dict[str, list[tuple[str, str | None, int, str]]] = {
    "Everyday": [
        ("time", "06:30", 0, "Morning"),
        ("time", "09:00", 0, "Bright"),
        ("sunset", None, -30, "Golden hour"),
        ("sunset", None, 60, "Relax"),
        ("time", "22:30", 0, "Evening"),
        ("time", "23:30", 0, "Cosy"),
        ("time", "01:00", 0, "Night"),
    ],
    "Living areas": [
        ("time", "07:00", 0, "Morning"),
        ("time", "09:00", 0, "Bright"),
        ("time", "17:30", 0, "Golden hour"),
        ("time", "19:30", 0, "Relax"),
        ("time", "21:00", 0, "Cosy"),
        ("time", "23:30", 0, "Night"),
    ],
    "Bedroom": [
        ("time", "06:30", 0, "Wake up"),
        ("time", "07:30", 0, "Morning"),
        ("time", "09:00", 0, "Reading"),
        ("time", "18:00", 0, "Relax"),
        ("time", "20:30", 0, "Cosy"),
        ("time", "21:45", 0, "Night"),
        ("time", "22:30", 0, "Night light"),
    ],
    "Kitchen": [
        ("time", "06:00", 0, "Morning"),
        ("time", "07:00", 0, "Bright"),
        ("time", "19:30", 0, "Reading"),
        ("time", "21:30", 0, "Relax"),
        ("time", "22:30", 0, "Evening"),
        ("time", "23:30", 0, "Cosy"),
    ],
    "Bathroom": [
        ("time", "05:45", 0, "Wake up"),
        ("time", "06:15", 0, "Morning"),
        ("time", "07:00", 0, "Bright"),
        ("time", "19:30", 0, "Golden hour"),
        ("time", "21:00", 0, "Evening"),
        ("time", "22:00", 0, "Cosy"),
        ("time", "22:30", 0, "Night"),
    ],
    "Study": [
        ("time", "07:00", 0, "Morning"),
        ("time", "08:00", 0, "Focus"),
        ("time", "18:00", 0, "Reading"),
        ("time", "21:30", 0, "Relax"),
        ("time", "23:00", 0, "Evening"),
    ],
    "Kids' room": [
        ("time", "06:45", 0, "Wake up"),
        ("time", "07:30", 0, "Morning"),
        ("time", "09:00", 0, "Bright"),
        ("time", "17:30", 0, "Reading"),
        ("time", "19:00", 0, "Cosy"),
        ("time", "20:00", 0, "Night"),
        ("time", "21:00", 0, "Night light"),
    ],
}

# Defaults that were dropped, renamed or merged in v4
RETIRED_SCENES = ["Forest"]
RETIRED_PLANS = {"Hallway & bathroom": "Everyday"}  # dropped plan -> where its rooms go
PLAN_RENAMES = {"Study & office": "Study"}
PLAN_FADE = 60


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


def migrate_breathe(scene: dict[str, Any]) -> bool:
    """The old Breathe pattern becomes All together plus the Breathe option, keeping the look: the colour
    advanced every second step and every other step dipped to 45%, so the colour step and the breath are
    both 2 x the old interval. A missing step_transition keeps its old default (0.8 x the old interval).
    Returns True if anything changed."""
    changed = False
    for part in (scene, scene.get("accent"), scene.get("main_colour")):
        if not isinstance(part, dict) or part.get("effect") != "breathe":
            continue
        from .engine_shared import MIN_DYNAMIC_INTERVAL  # noqa: PLC0415 - this file also loads on its own (smoke)

        old = max(MIN_DYNAMIC_INTERVAL, float(part.get("interval", 20)))
        part["effect"] = "together"
        part["interval"] = old * 2 if old * 2 != int(old * 2) else int(old * 2)
        if part.get("step_transition") in (None, ""):
            part["step_transition"] = round(old * 0.8, 1)
        part["breathe"] = {"on": True, "to": 45, "period_s": part["interval"]}
        changed = True
    return changed


def flicker_or_breathe(scene: dict[str, Any]) -> None:
    """Flicker and Breathe can't both be on in a part: Flicker wins."""
    for part in (scene, scene.get("accent"), scene.get("main_colour")):
        if isinstance(part, dict) and (part.get("flicker") or {}).get("on") and (part.get("breathe") or {}).get("on"):
            part["breathe"] = {**part["breathe"], "on": False}


def _to_adjust(m: Any) -> int:
    """A room brightness multiplier in % (100 = normal) as an adjustment in points: round((m - 100) / 2), -50..+50."""
    try:
        return max(-50, min(50, round((float(m) - 100) / 2)))
    except (TypeError, ValueError):
        return 0


OLD_BRIGHTNESS = ("modifier", "modifiers", "modifier_day", "modifier_night")


def migrate_room_brightness(room: dict[str, Any]) -> bool:
    """Room brightness becomes two adjustments, Day and Night (-50..+50 points added to the scene's level). Older
    multipliers (one `modifier`, or `modifier_day` / `modifier_night`, 100 = normal) map to round((m - 100) / 2);
    per-scene overrides go (per-light trims replace them). Returns True if anything changed."""
    if not isinstance(room, dict):
        return False
    if not any(k in room for k in OLD_BRIGHTNESS) and "adjust_day" in room and "adjust_night" in room:
        return False
    old = room.pop("modifier", 100)
    day, night = room.pop("modifier_day", old), room.pop("modifier_night", old)
    room.pop("modifiers", None)
    room.setdefault("adjust_day", _to_adjust(day))
    room.setdefault("adjust_night", _to_adjust(night))
    return True


def _by_name(items: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    return {i.get("name", "").strip().lower(): i for i in items.values()}


# Bookkeeping on seeded default scenes and plans: `default` = the default's name, `default_version` = the
# DEFAULTS_VERSION whose values it holds, `edited` = the user saved a change to it (see migrations.carry_bookkeeping).
# Upgrades (migrations.upgrade_defaults) only touch items with `default` set and `edited` false.
BOOKKEEPING = ("default", "default_version", "edited")


def mark(item: dict[str, Any], name: str, version: int = DEFAULTS_VERSION, edited: bool = False) -> None:
    item.update({"default": name, "default_version": version, "edited": edited})


def find_default(items: dict[str, dict[str, Any]], name: str) -> dict[str, Any] | None:
    """The item seeded as the default `name`, else one with that name that isn't another default."""
    for item in items.values():
        if item.get("default") == name:
            return item
    for item in items.values():
        if item.get("name", "").strip().lower() == name.lower() and not item.get("default"):
            return item
    return None


def _set_scene(scene: dict[str, Any], spec: dict[str, Any], name: str, keep_favourite: bool = False) -> None:
    """Replace a scene's settings with the default `name`'s spec, keeping its id, name and photo (and its all-rooms
    star), and mark it as that default, unedited."""
    keep = {k: scene[k] for k in ("id", "name", "photo", *(("favourite",) if keep_favourite else ())) if k in scene}
    scene.clear()
    scene.update({"transition": 1, "type": "static", **copy.deepcopy(spec), **keep})
    mark(scene, name)


def _look(scene: dict[str, Any]) -> Any:
    """A scene's look without ids, names, photos, favourite flags, timings and bookkeeping, to compare with a default
    or with the stored copy."""
    skip = {"id", "name", "photo", "favourite", "transition", "step_transition", "group", "icon", *BOOKKEEPING}
    if isinstance(scene, dict):
        return {k: _look(v) for k, v in scene.items() if k not in skip and v not in (None, "", {})}
    if isinstance(scene, list):
        return [_look(v) for v in scene]
    return scene


def scene_look(scene: dict[str, Any]) -> Any:
    """The look to compare, with the old Breathe form and a Breathe under Flicker normalised."""
    a = copy.deepcopy(scene)
    migrate_breathe(a)
    flicker_or_breathe(a)
    return _look({"type": "static", **a})


def _is_default(scene: dict[str, Any], spec: dict[str, Any]) -> bool:
    return scene_look(scene) == scene_look(spec)


def _periods(spec: list[tuple[str, str | None, int, str]], scenes: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """A default plan's periods, pointing at the default scenes (by default name, else by name)."""
    out = []
    for trigger, time, offset, name in spec:
        scene = find_default(scenes, name)
        if scene is None:
            continue
        p: dict[str, Any] = {"id": _new_id(), "trigger": trigger, "scene_id": scene["id"]}
        if time:
            p["time"] = time
        if offset:
            p["offset"] = offset
        out.append(p)
    return out


def _describe(plan: dict[str, Any], scenes: dict[str, dict[str, Any]]) -> list[tuple[str, str | None, int, str]]:
    """A plan's periods as (trigger, time, offset, scene name), to compare with a default."""
    out = []
    for p in plan.get("periods") or []:
        trigger = p.get("trigger", "time")
        out.append((trigger, p.get("time") if trigger == "time" else None, int(p.get("offset") or 0),
                    (scenes.get(p.get("scene_id")) or {}).get("name", "")))
    return out


def complete_periods(name: str, scenes: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """Never partly upgrade a plan or substitute an unrelated scene with the same name."""
    seeded = {sid: s for sid, s in scenes.items() if s.get("default")}
    periods = _periods(PLANS[name], seeded)
    return periods if len(periods) == len(PLANS[name]) else []


def add_scene(scenes: dict[str, dict[str, Any]], name: str) -> None:
    """Add a missing preset without replacing a user scene of the same name."""
    if find_default(scenes, name) is None and name.lower() not in _by_name(scenes):
        sid = _new_id()
        scenes[sid] = {"id": sid, "name": name}
        _set_scene(scenes[sid], SCENES[name], name)


def add_missing(data: dict[str, dict[str, Any]]) -> None:
    """Add the default scenes and plans a config doesn't have (fresh installs and very old stores)."""
    for name in SCENES:
        add_scene(data["scenes"], name)
    _rename_plans(data)
    _ensure_plans(data, reset=False)


def _rename_plans(data: dict[str, dict[str, Any]]) -> list[str]:
    done = []
    for old, new in PLAN_RENAMES.items():
        plans = _by_name(data["schedules"])
        if old.lower() in plans and new.lower() not in plans:
            plans[old.lower()]["name"] = new
            done.append(f"{old} → {new}")
    return done


def _ensure_plans(data: dict[str, dict[str, Any]], reset: bool, *, only: tuple[str, ...] = ()) -> tuple[list[str], int]:
    """Add missing default plans (marked); with reset, put the existing ones back to their default periods too."""
    added, reset_n = [], 0
    for name in only or PLANS:
        plan = find_default(data["schedules"], name)
        if plan is None and name.lower() in _by_name(data["schedules"]):
            continue  # another preset was renamed to this one
        if plan is not None and (not reset or not plan.get("default")):
            continue
        periods = complete_periods(name, data["scenes"])
        if not periods:
            continue
        if plan is None:
            sid = _new_id()
            plan = data["schedules"][sid] = {"id": sid, "name": name, "enabled": True, "rooms": [],
                                             "periods": periods, "transition": PLAN_FADE}
            mark(plan, name)
            added.append(name)
        else:
            plan["periods"] = periods
            plan["transition"] = PLAN_FADE
            plan["enabled"] = True
            mark(plan, name)
            reset_n += 1
    return added, reset_n


# Extra shortcuts, in addition to a plan's own scenes. Leave the faster
# effects for people to choose themselves.
EXTRA_FAVOURITES = {
    "Living areas": ("Movie night", "Chill", "Dinner"),
    "Bedroom": ("Listening", "Bedtime"),
    "Kitchen": ("Dinner",),
    "Bathroom": ("Spa",),
    "Study": ("Listening",),
    "Kids' room": ("Bedtime",),
}


def extra_favourite_ids(scenes: dict[str, dict[str, Any]], plan: dict[str, Any] | None, colour: bool) -> list[str]:
    """Use default identities so renaming a plan or scene doesn't change its shortcuts."""
    fallback = EXTRA_FAVOURITES["Living areas"] if colour else ()
    names = EXTRA_FAVOURITES.get((plan or {}).get("default"), fallback)
    ids = []
    for name in names:
        scene = find_default(scenes, name)
        if scene is None or not scene.get("default"):
            continue
        # Even a white default may have been edited into a colour scene.
        needs_colour = scene.get("kind") == "colour" or scene.get("type") == "dynamic" or scene.get("color_mode") == "rgb"
        if colour or not needs_colour:
            ids.append(scene["id"])
    return ids


def default_favourites(data: dict[str, dict[str, Any]], room_id: str, colour: bool) -> list[str]:
    """A room's plan scenes in plan order, followed by its extra shortcuts."""
    plan = next((p for p in data["schedules"].values() if room_id in p.get("rooms", []) and p.get("enabled", True)), None)
    ids = [p["scene_id"] for p in (plan or {}).get("periods", []) if p.get("scene_id") in data["scenes"]]
    ids += extra_favourite_ids(data["scenes"], plan, colour)
    return list(dict.fromkeys(ids))


def set_default_favourites(data: dict[str, dict[str, Any]], room_id: str, colour: bool) -> None:
    room = data["rooms"][room_id]
    favs = default_favourites(data, room_id, colour)
    room["favorites_add"] = list(favs)
    room["favorites_order"] = list(favs)
    room["favorites_hide"] = []


def _in_use(data: dict[str, dict[str, Any]], sid: str) -> str | None:
    """Why a scene can't be removed: a plan, a room favourite or a control uses it."""
    for p in data["schedules"].values():
        if any(x.get("scene_id") == sid for x in p.get("periods", [])):
            return f"used by the {p.get('name')} plan"
    for r in data["rooms"].values():
        if sid in (r.get("favorites_add") or []):
            return f"a favourite in {r.get('name') or r.get('area_id') or 'a room'}"
    for b in data["bindings"].values():
        a = b.get("action", {})
        if a.get("scene_id") == sid or sid in (a.get("scenes") or []) or any(
                (v or {}).get("scene_id") == sid for v in (b.get("config", {}).get("states") or {}).values()):
            return f"used by the control {b.get('name') or ''}".strip()
    return None


def restore_all(data: dict[str, dict[str, Any]], colour_room: Callable[[str], bool] | None = None) -> dict[str, Any]:
    """Restore defaults: every default scene and plan back to its default values (re-created if deleted),
    retired defaults removed, the dropped plan merged into Everyday, room favourites reset to the defaults.
    Room settings, plan assignments and the user's own scenes and plans are kept. Returns what changed."""
    scenes = data["scenes"]
    out: dict[str, Any] = {"scenes_reset": 0, "scenes_added": [], "scenes_removed": [], "scenes_kept": [],
                           "plans_reset": 0, "plans_added": [], "plans_removed": [], "plans_renamed": [],
                           "rooms_moved": [], "favourites_reset": 0}
    for old, new in RENAMES.items():
        byn = _by_name(scenes)
        if old.lower() in byn and new.lower() not in byn:
            byn[old.lower()]["name"] = new
    for name, spec in SCENES.items():
        scene = find_default(scenes, name)
        if scene is None:
            if name.lower() in _by_name(scenes):
                continue
            sid = _new_id()
            scene = scenes[sid] = {"id": sid, "name": name}
            out["scenes_added"].append(name)
        elif not scene.get("default"):
            continue  # a custom scene can predate a new default with the same name
        else:
            out["scenes_reset"] += 1
        _set_scene(scene, spec, name)
    # dropped plan: its rooms move to the plan that replaces it
    plans = _by_name(data["schedules"])
    for old, into in RETIRED_PLANS.items():
        plan = plans.get(old.lower())
        if plan is None:
            continue
        target = plans.get(into.lower())
        if target is not None:
            for rid in plan.get("rooms", []):
                if rid not in target.setdefault("rooms", []):
                    target["rooms"].append(rid)
                    out["rooms_moved"].append(rid)
        data["schedules"].pop(plan["id"], None)
        out["plans_removed"].append(old)
    out["plans_renamed"] = _rename_plans(data)
    out["plans_added"], out["plans_reset"] = _ensure_plans(data, reset=True)
    # room favourites back to the defaults (they decide whether retired scenes are still in use)
    for rid in data["rooms"]:
        set_default_favourites(data, rid, bool(colour_room and colour_room(rid)))
        out["favourites_reset"] += 1
    # retired default scenes: removed unless edited or still used (a user's own scene of that name is left alone)
    for name in RETIRED_SCENES:
        scene = next((x for x in scenes.values() if x.get("default") == name), None)
        if scene is None:
            continue
        if scene.get("edited"):
            out["scenes_kept"].append({"name": name, "why": "you changed it"})
            continue
        why = _in_use(data, scene["id"])
        if why:
            out["scenes_kept"].append({"name": name, "why": why})
            continue
        scenes.pop(scene["id"])
        for r in data["rooms"].values():
            for key in ("favorites_hide", "favorites_order"):
                if scene["id"] in (r.get(key) or []):
                    r[key] = [x for x in r[key] if x != scene["id"]]
        out["scenes_removed"].append(name)
    return out
