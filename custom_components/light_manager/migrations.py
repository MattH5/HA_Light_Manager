"""Config migrations: one pipeline for the stored config, saved items and imported files.

- `migrate_item(collection, item)`: brings one item to the current shape (idempotent). Used on every item when the
  store loads or a file is imported, and on each item the panel saves.
- `migrate_config(data, markers)`: every item, then whole-config fixes. With the store's markers (its config meta) it
  also runs the one-off steps and the default upgrades; an imported file (markers None) only gets the bookkeeping
  worked out if it has none.
- Default bookkeeping (`defaults.BOOKKEEPING`): seeded default scenes and plans carry `default` (the default's name),
  `default_version` (the DEFAULTS_VERSION whose values they hold) and `edited`. `carry_bookkeeping` keeps them on save
  and sets `edited` when the saved item differs from the stored one: for a scene, its look (`defaults._look`: every
  setting except name, icon, group, photo, all-rooms star, fade-in and colour-change fade); for a plan, its periods
  (trigger, time, offset, scene, in order). `edited` stays set until Restore defaults. `upgrade_defaults` updates
  only items with `default` set, not edited and an older `default_version`.
"""

from __future__ import annotations

import hashlib
import json
from typing import Any

from . import defaults
from .const import COLLECTIONS
from .defaults import BOOKKEEPING, DEFAULTS_VERSION, PLANS, RETIRED_SCENES, SCENES

# Fingerprints of earlier default looks (defaults v3-v8), to recognise copies the user never changed in stores from
# before the bookkeeping. name -> [(store versions below which it counts, fingerprint)]. Retired defaults count in
# any store. Built by `scene_fingerprint` / `plan_fingerprint` from the old specs (tests/legacy_defaults.py checks).
ANY_VERSION = 1000
SHARED_PLAN = "Kitchen & bathroom"
SPLIT_PLANS = ("Kitchen", "Bathroom")
LEGACY_SCENES: dict[str, list[tuple[int, str]]] = {
    "Wake up": [(7, "f5eae8174738222e"), (9, "f5eae8174738222e")],
    "Morning": [(7, "cc015999a5b20db2"), (9, "cc015999a5b20db2")],
    "Bright": [(4, "7d4fe3486198908d"), (7, "54cbdfaab4865854"), (9, "54cbdfaab4865854")],
    "Focus": [(7, "ee130173bfd2e7aa"), (9, "ee130173bfd2e7aa")],
    "Golden hour": [(7, "fbccc501a5a6bdbf"), (9, "298457980bd00e1d")],
    "Relax": [(7, "d7c9ab1ed638317f"), (9, "fef9dd465cc42955")],
    "Evening": [(4, "2772f3be03741db4"), (7, "11fbf54ba1df8016"), (9, "4f40ab0470106e7f")],
    "Cosy": [(4, "9621b5e9fdabf783"), (7, "0ac813708151e974"), (9, "44050670f31e63d4")],
    "Night": [(7, "8172d29b8de3e755"), (9, "256ded5d38154ddd")],
    "Night light": [(4, "6202c52c228ebfb8"), (7, "e3c58341eb1dc613"), (9, "967f5a116772c662")],
    "Chill": [(4, "9c24b542a5b856e9"), (7, "7e0540ab01c77698"), (8, "35b56af48303f5e2"), (9, "5626797761023d4b")],
    "Spa": [(4, "8429331a87810809"), (7, "5245c9ded8d2717f"), (9, "c8faf9a2c99863bf")],
    "Romantic": [(4, "1c0c79e120512767"), (7, "0640e0e78a155f22"), (8, "5eb1d7b60e2efa97"), (9, "88637565e415a576")],
    "Bedtime": [(4, "988c8121fdf5d085"), (7, "663d1cc803845532"), (8, "07528636109dc00a"), (9, "a4f41ed1ab3816a2")],
    "Movie night": [(4, "0230ecb67927423c"), (5, "95e8d2783f99d932"), (7, "4179376b40bcdc68"), (9, "06c6ffa4746a83cb")],
    "Gaming": [(4, "19a2a0b59b013059"), (7, "4600f0644a2c9b71"), (8, "8d3820280c3706f1"), (9, "d9d4c14ec68163c6")],
    "Dinner": [(4, "975107053000b0f3"), (7, "22ed1583559b6637"), (9, "a0c8e2e802f2ff47")],
    "Party": [(4, "c787dd7b1781c77b"), (7, "dc4283003295683c"), (8, "68c8594e55978a34"), (9, "7b1cbe876ea24014")],
    "Sunset glow": [(4, "1a9b2f7312514361"), (7, "d8ea7bb230eeaa5c"), (9, "0ce0cf5941b6a8bc")],
    "Ocean": [(4, "bc21af54d0f585b7"), (7, "6a5819afdede5273"), (9, "4f81c136081e3ed7")],
    "Aurora": [(4, "af03d3a9b9bb7b3b"), (7, "44e6f87bdccd53c9"), (9, "2bfa52f2c2486217")],
    "Forest": [(ANY_VERSION, "6454f39cf62f8c53")],
    "Fireplace": [(4, "936fec5c5a06e552"), (7, "11cc73094525bbb6"), (9, "71dff114f6f2149a")],
    "Festive": [(4, "2680efaf580aafe5"), (7, "b6e2a752504e116a"), (9, "7ec61c400d99fce0")],
    "Halloween": [(4, "b6232ad3bdcf1c84"), (7, "d11dd5390d623e49"), (8, "6525517cbff18e53"), (9, "f61077bba5fcc20a")],
    "Reading": [(7, "2836d31686d8a818"), (9, "2836d31686d8a818")],
    "Sunrise": [(7, "ead36fbe7ff76b91"), (9, "b2b41eb2d89726bc")],
}
LEGACY_PLANS: dict[str, list[tuple[int, str]]] = {
    "Everyday": [(7, "be0419d7b44ed230"), (9, "6946af9a30509f88")],
    "Living areas": [(7, "986f6afacb17e9bc"), (9, "a313a35b1c3f5845")],
    "Bedroom": [(7, "4bc049de55b346d4"), (9, "fec7ba59dce75c15")],
    "Kitchen & bathroom": [(7, "bda428108cc57763"), (9, "2525c2c73be3aa7d")],
    "Study": [(7, "64547794d125bbde"), (9, "29cec9379fec3b82")],
    "Kids' room": [(7, "1a37d0cc705d7c1f"), (9, "28d7c6775db927fd")],
}


def _canon(value: Any) -> Any:
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, dict):
        return {k: _canon(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_canon(v) for v in value]
    return value


def fingerprint(value: Any) -> str:
    return hashlib.sha1(json.dumps(_canon(value), sort_keys=True, separators=(",", ":")).encode()).hexdigest()[:16]


def scene_fingerprint(scene: dict[str, Any]) -> str:
    return fingerprint(defaults.scene_look(scene))


def plan_fingerprint(plan: dict[str, Any], scenes: dict[str, dict[str, Any]]) -> str:
    return fingerprint(defaults._describe(plan, scenes))


def _legacy(table: dict[str, list[tuple[int, str]]], name: str, version: int, print_: str) -> bool:
    return any(version < below and print_ == fp for below, fp in table.get(name, []))


# ---------------------------------------------------------------- items
def migrate_item(collection: str, item: dict[str, Any]) -> dict[str, Any]:
    """Bring one item to the current shape, in place (returns it). Safe to run any number of times."""
    if collection == "scenes":
        item.pop("light_overrides", None)  # per-light adjustments were removed (scenes stay room-agnostic)
        defaults.migrate_breathe(item)  # the old Breathe pattern -> All together + the Breathe option
        defaults.flicker_or_breathe(item)
    elif collection == "rooms":
        # Room favourites: stars (favorites_add), hides of all-rooms favourites (favorites_hide) and an order
        # (favorites_order). The old room.favorites becomes adds + order.
        if "favorites" in item:
            old = [sid for sid in item.pop("favorites") or [] if isinstance(sid, str)]
            item.setdefault("favorites_add", old)
            item.setdefault("favorites_order", list(old))
        defaults.migrate_room_brightness(item)  # day/night adjustments replace the multipliers
    elif collection == "schedules":
        item.pop("auto_apply", None)  # plans always update lights that are on
    return item


def _scene_changed(new: dict[str, Any], old: dict[str, Any]) -> bool:
    return defaults._look(new) != defaults._look(old)


def _period_key(plan: dict[str, Any]) -> list[tuple[Any, ...]]:
    out = []
    for p in plan.get("periods") or []:
        trigger = p.get("trigger", "time")
        out.append((trigger, p.get("time") if trigger == "time" else None, int(p.get("offset") or 0), p.get("scene_id")))
    return out


def carry_bookkeeping(collection: str, item: dict[str, Any], stored: dict[str, Any] | None) -> None:
    """On save: the bookkeeping comes from the stored item, never from the panel; `edited` is set when the item's
    look (scene) or periods (plan) changed."""
    for key in BOOKKEEPING:
        item.pop(key, None)
    if collection not in ("scenes", "schedules") or not stored or not stored.get("default"):
        return
    changed = _scene_changed(item, stored) if collection == "scenes" else _period_key(item) != _period_key(stored)
    item.update({"default": stored["default"], "default_version": stored.get("default_version"),
                 "edited": bool(stored.get("edited") or changed)})


# ---------------------------------------------------------------- defaults bookkeeping
def has_bookkeeping(data: dict[str, dict[str, Any]]) -> bool:
    return any("default" in item for c in ("scenes", "schedules") for item in data[c].values())


def mark_defaults(data: dict[str, dict[str, Any]], version: int) -> None:
    """Work out the bookkeeping for a config that has none: a scene or plan with a default's name is that default;
    it's unedited if it equals the current default (or, in a store at an older `version`, an earlier default)."""
    scenes = data["scenes"]
    for name in (*SCENES, *RETIRED_SCENES):
        if version < 9 and name == "Listening":
            continue  # user-created before this default existed
        scene = defaults._by_name(scenes).get(name.lower())
        if scene is None or scene.get("default"):
            continue
        if name in SCENES and defaults._is_default(scene, SCENES[name]):
            defaults.mark(scene, name)
        elif _legacy(LEGACY_SCENES, name, version, scene_fingerprint(scene)):
            defaults.mark(scene, name, min(version, DEFAULTS_VERSION - 1))
        else:
            defaults.mark(scene, name, min(version, DEFAULTS_VERSION), edited=True)
    for name, spec in PLANS.items():
        if version < 9 and name in SPLIT_PLANS:
            continue
        plan = defaults._by_name(data["schedules"]).get(name.lower())
        if plan is None or plan.get("default"):
            continue
        if defaults._describe(plan, scenes) == spec:
            defaults.mark(plan, name)
        elif _legacy(LEGACY_PLANS, name, version, plan_fingerprint(plan, scenes)):
            defaults.mark(plan, name, min(version, DEFAULTS_VERSION - 1))
        else:
            defaults.mark(plan, name, min(version, DEFAULTS_VERSION), edited=True)


def upgrade_defaults(data: dict[str, dict[str, Any]]) -> dict[str, list[str]]:
    """Unedited default scenes and plans holding older values get the current ones (ids, names, photos, stars and
    plan rooms kept). Returns the names updated."""
    out: dict[str, list[str]] = {"scenes": [], "plans": []}
    for scene in data["scenes"].values():
        name = scene.get("default")
        if name in SCENES and not scene.get("edited") and (scene.get("default_version") or 0) < DEFAULTS_VERSION:
            defaults._set_scene(scene, SCENES[name], name, keep_favourite=True)
            out["scenes"].append(name)
    for plan in data["schedules"].values():
        name = plan.get("default")
        if name in PLANS and not plan.get("edited") and (plan.get("default_version") or 0) < DEFAULTS_VERSION:
            periods = defaults.complete_periods(name, data["scenes"])
            if not periods:
                continue
            plan["periods"] = periods
            defaults.mark(plan, name)
            out["plans"].append(name)
    return out


def _split_room_plans(data: dict[str, dict[str, Any]], version: int) -> None:
    """Reuse only an unused, unchanged shared plan. Never guess a room's purpose."""
    scenes, plans = data["scenes"], data["schedules"]
    old = defaults.find_default(plans, SHARED_PLAN)
    if (old and old.get("name") == SHARED_PLAN and not old.get("rooms") and old.get("enabled", True)
            and not old.get("edited") and old.get("transition", defaults.PLAN_FADE) == defaults.PLAN_FADE
            and defaults.find_default(plans, "Kitchen") is None and "kitchen" not in defaults._by_name(plans)
            and (old.get("default") == SHARED_PLAN or _legacy(LEGACY_PLANS, SHARED_PLAN, version, plan_fingerprint(old, scenes)))):
        periods = defaults.complete_periods("Kitchen", scenes)
        if periods:
            old.update(name="Kitchen", periods=periods)
            defaults.mark(old, "Kitchen")
    defaults._ensure_plans(data, reset=False, only=SPLIT_PLANS)


# ---------------------------------------------------------------- whole config
def _drop_dangling_favourites(data: dict[str, dict[str, Any]]) -> None:
    for room in data["rooms"].values():
        for key in ("favorites_add", "favorites_hide", "favorites_order"):
            if key in room:
                room[key] = [sid for sid in room[key] or [] if sid in data["scenes"] or str(sid).startswith("entity:")]


def _step_transition(data: dict[str, dict[str, Any]]) -> None:
    """The fade between colour changes is per part (step_transition); scene.transition is the fade-in only."""
    for scene in data["scenes"].values():
        if scene.get("transition") in (None, ""):
            continue
        if scene.get("type") == "dynamic" and "step_transition" not in scene:
            scene["step_transition"] = scene["transition"]
        accent = scene.get("accent")
        if isinstance(accent, dict) and accent.get("type") == "dynamic" and "step_transition" not in accent:
            accent["step_transition"] = scene["transition"]


def migrate_config(data: dict[str, dict[str, Any]], markers: dict[str, Any] | None = None) -> None:
    """Bring a whole config up to date, in place. `markers` is the store's config meta (one-off steps and default
    upgrades run once and are recorded there); None for an imported file or the undo copy."""
    for c in COLLECTIONS:
        data.setdefault(c, {})
        for item in data[c].values():
            if isinstance(item, dict):
                migrate_item(c, item)
    _drop_dangling_favourites(data)
    if markers is None:
        if not has_bookkeeping(data):
            mark_defaults(data, DEFAULTS_VERSION)
        return
    version = markers.get("defaults_version", 1)
    if not markers.get("default_flags"):
        mark_defaults(data, version)
        markers["default_flags"] = True
    if version < 4:
        defaults.add_missing(data)  # stores from before v4 get the defaults they lack
    if version < 9:
        defaults.add_scene(data["scenes"], "Listening")
        _split_room_plans(data, version)
    if version < DEFAULTS_VERSION:
        upgrade_defaults(data)
        markers["defaults_version"] = DEFAULTS_VERSION
    if not markers.get("step_transition"):
        _step_transition(data)
        markers["step_transition"] = True


def fresh_config() -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    """A new install: the current default scenes and plans, marked, and the markers saying every step is done."""
    data: dict[str, dict[str, Any]] = {c: {} for c in COLLECTIONS}
    defaults.add_missing(data)
    return data, {"defaults_version": DEFAULTS_VERSION, "default_flags": True, "step_transition": True}
