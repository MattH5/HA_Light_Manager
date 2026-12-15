"""Default scenes and daily plans, and "Restore defaults".

SCENES and PLANS are the current defaults (v8). Seeded copies carry bookkeeping (`default`, `default_version`,
`edited`, below) so upgrades only touch the ones the user hasn't changed; the upgrade itself is in migrations.py.

Scene model reminder: the top-level fields are the *main* part (white for these defaults); `accent`
holds the accent part (static rgb, or dynamic palette/effect/interval), each with its own brightness.
Colour scenes are a white main part plus a dynamic accent part, so white-only (main) lights stay
useful while colour lights carry the mood. `group` sorts scenes into the Scenes tab's sections;
`kind: "colour"` marks the colour collection (only offered in rooms with colour lights).
"""

from __future__ import annotations

import copy
from typing import Any, Callable
import uuid

DEFAULTS_VERSION = 8


# Renamed defaults (old name -> new name).
RENAMES = {"Concentrate": "Focus", "Movie ambience": "Movie night"}


# v7: brighter evenings with the dim step later; mood scenes led by the
# accents (colour mains at a third to a half of the accent, white-only mains lower still or off); faster lively
# scenes (Party 1 s, Fireplace 1.5 s) taking turns. A scene = white main part (top level), optional main_colour
# (what colour-capable main lights show) and accent part; colour parts carry the scene's kelvin for white-only bulbs.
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
    spec: dict[str, Any] = {"icon": icon, "group": group, **({"kind": "colour"} if group != "Everyday" else {}),
                            "type": "static", "brightness": brightness, "color_mode": "color_temp", "color_temp_kelvin": kelvin,
                            "transition": fade_in, "accent": accent}
    if accent["type"] == "dynamic":
        accent["color_temp_kelvin"] = kelvin
    if main_colour:
        spec["main_colour"] = {**main_colour, "color_temp_kelvin": kelvin}
    if white_only:
        spec["white_only"] = white_only
    return spec


OFF = {"mode": "off"}  # white-only main lights off while the scene is on


def _dim(brightness: int) -> dict[str, Any]:
    return {"mode": "dim", "brightness": brightness}


FIRE = [(255, 90, 15), (255, 130, 30), (220, 60, 10), (255, 170, 60)]
PARTY = [(255, 0, 80), (255, 200, 0), (0, 220, 255), (140, 0, 255), (0, 255, 100)]

SCENES: dict[str, dict[str, Any]] = {
    # Everyday whites: the evening ladder 85 / 70 / 60 / 50 / 40, then Night light 10
    "Wake up": _scene("Everyday", "mdi:weather-sunset-up", 50, 3000, 4, _one((255, 150, 110), 40)),
    "Morning": _scene("Everyday", "mdi:coffee-outline", 90, 4000, 2, _one((160, 205, 255), 50)),
    "Bright": _scene("Everyday", "mdi:white-balance-sunny", 100, 5000, 2, _one((175, 212, 255), 80)),
    "Focus": _scene("Everyday", "mdi:target", 100, 6000, 2, _one((90, 170, 255), 35)),
    "Reading": _scene("Everyday", "mdi:book-open-page-variant-outline", 80, 3500, 2, _one((255, 175, 100), 45)),
    "Golden hour": _scene("Everyday", "mdi:weather-sunset-down", 85, 3200, 2, _one((255, 145, 45), 70)),
    "Relax": _scene("Everyday", "mdi:sofa", 70, 2700, 2, _one((255, 120, 70), 60)),
    "Evening": _scene("Everyday", "mdi:weather-sunset", 60, 2500, 2, _one((255, 105, 75), 50)),
    "Cosy": _scene("Everyday", "mdi:candle", 50, 2300, 3,
                   _changing([(255, 95, 20), (255, 135, 45), (230, 70, 15)], "together", 20, 9, 50, turns=True,
                             flicker=(70, 100, "slow"))),
    "Night": _scene("Everyday", "mdi:weather-night", 40, 2200, 3, _one((255, 80, 20), 30)),
    "Night light": _scene("Everyday", "mdi:lightbulb-night-outline", 10, 2000, 3, _one((255, 35, 0), 8),
                          main_colour=_one((255, 70, 10), 10)),
    # Unwind
    "Chill": _scene("Unwind", "mdi:music-note", 12, 2400, 3,
                    _changing([(110, 80, 255), (170, 70, 230), (70, 120, 255), (210, 80, 200)], "rotate", 30, 20, 60, turns=True),
                    main_colour=_changing([(150, 130, 255), (130, 150, 255), (180, 130, 240)], "rotate", 90, 75, 20)),
    "Spa": _scene("Unwind", "mdi:spa-outline", 20, 2700, 4,
                  _changing([(60, 200, 190), (110, 190, 255), (150, 140, 255), (120, 220, 200)], "rotate", 90, 80, 55),
                  main_colour=_one((150, 225, 220), 25)),
    "Romantic": _scene("Unwind", "mdi:heart-outline", 10, 2200, 4,
                       _changing([(255, 50, 80), (235, 50, 140), (255, 95, 70)], "together", 60, 28, 50, turns=True,
                                 flicker=(75, 100, "slow")),
                       main_colour=_one((255, 110, 100), 15)),
    "Bedtime": _scene("Unwind", "mdi:bed-outline", 8, 2000, 8,
                      _changing([(255, 80, 25), (255, 50, 15), (235, 105, 35)], "rotate", 120, 110, 18),
                      main_colour=_one((255, 95, 35), 8)),
    # Entertainment
    "Movie night": _scene("Entertainment", "mdi:movie-open", 3, 2200, 5,
                          _changing([(255, 70, 20), (225, 40, 15), (255, 105, 35)], "rotate", 120, 100, 25),
                          main_colour=_one((255, 80, 25), 15), white_only=OFF),
    "Gaming": _scene("Entertainment", "mdi:controller", 10, 4000, 1,
                     _changing([(150, 50, 255), (0, 200, 255), (255, 40, 160)], "rotate", 8, 3, 75, turns=True),
                     main_colour=_changing([(120, 80, 230), (40, 150, 230), (210, 70, 170)], "rotate", 24, 10, 20)),
    "Dinner": _scene("Entertainment", "mdi:silverware-fork-knife", 45, 2400, 3,
                     _changing([(255, 150, 60), (255, 115, 90), (255, 180, 100)], "rotate", 90, 75, 55)),
    "Party": _scene("Entertainment", "mdi:party-popper", 15, 3000, 1,
                    _changing(PARTY, "random", 1, 0.4, 100, turns=True),
                    main_colour=_changing(PARTY, "random", 2, 0.8, 50)),
    # Nature
    "Sunrise": _scene("Nature", "mdi:weather-sunset-up", 30, 2700, 10,
                      _changing([(255, 120, 70), (255, 160, 90), (255, 190, 120), (255, 140, 110)], "rotate", 60, 50, 70),
                      main_colour=_one((255, 170, 110), 35)),
    "Sunset glow": _scene("Nature", "mdi:weather-sunset", 25, 2400, 3,
                          _changing([(255, 94, 58), (255, 154, 68), (255, 70, 110), (170, 70, 200)], "rotate", 60, 50, 70),
                          main_colour=_changing([(255, 140, 90), (255, 170, 110), (255, 130, 130)], "rotate", 120, 100, 30)),
    "Ocean": _scene("Nature", "mdi:waves", 15, 4000, 3,
                    _changing([(0, 110, 230), (0, 190, 200), (40, 140, 255), (0, 160, 140)], "rotate", 20, 14, 65, turns=True,
                              breathe=(75, 12)),
                    main_colour=_changing([(70, 150, 230), (60, 190, 210), (100, 170, 255)], "rotate", 90, 80, 22)),
    "Aurora": _scene("Nature", "mdi:aurora", 6, 2700, 4,
                     _changing([(40, 255, 140), (0, 200, 255), (150, 70, 255), (200, 90, 230)], "random", 12, 8, 60, turns=True),
                     main_colour=_one((40, 160, 150), 12), white_only=OFF),
    "Fireplace": _scene("Nature", "mdi:fireplace", 10, 2000, 3,
                        _changing(FIRE, "random", 1.5, 1, 65, turns=True, flicker=(45, 100, "medium")),
                        main_colour=_one((255, 120, 40), 15), white_only=OFF),
    # Seasonal
    "Festive": _scene("Seasonal", "mdi:pine-tree-variant", 35, 2700, 2,
                      _changing([(220, 30, 45), (30, 170, 70), (255, 180, 60), (255, 215, 160)], "rotate", 5, 1.5, 85, turns=True),
                      main_colour=_one((255, 185, 90), 40)),
    "Halloween": _scene("Seasonal", "mdi:halloween", 6, 2200, 2,
                        _changing([(255, 110, 0), (130, 0, 220), (80, 220, 40)], "random", 3, 1, 70, turns=True,
                                  flicker=(30, 100, "medium")),
                        main_colour=_one((110, 40, 190), 12)),
}

# Daily plans: period = (trigger, time or None, offset minutes, scene name)
PLANS: dict[str, list[tuple[str, str | None, int, str]]] = {
    "Everyday": [("time", "06:30", 0, "Morning"), ("time", "09:00", 0, "Bright"), ("sunset", None, -30, "Golden hour"),
                 ("sunset", None, 60, "Relax"), ("time", "21:30", 0, "Evening"), ("time", "23:00", 0, "Night"),
                 ("time", "01:00", 0, "Night light")],
    "Living areas": [("time", "07:00", 0, "Morning"), ("time", "09:00", 0, "Bright"), ("sunset", None, -45, "Golden hour"),
                     ("sunset", None, 45, "Relax"), ("time", "22:30", 0, "Cosy"), ("time", "00:00", 0, "Night")],
    "Bedroom": [("time", "06:30", 0, "Wake up"), ("time", "07:30", 0, "Morning"), ("time", "09:00", 0, "Bright"),
                ("sunset", None, -30, "Golden hour"), ("sunset", None, 60, "Relax"), ("time", "21:30", 0, "Cosy"),
                ("time", "23:00", 0, "Night"), ("time", "00:30", 0, "Night light")],
    "Kitchen & bathroom": [("time", "06:00", 0, "Morning"), ("time", "08:30", 0, "Bright"), ("sunset", None, -30, "Golden hour"),
                           ("time", "21:30", 0, "Relax"), ("time", "23:30", 0, "Night"), ("time", "01:00", 0, "Night light")],
    "Study": [("time", "07:00", 0, "Morning"), ("time", "09:00", 0, "Focus"), ("sunset", None, -30, "Golden hour"),
              ("sunset", None, 90, "Relax"), ("time", "23:00", 0, "Evening")],
    "Kids' room": [("time", "06:45", 0, "Wake up"), ("time", "07:30", 0, "Morning"), ("time", "09:00", 0, "Bright"),
                   ("time", "17:30", 0, "Relax"), ("time", "19:00", 0, "Cosy"), ("time", "20:00", 0, "Night light")],
}

# Defaults that were dropped, renamed or merged in v4
RETIRED_SCENES = ["Forest"]
RETIRED_PLANS = {"Hallway & bathroom": "Everyday"}  # dropped plan -> where its rooms go
PLAN_RENAMES = {"Study & office": "Study"}
# Default favourites: a room's plan scenes in plan order; colour-capable rooms also get these.
FAVOURITE_COLOUR = ["Movie night", "Chill", "Dinner", "Party"]
PLAN_FADE = 60


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


COLOUR_FAVOURITES = FAVOURITE_COLOUR  # suggestions in colour rooms that have no favourites yet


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


def add_missing(data: dict[str, dict[str, Any]]) -> None:
    """Add the default scenes and plans a config doesn't have (fresh installs and very old stores)."""
    scenes = data["scenes"]
    for name, spec in SCENES.items():
        if find_default(scenes, name) is None:
            sid = _new_id()
            scenes[sid] = {"id": sid, "name": name}
            _set_scene(scenes[sid], spec, name)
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


def _ensure_plans(data: dict[str, dict[str, Any]], reset: bool) -> tuple[list[str], int]:
    """Add missing default plans (marked); with reset, put the existing ones back to their default periods too."""
    added, reset_n = [], 0
    for name, spec in PLANS.items():
        plan = find_default(data["schedules"], name)
        if plan is None:
            sid = _new_id()
            plan = data["schedules"][sid] = {"id": sid, "name": name, "enabled": True, "rooms": [],
                                             "periods": _periods(spec, data["scenes"]), "transition": PLAN_FADE}
            mark(plan, name)
            added.append(name)
        elif reset:
            plan["periods"] = _periods(spec, data["scenes"])
            plan["transition"] = PLAN_FADE
            plan["enabled"] = True
            mark(plan, name)
            reset_n += 1
    return added, reset_n


def default_favourites(data: dict[str, dict[str, Any]], room_id: str, colour: bool) -> list[str]:
    """A room's default favourites: its plan's scenes in plan order, plus the colour favourites in colour rooms."""
    plan = next((p for p in data["schedules"].values() if room_id in p.get("rooms", []) and p.get("enabled", True)), None)
    ids = [p["scene_id"] for p in (plan or {}).get("periods", []) if p.get("scene_id") in data["scenes"]]
    if colour:
        byn = _by_name(data["scenes"])
        ids += [byn[n.lower()]["id"] for n in FAVOURITE_COLOUR if n.lower() in byn]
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
            sid = _new_id()
            scene = scenes[sid] = {"id": sid, "name": name}
            out["scenes_added"].append(name)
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
