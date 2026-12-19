"""Network health for changing scenes: measuring, deciding, throttling only on trouble, scene flags, Repairs."""

from dataclasses import replace
from types import SimpleNamespace
from unittest.mock import patch

import pytest

from datetime import timedelta

from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import issue_registry as ir
from homeassistant.util import dt as dt_util

from custom_components.light_manager import network_health as nh
from custom_components.light_manager.const import DOMAIN
from custom_components.light_manager.engine_health import issue_id
from custom_components.light_manager.system_health import summary

from .test_engine import COLOR, add, by_light, ents, setup

KEY = ("room", "scene")


def _feed(m: nh.HealthMonitor, nid: str, t0: float, seconds: int, per_s: int, delay: float, key=KEY,
          dynamic=True, miss_every: int = 0) -> float:
    """per_s commands a second for `seconds`, each confirmed after `delay` (or missed every n-th)."""
    i = 0
    for s in range(seconds):
        for k in range(per_s):
            t = t0 + s + k / per_s
            e = f"light.l{i % 40}"
            m.sent(nid, t, key if dynamic else None, [e])
            m.expect(e, nid, t, t + 6, dynamic)
            if miss_every and i % miss_every == 0:
                m.pending.pop(e)
                m.net(nid).waiting.pop(e, None)
                m.net(nid).misses.append((t + 6,))
            else:
                m.report(e, t + delay)
            i += 1
    return t0 + seconds


# ---------------------------------------------------------------- pure functions
def test_classify_states():
    base = {"confirmed": 30, "median": 0.2, "p90": 0.3, "tracked": 30, "unconfirmed": 0.0, "calls": 30,
            "call_median": 0.1, "errors": 0, "rate_limits": 0, "dropouts": 0}
    assert nh.classify(base, 0.2, 0.1) == (nh.HEALTHY, [])
    assert nh.classify({**base, "median": 1.5}, 0.2, 0.1)[0] == nh.STRAINED  # well above the baseline
    assert nh.classify({**base, "median": 0.5}, 0.2, 0.1)[0] == nh.HEALTHY  # a bit slower is fine
    assert nh.classify({**base, "unconfirmed": 0.06}, 0.2, 0.1) == (nh.STRAINED, ["unconfirmed"])
    assert nh.classify({**base, "rate_limits": 1, "errors": 1}, 0.2, 0.1) == (nh.STRAINED, ["rate_limit"])
    assert nh.classify({**base, "tracked": 20, "unconfirmed": 0.25}, 0.2, 0.1) == (nh.OVERLOADED, ["unconfirmed"])
    assert nh.classify({**base, "tracked": 20, "unconfirmed": 0.24}, 0.2, 0.1)[0] == nh.STRAINED
    assert nh.classify({**base, "unconfirmed": 0.3}, 0.2, 0.1) == (nh.OVERLOADED, ["unconfirmed"])
    assert nh.classify({**base, "errors": 5}, 0.2, 0.1)[0] == nh.OVERLOADED
    assert nh.classify({**base, "dropouts": 2}, 0.2, 0.1)[0] == nh.OVERLOADED
    assert nh.classify({**base, "call_median": 2.0}, 0.2, 0.1) == (nh.STRAINED, ["call_time"])  # Hue retries 429s
    # too few samples decide nothing
    assert nh.classify({**base, "confirmed": 2, "median": 5, "p90": 5, "tracked": 4, "unconfirmed": 0.5}, 0.2, 0.1)[0] == nh.HEALTHY


def test_error_kinds():
    assert nh.error_kind("Request failed: 25 requests to the bridge failed, its probably overloaded. Giving up.") == "rate_limit"
    assert nh.error_kind("Failed to send request: device did not respond") == "delivery"
    assert nh.error_kind("Failed to send request: <Status.MAC_NO_ACK: 233>") == "delivery"
    assert nh.error_kind("Something else") == "other"


def test_throttle_starts_recovers_and_backs_off():
    th, ev = nh.next_throttle(None, nh.HEALTHY, 10, True, 0, -1e9)
    assert th is None and ev is None  # healthy: never capped
    th, ev = nh.next_throttle(None, nh.STRAINED, 10, False, 0, -1e9)
    assert th is None  # nothing changing to slow down
    th, ev = nh.next_throttle(None, nh.STRAINED, 10, True, 0, -1e9)
    assert ev == "start" and th["rate"] == 7.0 and th["onset"] == 10
    th, _ = nh.next_throttle(th, nh.STRAINED, 7, True, 10, 0)
    assert th["rate"] == 7.0  # not yet: at most every 20 s
    th, _ = nh.next_throttle(th, nh.OVERLOADED, 7, True, 20, 0)
    assert th["rate"] == 3.5
    th, _ = nh.next_throttle(th, nh.HEALTHY, 3.5, True, 30, 30)
    rates = []
    t = 30
    while th:
        t += 60
        th, ev = nh.next_throttle(th, nh.HEALTHY, 3.5, True, t, t)  # still busy queue: recovers step by step
        rates.append(th["rate"] if th else ev)
    assert rates[0] == 3.5 * 1.1 and rates[-1] == "stop" and len(rates) > 5
    # strain while recovering backs off at once
    th, _ = nh.next_throttle(None, nh.STRAINED, 10, True, 0, -1e9)
    th, _ = nh.next_throttle(th, nh.HEALTHY, 10, True, 10, 10)
    th, _ = nh.next_throttle(th, nh.STRAINED, 10, True, 11, 11)
    assert th["rate"] == 7.0 * 0.7
    # healthy for a minute with nothing waiting: lifted
    th, _ = nh.next_throttle(th, nh.HEALTHY, 1, True, 20, 0)
    th, ev = nh.next_throttle(th, nh.HEALTHY, 1, True, 80, 0)
    assert th is None and ev == "stop"


def test_scene_rate_estimate_and_suggestions():
    assert nh.part_rate(6, flicker_speed="medium") == 4.0
    assert nh.part_rate(4, 4, interval=2, effect="rotate") == 2.0
    assert nh.part_rate(4, 4, interval=2, effect="together") == 0.5  # one group call per step
    assert nh.part_rate(4, 4, interval=2, effect="together", timing="turns") == 2.0
    assert nh.part_rate(4, 0, breathe_period=10) == 0.2 and nh.part_rate(4, 0, breathe_period=10, timing="turns") == 0.8
    est = nh.estimate_scene({
        "accent": {"lights": 6, "colour_lights": 6, "interval": 2, "effect": "random", "timing": "sync",
                   "breathe_period": None, "flicker_speed": None},
        "main": {"lights": 5, "colour_lights": 0, "interval": None, "effect": "rotate", "timing": "sync",
                 "breathe_period": None, "flicker_speed": "fast"},
    })
    assert est["rate"] == round(3 + 5 / 0.8, 2)
    codes = {(s["code"], s["role"]) for s in est["suggestions"]}
    assert codes == {("together", "accent"), ("longer_interval", "accent"), ("flicker_fewer_lights", "main"),
                     ("flicker_slower", "main")}
    assert next(s for s in est["suggestions"] if s["code"] == "longer_interval")["interval"] == 4


# ---------------------------------------------------------------- the tracker with fake time
def test_healthy_network_never_capped_and_baseline_learned():
    m = nh.HealthMonitor()
    t = _feed(m, "zha:1", 0, 60, 2, 0.2, dynamic=False)  # ordinary commands: the baseline
    assert nh._median(m.net("zha:1").base_delay) == pytest.approx(0.2)
    t = _feed(m, "zha:1", t + 100, 60, 20, 0.25)  # a busy changing scene, still on time
    m.tick(t, 1e9)
    assert m.net("zha:1").state == nh.HEALTHY and not m.throttled("zha:1")
    assert m.networks()[0]["typical_ms"] == 200 and m.networks()[0]["rate"] > 4


def test_strain_throttles_then_recovers():
    m = nh.HealthMonitor()
    t = _feed(m, "hue:a", 0, 60, 1, 0.1, dynamic=False)
    t = _feed(m, "hue:a", t + 100, 60, 10, 1.5)  # late reports while a scene runs
    events = m.tick(t, 1e9)
    net = m.net("hue:a")
    assert net.state == nh.STRAINED and ("throttle_start", "hue:a") in events
    assert net.throttle["rate"] == 7.0  # 70% of the 10/s it handled
    assert m.saved["hue:a"]["rate"] == 7.0 and m.saved["hue:a"]["date"]
    view = m.networks()[0]
    assert view["throttled"] and view["throttled_since"] and view["current_ms"] == 1500 and view["typical_ms"] == 100
    # the other network is untouched
    assert not m.throttled("hue:b")
    # back on time: +10% a minute, then lifted
    stopped = False
    for _ in range(40):
        t = _feed(m, "hue:a", t, 10, 5, 0.1)
        m.backlog("hue:a", t)  # steps still waiting each time
        if ("throttle_stop", "hue:a") in m.tick(t, 1e9 + t):
            stopped = True
            break
    assert stopped and not m.throttled("hue:a")


def test_missed_confirmations_and_silent_lights():
    m = nh.HealthMonitor()
    for i in range(nh.SILENT_MISSES):
        m.sent("mqtt:1", i * 10, KEY, ["light.quiet"])
        m.expect("light.quiet", "mqtt:1", i * 10, i * 10 + 6, True)
        m.tick(i * 10 + 7, 1e9)
    assert len(m.net("mqtt:1").misses) == nh.SILENT_MISSES
    m.expect("light.quiet", "mqtt:1", 100, 106, True)
    assert "light.quiet" not in m.pending  # never reports: not counted any more
    # an older command still waiting keeps its place (its delay is what gets measured)
    m.expect("light.x", "mqtt:1", 200, 206, True)
    m.expect("light.x", "mqtt:1", 201, 207, True)
    m.report("light.x", 202.5)
    assert m.net("mqtt:1").confirms[-1][1] == 2.5


def test_overloaded_by_misses_errors_and_dropouts():
    m = nh.HealthMonitor()
    t = _feed(m, "zha:1", 0, 60, 2, 0.2, miss_every=3)
    m.tick(t, 1e9)
    assert m.net("zha:1").state == nh.OVERLOADED and "unconfirmed" in m.net("zha:1").reasons
    m2 = nh.HealthMonitor()
    m2.set_networks({"light.a": "zha:1"}, {"light.a": "dev_a"}, {"dev_a": "zha:1", "dev_s": "zha:1", "dev_t": "zha:1"},
                    {"zha:1": ("Zigbee (ZHA)", "zha")})
    m2.sent("zha:1", 100, KEY, ["light.a"])
    m2.dropout("dev_a", 101)  # the scene's own bulb: not "another device"
    m2.dropout("dev_s", 102)
    m2.dropout("dev_t", 103)
    m2.dropout("dev_unknown", 103)
    m2.tick(104, 1e9)
    assert m2.net("zha:1").state == nh.OVERLOADED and m2.net("zha:1").reasons == ["dropouts"]
    m3 = nh.HealthMonitor()
    for i in range(5):
        m3.call_started("hue:a")
        m3.call_done("hue:a", 10 + i, 0.2, "rate_limit", True)
    m3.sent("hue:a", 14, KEY)
    m3.tick(15, 1e9)
    assert m3.net("hue:a").state == nh.OVERLOADED


def test_scene_flags_credited_and_faded():
    m = nh.HealthMonitor()
    m.describe = lambda room, scene: {"scene": scene.title(), "room": room.title(), "lights": 6}
    t = _feed(m, "hue:a", 0, 60, 1, 0.1, dynamic=False)
    t0 = t + 100
    t = _feed(m, "hue:a", t0, 60, 8, 1.5, key=("lounge", "party"))
    _feed(m, "hue:a", t0, 60, 3, 1.5, key=("hall", "aurora"))
    _feed(m, "hue:a", t0, 60, 1, 1.5, key=("den", "candles"))
    m.tick(t, 1e9)
    flags = {f["scene_id"]: f for f in m.scene_flags()}
    assert set(flags) == {"party", "aurora"}  # the top one, and the second with at least a quarter
    assert flags["party"]["network_name"] == "hue:a" and flags["party"]["lights"] == 6 and flags["party"]["rate"] > 1
    assert flags["party"]["scene_name"] == "Party" and flags["party"]["date"]
    assert m.flagged_names("hue:a") == ["Party", "Aurora"]
    # the scene runs cleanly for half an hour: its flag goes
    m.net("hue:a").throttle = None
    for _ in range(int(nh.FLAG_CLEAN / nh.TICK) + 60):  # (the strain fades out of the window first)
        t = _feed(m, "hue:a", t, 10, 1, 0.1, key=("lounge", "party"))
        m.tick(t, 1e9 + t)
    assert "party" not in {f["scene_id"] for f in m.scene_flags()}
    assert "aurora" in {f["scene_id"] for f in m.scene_flags()}  # not run since: kept
    saved = nh.HealthMonitor(m.export())
    assert saved.scene_flags() and saved.saved["hue:a"]["delay"]


def test_repairs_issue_events_after_ten_minutes():
    m = nh.HealthMonitor()
    t = 0.0
    seen = []
    while t < nh.REPAIR_AFTER + 30:
        t = _feed(m, "zha:1", t, 10, 2, 0.2, miss_every=2)
        seen += m.tick(t, 1e9 + t)
    assert ("issue_create", "zha:1") in seen and seen.count(("issue_create", "zha:1")) == 1
    seen = []
    for _ in range(10):
        t = _feed(m, "zha:1", t, 10, 2, 0.2)
        seen += m.tick(t, 1e9 + t)
    assert ("issue_clear", "zha:1") in seen


def test_system_health_summary():
    assert summary([]) == "no lights yet"
    line = summary([{"name": "Hue: Upstairs", "state": "strained", "typical_ms": 90, "throttled_since": "2026-12-12T20:00:00+00:00"},
                    {"name": "Zigbee (ZHA)", "state": "healthy", "typical_ms": None, "throttled_since": None}])
    assert line == "Hue: Upstairs: strained, typical 90 ms, changing scenes slowed since 2026-12-12T20:00:00+00:00; Zigbee (ZHA): healthy"


# ---------------------------------------------------------------- in the engine
async def _dyn_room(hass, data):
    for e in ("light.a", "light.b"):
        hass.states.async_set(e, "off", COLOR)
    calls = async_mock_service(hass, "light", "turn_on")
    async_mock_service(hass, "light", "turn_off")
    scene = await add(data, "scenes", {"name": "D", "type": "dynamic", "brightness": 60, "palette": [[255, 0, 0], [0, 0, 255]],
                                       "effect": "rotate", "interval": 10, "transition": 2})
    plain = await add(data, "scenes", {"name": "P", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "R", "lights": ["light.a", "light.b"]})
    await data.engine.async_apply_scene(room["id"], scene["id"])
    await hass.async_block_till_done()
    ctx = data.engine._ctx()
    hass.states.async_set("light.a", "on", {**COLOR, "color_mode": "xy", "hs_color": [0, 100], "brightness": 153}, context=ctx)
    hass.states.async_set("light.b", "on", {**COLOR, "color_mode": "xy", "hs_color": [240, 100], "brightness": 153}, context=ctx)
    await hass.async_block_till_done()
    calls.clear()
    return calls, scene, plain, room


def _throttle(eng, rate=1.0):
    eng.health.net(nh.OTHER).throttle = {"since": 0, "rate": rate, "onset": 5, "changed": 0, "healthy": False}


async def test_steps_tracked_and_sent_at_once_when_healthy(hass: HomeAssistant):
    data = await setup(hass)
    calls, scene, _, room = await _dyn_room(hass, data)
    eng = data.engine
    assert eng.health.net(nh.OTHER).confirms  # the scene apply was confirmed by the lights' reports
    await eng._dynamic_step(room["id"], scene["id"], "accent")
    await hass.async_block_till_done()
    assert by_light(calls).keys() == {"light.a", "light.b"} and not eng.sender.waiting(nh.OTHER)
    net = eng.health.net(nh.OTHER)
    assert net.calls and net.inflight == 0 and net.last_dynamic > 0 and set(eng.health.pending) == {"light.a", "light.b"}
    status = eng.status()
    assert status["networks"][0]["id"] == nh.OTHER and status["scene_flags"] == []
    assert status["rooms"][room["id"]]["dyn_load"] == 0.2  # two lights, a colour each every 10 s


async def test_call_errors_recorded(hass: HomeAssistant):
    data = await setup(hass)
    _, scene, _, room = await _dyn_room(hass, data)
    eng = data.engine

    async def busy(call):
        raise HomeAssistantError("Request failed: 25 requests to the bridge failed, its probably overloaded. Giving up.")

    hass.services.async_register("light", "turn_on", busy)
    await eng._dynamic_step(room["id"], scene["id"], "accent")
    await hass.async_block_till_done()
    assert [k for _, _, k in eng.health.net(nh.OTHER).calls][-1] == "rate_limit"


async def test_throttled_newest_look_only_and_user_actions_never_wait(hass: HomeAssistant):
    data = await setup(hass)
    calls, scene, plain, room = await _dyn_room(hass, data)
    eng = data.engine
    _throttle(eng)
    await eng._dynamic_step(room["id"], scene["id"], "accent")
    first = dict(eng.sender._slots[nh.OTHER])
    await eng._dynamic_step(room["id"], scene["id"], "accent")  # replaces the waiting steps
    await hass.async_block_till_done()
    assert not calls and eng.sender.waiting(nh.OTHER) == 2
    newest = {e: p for e, (p, _, _) in eng.sender._slots[nh.OTHER].items()}
    assert newest != {e: p for e, (p, _, _) in first.items()}
    eng.health.pending.clear()
    eng.health.net(nh.OTHER).waiting.clear()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=0.1))
    await hass.async_block_till_done()
    assert len(calls) == 1  # one call per 1/rate
    eng.health.pending.clear()
    eng.health.net(nh.OTHER).waiting.clear()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=1.5))  # the next one, a second later
    await hass.async_block_till_done()
    assert len(calls) == 2 and {e: d["rgb_color"] for e, d in by_light(calls).items()} == {
        e: p["rgb_color"] for e, p in newest.items()}  # only the newest looks went out
    calls.clear()
    # a scene apply goes out at once, and the light's waiting step is dropped
    await eng.async_apply_scene(room["id"], plain["id"])
    await hass.async_block_till_done()
    assert by_light(calls).keys() == {"light.a", "light.b"} and "rgb_color" not in calls[0].data
    assert not eng.sender.waiting(nh.OTHER)


async def test_held_step_rechecked_at_send_time(hass: HomeAssistant):
    data = await setup(hass)
    calls, scene, _, room = await _dyn_room(hass, data)
    eng = data.engine
    _throttle(eng)
    eng.health.pending.clear()
    eng.health.net(nh.OTHER).waiting.clear()
    # the light was changed by hand meanwhile: its held step is dropped; the other goes out
    await eng._dynamic_step(room["id"], scene["id"], "accent")
    eng.external.add("light.a")
    eng.sender.drain(nh.OTHER)
    await hass.async_block_till_done()
    assert [ents(c) for c in calls] == [["light.b"]]
    calls.clear()
    eng.external.discard("light.a")
    # the scene's clocks restarted (another scene, room off): nothing held goes out
    await eng._dynamic_step(room["id"], scene["id"], "accent")
    eng._stop_dynamic(room["id"])
    eng.sender.drain(nh.OTHER, now=1e12)
    await hass.async_block_till_done()
    assert not calls and not eng.sender.waiting(nh.OTHER)


async def test_held_step_no_false_changed_by_hand(hass: HomeAssistant):
    data = await setup(hass)
    calls, scene, _, room = await _dyn_room(hass, data)
    eng = data.engine
    _throttle(eng)
    eng.health.pending.clear()
    eng.health.net(nh.OTHER).waiting.clear()
    await eng._dynamic_step(room["id"], scene["id"], "accent")
    held = {e: p for e, (p, _, _) in eng.sender._slots[nh.OTHER].items()}
    # the expectation is only set when the step goes out: while held, the old one stands
    assert eng._expect["light.a"].get("rgb") == [255, 0, 0]
    for x in eng._expect.values():
        x["until"] = x["settle"] = 0  # the old expectations ran out while the steps waited
    params, fade, step = eng.sender._slots[nh.OTHER]["light.a"]
    eng.sender._slots[nh.OTHER]["light.a"] = (params, fade, replace(step, due=step.due - 1.5))  # waited 1.5 s
    eng.sender.drain(nh.OTHER)
    await hass.async_block_till_done()
    sent = by_light(calls)
    assert sent["light.a"]["rgb_color"] == held["light.a"]["rgb_color"]
    assert sent["light.a"]["transition"] == pytest.approx(8 - 1.5, abs=0.05)  # 1.5 s late: a shorter fade, lands on time
    # the bulb reports the new look later without our context (Hue after 5 s): not a change by hand
    hass.states.async_set("light.a", "on", {**COLOR, "color_mode": "xy", "hs_color": [240, 100], "brightness": 153}, context=Context())
    await hass.async_block_till_done()
    assert "light.a" not in eng.external


async def test_late_flicker_dropped(hass: HomeAssistant):
    data = await setup(hass)
    _, scene, _, room = await _dyn_room(hass, data)
    eng = data.engine
    _throttle(eng)
    step = SimpleNamespace(kind="flicker", due=100.0, valid=lambda e: True, key=("r", "s"))
    assert eng.sender._ready("light.a", {"brightness_pct": 50}, 0.9, step, 100.3) is not None
    assert eng.sender._ready("light.a", {"brightness_pct": 50}, 0.9, step, 101.0) is None
    step.kind = "breathe"
    assert eng.sender._ready("light.a", {"brightness_pct": 50}, 5, step, 102.0) == ({"brightness_pct": 50}, 3.0)


async def test_throttle_logbook_repairs_and_ws(hass: HomeAssistant, hass_ws_client):
    data = await setup(hass)
    _, scene, _, room = await _dyn_room(hass, data)
    eng = data.engine
    logs = []
    clock = SimpleNamespace(now=1000.0)
    fake = SimpleNamespace(monotonic=lambda: clock.now, time=lambda: 1.8e9 + clock.now)
    net = eng.health.net(nh.OTHER)
    with patch("custom_components.light_manager.engine_health.time", fake), \
            patch.object(eng, "_log_global", side_effect=logs.append):
        for _ in range(70):  # overloaded for over 10 minutes
            clock.now += nh.TICK
            for i in range(10):
                net.sends.append((clock.now - i, (room["id"], scene["id"])))
                net.misses.append((clock.now - i,))
            net.last_dynamic = clock.now
            eng._health_tick()
        assert net.throttle and len(logs) == 1 and "busy" in logs[0]
        assert ir.async_get(hass).async_get_issue(DOMAIN, issue_id(nh.OTHER)) is not None
        assert eng.store.cache["network_health"]["flags"][scene["id"]]["room_id"] == room["id"]
        flags = eng.status()["scene_flags"]
        assert flags[0]["scene_name"] == "D" and flags[0]["lights"] == 2
        for _ in range(60):  # healthy again
            clock.now += nh.TICK
            eng._health_tick()
        assert ir.async_get(hass).async_get_issue(DOMAIN, issue_id(nh.OTHER)) is None
        assert not net.throttle and len(logs) == 2 and "keeps up" in logs[1]
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/scene_load", "room_id": room["id"], "scene_id": scene["id"]})
    msg = await client.receive_json()
    assert msg["success"] and msg["result"]["rate"] == 0.2 and msg["result"]["parts"]["accent"]["lights"] == 2
    await client.send_json({"id": 2, "type": f"{DOMAIN}/scene_load", "room_id": room["id"],
                            "scene": {"name": "X", "brightness": 50, "flicker": {"on": True, "speed": "fast"}}})
    msg = await client.receive_json()
    assert msg["result"]["rate"] == 2.5 and {s["code"] for s in msg["result"]["suggestions"]} == {"flicker_slower"}


def test_rate_reads_right_from_the_start():
    # a steady 4/s for 10 s in a 5-minute window reads 4/s, not 40/300
    sends = [(t / 4, None) for t in range(40)]
    s = nh.window_stats(sends, [], [], [], [], 10.0, nh.WINDOW)
    assert s["rate"] == pytest.approx(4.0, rel=0.03)
    # a first burst isn't read as a huge rate; a full window is unchanged
    assert nh.window_stats([(9.9, None)] * 3, [], [], [], [], 10.0, nh.WINDOW)["rate"] == pytest.approx(3 / nh.RATE_MIN_SPAN)
    full = [(t / 2, None) for t in range(600)]
    assert nh.window_stats(full, [], [], [], [], 300.0, nh.WINDOW)["rate"] == pytest.approx(2.0, rel=0.01)
    assert nh.window_stats([], [], [], [], [], 10.0, nh.WINDOW)["rate"] == 0.0


def test_estimates_use_the_floor():
    assert nh.MIN_DYNAMIC_INTERVAL == 0.25
    assert nh.part_rate(1, 1, interval=0.1) == pytest.approx(1 / 0.25)  # nothing faster than the floor
    assert nh.part_rate(1, 1, interval=0.3) == pytest.approx(1 / 0.3)
    assert nh.part_rate(1, 0, breathe_period=0.2) == pytest.approx(1 / 0.25)


HUE_BUSY = "Request failed: 25 requests to the bridge failed, its probably overloaded. Giving up."
ZHA_FAILED = "Failed to send request: device did not respond"


async def test_throttle_path_end_to_end(hass: HomeAssistant):
    """A network driven healthy -> strained -> throttled -> overloaded -> recovered with fake time: slow, late
    confirmations (no context, as Hue reports after a few seconds), then "bridge busy" and Zigbee delivery errors."""
    import colorsys

    # run() drives every health tick itself. A second, real ten-second timer
    # would sample a partly delivered batch on a slow test runner.
    with patch("custom_components.light_manager.engine_health.async_track_time_interval"):
        data = await setup(hass)
    eng = data.engine
    lights = ["light.a", "light.b", "light.c", "light.d"]
    for e in lights:
        hass.states.async_set(e, "off", COLOR)
    async_mock_service(hass, "light", "turn_off")
    clock = SimpleNamespace(now=1000.0)
    fake = SimpleNamespace(monotonic=lambda: clock.now, time=lambda: 1.8e9 + clock.now)
    mode = SimpleNamespace(delay=0.1, fail_every=0, errors=(HUE_BUSY,), n=0)
    calls: list[tuple[float, dict]] = []
    reports: list[tuple[float, str, dict]] = []

    async def turn_on(call):
        mode.n += 1
        calls.append((clock.now, dict(call.data)))
        if mode.fail_every and mode.n % mode.fail_every == 0:
            raise HomeAssistantError(mode.errors[(mode.n // mode.fail_every) % len(mode.errors)])
        for e in ents(call):
            reports.append((clock.now + mode.delay, e, dict(call.data)))

    hass.services.async_register("light", "turn_on", turn_on)
    palette = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 0, 255]]
    scene = await add(data, "scenes", {"name": "Disco", "type": "dynamic", "brightness": 60, "palette": palette,
                                       "effect": "rotate", "interval": 60, "step_transition": 0.4, "transition": 0})
    plain = await add(data, "scenes", {"name": "Plain", "brightness": 40, "color_mode": "color_temp", "color_temp_kelvin": 2700})
    room = await add(data, "rooms", {"name": "Lounge", "lights": lights})
    # Finish the registry debounce before advancing through an hour of fake time.
    await hass.async_block_till_done()
    if eng._sync_unsub:
        eng._sync_unsub()
        await eng._resync()
        await hass.async_block_till_done()
    net = eng.health.net(nh.OTHER)
    armed = []
    logs: list[str] = []

    def deliver():
        due = [r for r in reports if r[0] <= clock.now]
        for r in due:
            reports.remove(r)
            _, e, d = r
            if "rgb_color" in d:
                h, s, _ = colorsys.rgb_to_hsv(*(c / 255 for c in d["rgb_color"]))
                attrs = {**COLOR, "color_mode": "xy", "hs_color": [h * 360, s * 100]}
            else:
                attrs = {**COLOR, "color_mode": "color_temp", "color_temp_kelvin": d.get("color_temp_kelvin", 2700)}
            if d.get("brightness_pct") is not None:
                attrs["brightness"] = round(d["brightness_pct"] * 2.55)
            hass.states.async_set(e, "on", attrs, context=Context())  # late: no context of ours

    rates: list[tuple[float, float]] = []
    ticks = SimpleNamespace(last=clock.now, step=clock.now)

    async def run(seconds: float, step_every: float = 0.5, dt: float = 0.25):
        end = clock.now + seconds
        while clock.now < end:
            clock.now += dt
            deliver()
            if clock.now - ticks.step >= step_every:
                ticks.step = clock.now
                await eng._dynamic_step(room["id"], scene["id"], "accent")
                # per light, only the newest look waits
                slots = eng.sender._slots.get(nh.OTHER) or {}
                assert len(slots) <= len(lights) and all(s.due == clock.now for _, _, s in slots.values())
            if eng.sender._slots.get(nh.OTHER) and clock.now >= eng.sender._next_at.get(nh.OTHER, 0):
                eng.sender.drain(nh.OTHER)
            if clock.now - ticks.last >= nh.TICK:
                ticks.last = clock.now
                eng._health_tick()
                if net.throttle and (not rates or rates[-1][1] != net.throttle["rate"]):
                    rates.append((clock.now, net.throttle["rate"]))
            await hass.async_block_till_done()

    mods = ("sender", "engine", "engine_detect", "engine_health", "engine_dynamic")
    with patch("custom_components.light_manager.engine_dynamic.async_track_time_interval"), \
            patch.object(eng.sender, "_arm", side_effect=lambda nid, d: armed.append(d)), \
            patch.object(eng, "_log_global", side_effect=logs.append):
        patches = [patch(f"custom_components.light_manager.{m}.time", fake) for m in mods]
        for p in patches:
            p.start()
        try:
            await eng.async_apply_scene(room["id"], scene["id"])
            await run(60)  # healthy: 4 commands per step, every 0.5 s, all sent at once
            assert net.state == nh.HEALTHY and not net.throttle and not logs
            assert eng.status()["networks"][0]["rate"] == pytest.approx(8.0, rel=0.1)
            # strained: reports come late (2 s) and the bridge once says it's busy
            mode.delay = 2.0
            mode.fail_every, mode.errors = 200, ("429 Too Many Requests",)
            await run(30)
            assert net.state == nh.STRAINED and net.throttle
            start_rate = rates[0][1]
            assert start_rate == pytest.approx(0.7 * 8.0, rel=0.1)  # 70% of the rate it handled
            assert logs == ["Other lights is busy; changing scenes on it are slowed down for now"]
            assert eng.status()["scene_flags"][0]["scene_id"] == scene["id"]
            # throttled: changing-scene commands go out at about the throttle rate
            n0, t0 = len(calls), clock.now
            await run(20)
            assert (len(calls) - n0) / (clock.now - t0) <= net.throttle["rate"] * 1.1
            # a user action never waits, and drops the waiting steps
            n0 = len(calls)
            await eng.async_apply_scene(room["id"], plain["id"])
            await hass.async_block_till_done()
            assert [d.get("color_temp_kelvin") for _, d in calls[n0:]] == [2700]
            assert not eng.sender.waiting(nh.OTHER)
            await run(5)  # (the plain scene shows; its clocks stopped)
            assert len(calls) == n0 + 1
            await eng.async_apply_scene(room["id"], scene["id"])
            # overloaded: the bridge gives up on many commands, Zigbee-style delivery failures too
            mode.fail_every, mode.errors = 4, (HUE_BUSY, ZHA_FAILED)
            await run(nh.REPAIR_AFTER + 60)
            assert net.state == nh.OVERLOADED and net.throttle["rate"] < start_rate
            assert ir.async_get(hass).async_get_issue(DOMAIN, issue_id(nh.OTHER)) is not None
            assert {k for _, _, k in net.calls if k} == {"rate_limit", "delivery"}
            # recovered: on time, no errors; +10% a minute until the throttle lifts
            mode.delay, mode.fail_every = 0.1, 0
            low = net.throttle["rate"]
            for _ in range(45):  # from the floor back to the start rate takes a while at +10% a minute
                await run(60)
                if not net.throttle:
                    break
            assert not net.throttle and net.state == nh.HEALTHY
            assert ir.async_get(hass).async_get_issue(DOMAIN, issue_id(nh.OTHER)) is None
            assert logs[-1] == "Other lights keeps up again; changing scenes run at full speed" and len(logs) == 2
            ups = [(b[1] / a[1], b[0] - a[0]) for a, b in zip(rates, rates[1:]) if b[1] > a[1] and a[1] >= low]
            assert ups and all(r == pytest.approx(nh.RECOVER_STEP) and dt >= nh.RECOVER_EVERY - nh.TICK for r, dt in ups)
            # late reports without our context never marked a light as changed by hand
            assert not eng.external
            # the scene keeps running cleanly: its flag goes after half an hour
            assert scene["id"] in {f["scene_id"] for f in eng.status()["scene_flags"]}
            await run(nh.FLAG_CLEAN + 120, step_every=10)
            assert not eng.status()["scene_flags"] and len(logs) == 2
        finally:
            for p in patches:
                p.stop()
