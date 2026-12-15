"""The engine's pure functions (light_logic) and the Sender, tested directly."""

import time

import pytest
from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import Context, HomeAssistant

from custom_components.light_manager import light_logic as L
from custom_components.light_manager.engine_shared import EXPECT_SETTLE, GRACE_SECONDS, ROLE_ACCENT, ROLE_MAIN, ROLE_MAIN_COLOUR
from custom_components.light_manager.sender import Sender

RGB = {"color_temp", "xy"}
WHITE = {"color_temp"}


# ---------------------------------------------------------------- brightness pipeline
@pytest.mark.parametrize(("elev", "w"), [(None, 0), (10, 0), (0, 0), (-3, 0.5), (-6, 1), (-20, 1)])
def test_night_weight(elev, w):
    assert L.night_weight(elev) == pytest.approx(w)


def test_room_adjust_blend_and_laziness():
    calls = []

    def elev():
        calls.append(1)
        return -3

    assert L.room_adjust({"adjust_day": 10, "adjust_night": 10}, elev) == 10 and not calls  # same: sun not needed
    assert L.room_adjust({"adjust_day": 0, "adjust_night": -20}, elev) == -10 and calls
    assert L.room_adjust({"adjust_day": 90, "adjust_night": -90}, lambda: 10) == 50  # clamped to +-50
    assert L.room_adjust({"adjust_day": "x"}, elev) == 0
    assert L.room_adjust({}, elev) == 0


def test_trim_and_level():
    room = {"light_trims": {"light.a": 50, "light.b": 400, "light.c": "?"}}
    assert [L.light_trim(room, e) for e in ("light.a", "light.b", "light.c", "light.d")] == [0.5, 1.5, 1.0, 1.0]
    assert L.level(60, 10) == 70
    assert L.level(60, 10, trim=0.5) == 35
    assert L.level(80, 0, scale=0.5) == 40
    assert L.level(5, -50) == 1 and L.level(100, 50, trim=1.5) == 100  # never off, never over


# ---------------------------------------------------------------- scene parts
SCENE = {"id": "s", "transition": 2, "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2700,
         "accent": {"type": "static", "brightness": 60, "color_mode": "rgb", "rgb_color": [255, 0, 0]},
         "main_colour": {"type": "static", "brightness": 20, "color_mode": "rgb", "rgb_color": [0, 0, 255]}}


def test_scene_part_and_roles():
    assert L.scene_part(SCENE, ROLE_MAIN) is SCENE
    assert L.scene_part(SCENE, ROLE_ACCENT) == {"id": "s", "transition": 2, **SCENE["accent"]}
    assert L.scene_part(SCENE, ROLE_MAIN_COLOUR)["rgb_color"] == [0, 0, 255]
    plain = {"id": "p", "brightness": 50}
    assert L.scene_part(plain, ROLE_ACCENT) is plain  # no accent part: accent lights use main
    assert L.light_role({"roles": {"light.a": "main"}}, "light.a", True) == ROLE_MAIN
    assert L.light_role({}, "light.a", True) == ROLE_ACCENT and L.light_role({}, "light.w", False) == ROLE_MAIN
    assert L.part_role(ROLE_MAIN, SCENE, True) == ROLE_MAIN_COLOUR
    assert L.part_role(ROLE_MAIN, SCENE, False) == ROLE_MAIN  # white-only main keeps the white main
    assert L.part_role(ROLE_ACCENT, SCENE, True) == ROLE_ACCENT
    no_accent = {k: v for k, v in SCENE.items() if k != "accent"}
    assert L.part_role(ROLE_ACCENT, no_accent, True) == ROLE_MAIN_COLOUR  # follows main_colour
    assert L.part_role(ROLE_MAIN, plain, True) == ROLE_MAIN and L.part_role(ROLE_MAIN, None, True) == ROLE_MAIN


def test_white_only_and_static_base():
    off = {**SCENE, "white_only": {"mode": "off"}}
    dim = {**SCENE, "white_only": {"mode": "dim", "brightness": 7}}
    assert L.white_only(off, ROLE_MAIN, False) == {"mode": "off"}
    assert L.white_only(off, ROLE_MAIN, True) is None and L.white_only(off, ROLE_ACCENT, False) is None
    assert L.white_only({**SCENE, "white_only": {"mode": "same"}}, ROLE_MAIN, False) is None
    assert L.static_base(off, ROLE_MAIN, False) is None
    assert L.static_base(dim, ROLE_MAIN, False) == 7
    assert L.static_base({**SCENE, "white_only": {"mode": "dim"}}, ROLE_MAIN, False) == 40  # no level: the part's
    assert L.static_base(SCENE, ROLE_ACCENT, True) == 60 and L.static_base({"id": "x"}, ROLE_MAIN, False) == 100


# ---------------------------------------------------------------- command parameters
def test_light_params():
    assert L.light_params(RGB, None, 50) == {}
    assert L.light_params(WHITE, SCENE, 40, kelvin_range=(3000, 6500)) == {"brightness_pct": 40, "color_temp_kelvin": 3000}
    assert L.light_params(set(), SCENE, 40) == {"brightness_pct": 40}  # unknown modes: brightness only
    assert L.light_params({"onoff"}, SCENE, 40) == {}
    assert L.light_params(RGB, SCENE["accent"], 60) == {"brightness_pct": 60, "rgb_color": [255, 0, 0]}
    assert L.light_params(WHITE, SCENE["accent"], 60) == {"brightness_pct": 60}  # can't do the colour
    dyn = {"type": "dynamic", "palette": [[1, 1, 1], [2, 2, 2]], "effect": "rotate", "color_temp_kelvin": 2200}
    assert L.light_params(RGB, dyn, None, 3)["rgb_color"] == [2, 2, 2]
    assert L.light_params(RGB, {**dyn, "effect": "together"}, None, 3)["rgb_color"] == [1, 1, 1]
    assert L.light_params(WHITE, dyn, 30) == {"brightness_pct": 30, "color_temp_kelvin": 2200}
    assert L.clamp_kelvin(1800, 2000, 6500) == 2000 and L.clamp_kelvin(9000, None, 6500) == 6500


def test_expectation_buckets_targets():
    exp = L.expectation({"brightness_pct": 40, "rgb_color": [1, 2, 3]}, 2, 100.0)
    assert exp == {"fade_end": 102, "settle": 102 + EXPECT_SETTLE, "until": 102 + GRACE_SECONDS, "bri": 40, "kelvin": None,
                   "rgb": [1, 2, 3]}
    assert L.expectation(None, None, 0) == {"fade_end": 0, "settle": EXPECT_SETTLE, "until": GRACE_SECONDS, "off": True}
    b = L.buckets([("light.a", {"x": 1, "y": 2}), ("light.b", {"x": 3}), ("light.c", {"y": 2, "x": 1})])
    assert b == [({"x": 1, "y": 2}, ["light.a", "light.c"]), ({"x": 3}, ["light.b"])]
    groups = [("light.g3", frozenset({"light.a", "light.b", "light.c"})), ("light.g2", frozenset({"light.d", "light.e"}))]
    assert L.targets(["light.a", "light.b", "light.c", "light.d"], groups) == ["light.g3", "light.d"]
    assert L.targets(["light.b", "light.a"], groups) == ["light.a", "light.b"]


# ---------------------------------------------------------------- Sender
async def test_sender_contexts_and_expectations(hass: HomeAssistant):
    s = Sender(hass, keep=3)
    ctxs = [s.ctx() for _ in range(4)]
    assert not s.is_ours(ctxs[0]) and all(s.is_ours(c) for c in ctxs[1:])  # only the last 3 kept
    assert s.is_ours(Context(parent_id=ctxs[3].id)) and not s.is_ours(Context())
    s.expect_set("light.a", {"brightness_pct": 30}, 1)
    s.expect_set("light.b", None, 0)
    assert s.level == {"light.a": 30} and s.expect["light.b"]["off"] is True
    assert s.expect["light.a"]["until"] == pytest.approx(time.monotonic() + 1 + GRACE_SECONDS, abs=0.5)
    s.expect_any("light.c", -1)  # already over
    s.prune({"light.b"})
    assert set(s.expect) == {"light.a", "light.b"} and s.level == {}  # a's expectation is still running


async def test_sender_batches_and_uses_groups(hass: HomeAssistant):
    on = async_mock_service(hass, "light", "turn_on")
    off = async_mock_service(hass, "light", "turn_off")
    hass.states.async_set("light.grp", "on", {"entity_id": ["light.a", "light.b"]})
    hass.states.async_set("light.dead", "unavailable", {"entity_id": ["light.a", "light.c"]})
    s = Sender(hass)
    ctx = s.ctx()
    await s.send_on([("light.a", {"brightness_pct": 50}), ("light.b", {"brightness_pct": 50}),
                     ("light.c", {"brightness_pct": 20})], 3, ctx)
    await s.send_off(["light.a", "light.b"], None, ctx)
    await s.send_off([], None, ctx)
    await hass.async_block_till_done()
    assert sorted((c.data["entity_id"], c.data["brightness_pct"], c.data["transition"]) for c in on) == [
        (["light.c"], 20, 3), (["light.grp"], 50, 3)]
    assert len(off) == 1 and off[0].data == {"entity_id": ["light.grp"]} and off[0].context is ctx
