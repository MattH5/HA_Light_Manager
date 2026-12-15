"""Network health for changing scenes: how well each light network keeps up with Light Manager's own commands.

A network is one integration + bridge/coordinator (two Hue bridges are two networks; Zigbee2MQTT is MQTT). For each
we measure only our own traffic: commands per second, the time from a command to the light's state report
(confirmation), commands whose report never came (missed), call results (time and errors: ZHA delivery failures,
Hue "bridge busy") and other devices on the network going unavailable while a changing scene runs.

The decision is made from the last minute (errors and dropouts: two minutes) against a baseline learned from ordinary
commands (scene applies, cards) sent while no changing scene ran on that network:
- healthy: no limit on changing-scene steps (as before);
- strained: delays well above the baseline, a few % unconfirmed, or any rate-limit error;
- overloaded: many unconfirmed, repeated errors, or other devices dropping out.
While strained or overloaded with a changing scene running, the network is throttled: its changing-scene steps wait in
a per-light "newest look only" slot (sender.py) and go out at about 70% of the rate it handled when the strain began;
recovery adds 10% a minute and then lifts the throttle; renewed strain backs off quickly. User actions are never held.

Pure functions: `percentile`, `window_stats`, `classify`, `next_throttle`, `top_scenes`, `error_kind`,
`part_rate`, `estimate_scene`, `suggestions`. `HealthMonitor` is the small stateful tracker the Sender feeds and the
engine ticks every TICK seconds (engine_health.py). `build_network_map` is the only part that reads HA registries; it
runs on reload, never per send.
"""

from __future__ import annotations

from collections import deque
from collections.abc import Callable, Iterable
from datetime import datetime, timezone
import math
from typing import Any

from .engine_shared import FLICKER_BASE, MIN_DYNAMIC_INTERVAL

HEALTHY = "healthy"
STRAINED = "strained"
OVERLOADED = "overloaded"

TICK = 10.0  # seconds between decisions
WINDOW = 300.0  # rolling stats shown to the user (5 min)
RECENT = 60.0  # what delays and unconfirmed commands are judged on
ERROR_SPAN = 120.0  # what errors and dropouts are judged on
BASELINE_KEEP = 50  # ordinary confirmation (and call) times kept for the baseline
DEFAULT_DELAY = 0.5  # assumed typical confirmation time until one is learned (s)
DEFAULT_CALL = 0.3  # assumed typical call time until one is learned (s)
SILENT_MISSES = 8  # a light that never reported after this many commands reports late or only when polled: not counted
REPAIR_AFTER = 600.0  # overloaded this long -> a Repairs issue (cleared when healthy again)
MIN_RATE = 0.5  # commands/s a throttled network always gets
START_SHARE = 0.7  # of the rate handled when the strain began
RECOVER_STEP = 1.1  # +10% ...
RECOVER_EVERY = 60.0  # ... per healthy minute
BACKOFF_EVERY = 20.0  # renewed strain cuts the rate at most this often
BACKOFF = {STRAINED: 0.7, OVERLOADED: 0.5}
FLAG_CLEAN = 1800.0  # a flagged scene that runs this long on a healthy network loses its flag
FLAG_MAX_AGE = 30 * 86400.0  # flags older than this go anyway
RATE_MIN_SPAN = 5.0  # a rate is never worked out over less than this (a first burst isn't read as a huge rate)
FLAG_SHARE = 0.25  # a second scene is flagged only with at least this share of the network's changing-scene commands

INTEGRATION_NAMES = {"hue": "Hue", "zha": "Zigbee (ZHA)", "mqtt": "MQTT", "deconz": "deCONZ", "zwave_js": "Z-Wave",
                     "matter": "Matter", "tradfri": "IKEA TRADFRI", "lifx": "LIFX", "esphome": "ESPHome",
                     "shelly": "Shelly", "wiz": "WiZ", "tplink": "TP-Link", "yeelight": "Yeelight"}
OTHER = "other"


# ---------------------------------------------------------------- pure functions
def percentile(values: list[float], q: float) -> float | None:
    """The q-th quantile (0-1) of sorted values, nearest rank; None when empty."""
    if not values:
        return None
    return values[min(len(values) - 1, max(0, math.ceil(q * len(values)) - 1))]


def _since(dq: Iterable[tuple], lo: float) -> list[tuple]:
    return [x for x in dq if x[0] >= lo]


def window_stats(sends: Iterable[tuple], confirms: Iterable[tuple], misses: Iterable[tuple], calls: Iterable[tuple],
                 dropouts: Iterable[tuple], now: float, span: float, err_span: float | None = None) -> dict[str, Any]:
    """Stats over the last `span` seconds (errors and dropouts over `err_span`, default the same).

    sends: (t, scene key | None); confirms: (t, delay); misses: (t,); calls: (t, duration, error kind | None);
    dropouts: (t, device id). The rate is over the part of the window since its first send (at least RATE_MIN_SPAN),
    so a steady rate reads right from the start instead of climbing while the window fills."""
    lo, elo = now - span, now - (err_span or span)
    sent = _since(sends, lo)
    delays = sorted(d for _, d in _since(confirms, lo))
    missed = len(_since(misses, lo))
    call_rows = _since(calls, lo)
    times = sorted(d for _, d, _ in call_rows)
    errs = [k for t, _, k in calls if t >= elo and k]
    tracked = len(delays) + missed
    buckets: dict[int, int] = {}
    for t, _ in sent:
        buckets[int(t // TICK)] = buckets.get(int(t // TICK), 0) + 1
    return {
        "commands": len(sent),
        "rate": len(sent) / min(span, max(RATE_MIN_SPAN, now - sent[0][0])) if sent else 0.0,
        "peak_rate": max(buckets.values()) / TICK if buckets else 0.0,
        "dynamic": sum(1 for _, k in sent if k is not None),
        "confirmed": len(delays),
        "median": percentile(delays, 0.5),
        "p90": percentile(delays, 0.9),
        "tracked": tracked,
        "unconfirmed": missed / tracked if tracked else 0.0,
        "calls": len(times),
        "call_median": percentile(times, 0.5),
        "errors": len(errs),
        "rate_limits": sum(1 for k in errs if k == "rate_limit"),
        "dropouts": len({d for t, d in dropouts if t >= elo}),
    }


def classify(s: dict[str, Any], base_delay: float | None, base_call: float | None) -> tuple[str, list[str]]:
    """healthy / strained / overloaded from recent stats and the network's baseline, with the reasons."""
    b = base_delay if base_delay else DEFAULT_DELAY
    c = base_call if base_call else DEFAULT_CALL
    over = []
    if s["tracked"] >= 20 and s["unconfirmed"] >= 0.25:
        over.append("unconfirmed")
    if s["errors"] >= 5:
        over.append("errors")
    if s["dropouts"] >= 2:
        over.append("dropouts")
    if over:
        return OVERLOADED, over
    strain = []
    if s["confirmed"] >= 5 and ((s["median"] or 0) > max(3 * b, b + 0.5) or (s["p90"] or 0) > max(5 * b, b + 1.5)):
        strain.append("delay")
    if s["calls"] >= 5 and (s["call_median"] or 0) > max(4 * c, c + 1.0):
        strain.append("call_time")
    if s["tracked"] >= 20 and s["unconfirmed"] >= 0.05:
        strain.append("unconfirmed")
    if s["rate_limits"]:
        strain.append("rate_limit")
    if s["errors"] >= 2:
        strain.append("errors")
    if s["dropouts"]:
        strain.append("dropouts")
    return (STRAINED, strain) if strain else (HEALTHY, [])


def next_throttle(th: dict[str, Any] | None, state: str, handled: float, dynamic_active: bool, now: float,
                  backlog_at: float) -> tuple[dict[str, Any] | None, str | None]:
    """The throttle after one decision: (throttle or None, "start" / "stop" / None).

    Starts at START_SHARE x the rate the network handled when a strain began (only while a changing scene runs);
    while healthy, +10% each minute until back at that rate or nothing waited for a minute, then it ends; renewed
    strain cuts it to 70% (overloaded: 50%), at most every BACKOFF_EVERY seconds."""
    if th is None:
        if state != HEALTHY and dynamic_active:
            rate = max(MIN_RATE, START_SHARE * handled)
            return {"since": now, "rate": rate, "onset": max(handled, rate), "changed": now, "healthy": False}, "start"
        return None, None
    th = dict(th)
    if state == HEALTHY:
        if not th["healthy"]:
            th["healthy"], th["changed"] = True, now
        elif now - th["changed"] >= RECOVER_EVERY:
            th["rate"] *= RECOVER_STEP
            th["changed"] = now
            if th["rate"] >= th["onset"] or now - backlog_at >= RECOVER_EVERY:
                return None, "stop"
        return th, None
    if th["healthy"]:
        th["healthy"] = False
        th["rate"] = max(MIN_RATE, th["rate"] * BACKOFF[state])
        th["changed"] = now
    elif now - th["changed"] >= BACKOFF_EVERY:
        th["rate"] = max(MIN_RATE, th["rate"] * BACKOFF[state])
        th["changed"] = now
    return th, None


def top_scenes(sends: Iterable[tuple], now: float, span: float) -> list[tuple[Any, int, float]]:
    """Changing scenes by their commands in the window: (scene key, commands, share of all changing-scene
    commands), most first."""
    counts: dict[Any, int] = {}
    for t, key in sends:
        if t >= now - span and key is not None:
            counts[key] = counts.get(key, 0) + 1
    total = sum(counts.values())
    return [(k, n, n / total) for k, n in sorted(counts.items(), key=lambda x: -x[1])]


def error_kind(message: str) -> str:
    """rate_limit (Hue bridge busy, HTTP 429/503), delivery (Zigbee: no response, delivery failed) or other."""
    m = message.casefold()
    if any(w in m for w in ("429", "503", "rate limit", "too many", "overloaded", "busy")):
        return "rate_limit"
    if any(w in m for w in ("failed to send", "did not respond", "deliver", "no ack", "mac_", "timeout", "timed out",
                            "no response", "connection error")):
        return "delivery"
    return "other"


def part_rate(lights: int, colour_lights: int = 0, *, interval: float | None = None, effect: str = "rotate",
              timing: str = "sync", breathe_period: float | None = None, flicker_speed: str | None = None) -> float:
    """Commands per second one changing part sends in a room (each call counts once; a light group call counts once).

    Flicker: every light on its own clock (mean gap = its speed's base), colour changes ride along. Colour steps: one
    call per step when all lights get the same colour in sync ("together"), else one per colour light. Breathe: one
    call per half breath in sync (all lights the same level), one per light with "take turns"."""
    if lights <= 0:
        return 0.0
    if flicker_speed:
        return lights / FLICKER_BASE.get(flicker_speed, FLICKER_BASE["medium"])
    rate = 0.0
    if interval and colour_lights:
        per_step = 1 if effect == "together" and timing != "turns" else colour_lights
        rate += per_step / max(MIN_DYNAMIC_INTERVAL, interval)
    if breathe_period:
        per_half = lights if timing == "turns" else 1
        rate += per_half / max(MIN_DYNAMIC_INTERVAL, breathe_period / 2)
    return rate


def suggestions(role: str, p: dict[str, Any]) -> list[dict[str, Any]]:
    """Ways to lighten one part (codes for the editor): flicker_fewer_lights / flicker_slower, together (one group
    call per step), longer_interval (with an interval that halves the colour commands)."""
    out: list[dict[str, Any]] = []
    if p.get("flicker_speed"):
        if p["lights"] > 2:
            out.append({"code": "flicker_fewer_lights", "role": role, "lights": max(1, p["lights"] // 2)})
        if p["flicker_speed"] != "slow":
            out.append({"code": "flicker_slower", "role": role, "speed": "slow" if p["flicker_speed"] == "medium" else "medium"})
        return out
    if p.get("interval") and p.get("colour_lights", 0) >= 2:
        if p.get("effect") != "together" or p.get("timing") == "turns":
            out.append({"code": "together", "role": role,
                        "rate": round(part_rate(p["lights"], p["colour_lights"], interval=p["interval"], effect="together",
                                                breathe_period=p.get("breathe_period")), 2)})
        if p["interval"] < 30:
            out.append({"code": "longer_interval", "role": role, "interval": min(60.0, round(p["interval"] * 2, 1))})
    return out


def estimate_scene(parts: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """A scene's load in a room: {rate, parts: {role: {...inputs, rate}}, suggestions}. Each part: lights,
    colour_lights, interval, effect, timing, breathe_period, flicker_speed (as `part_rate` takes them)."""
    out_parts, tips, total = {}, [], 0.0
    for role, p in parts.items():
        r = part_rate(p.get("lights", 0), p.get("colour_lights", 0), interval=p.get("interval"),
                      effect=p.get("effect", "rotate"), timing=p.get("timing", "sync"),
                      breathe_period=p.get("breathe_period"), flicker_speed=p.get("flicker_speed"))
        out_parts[role] = {**p, "rate": round(r, 2)}
        total += r
        if r >= 0.5:
            tips += suggestions(role, p)
    return {"rate": round(total, 2), "parts": out_parts, "suggestions": tips}


def _iso(epoch: float) -> str:
    return datetime.fromtimestamp(epoch, timezone.utc).isoformat(timespec="seconds")


def _ms(seconds: float | None) -> int | None:
    return None if seconds is None else round(seconds * 1000)


# ---------------------------------------------------------------- the stateful tracker
class Network:
    """Measurements and decision state of one network."""

    def __init__(self, nid: str, name: str, integration: str) -> None:
        self.id, self.name, self.integration = nid, name, integration
        self.sends: deque[tuple[float, Any]] = deque()
        self.confirms: deque[tuple[float, float]] = deque()
        self.misses: deque[tuple[float]] = deque()
        self.calls: deque[tuple[float, float, str | None]] = deque()
        self.dropouts: deque[tuple[float, str]] = deque()
        self.base_delay: deque[float] = deque(maxlen=BASELINE_KEEP)
        self.base_call: deque[float] = deque(maxlen=BASELINE_KEEP)
        self.waiting: dict[str, float] = {}  # light -> sent (confirmation outstanding)
        self.inflight = 0  # calls not returned yet
        self.last_dynamic = -1e9  # monotonic time of the last changing-scene command
        self.backlog_at = -1e9  # last time a throttled step had to wait behind another
        self.state = HEALTHY
        self.reasons: list[str] = []
        self.state_since: float | None = None
        self.overloaded_since: float | None = None
        self.throttle: dict[str, Any] | None = None
        self.throttle_since_epoch: float | None = None
        self.issue = False
        self.lights = 0
        self.view: dict[str, Any] = {}

    def trim(self, now: float) -> None:
        lo = now - WINDOW
        for dq in (self.sends, self.confirms, self.misses, self.calls, self.dropouts):
            while dq and dq[0][0] < lo:
                dq.popleft()


def _median(values: Iterable[float]) -> float | None:
    return percentile(sorted(values), 0.5)


class HealthMonitor:
    """Per-network tracker. The Sender reports commands and call results; the engine reports confirmations and
    dropouts and calls `tick` every TICK seconds, acting on the events it returns."""

    def __init__(self, saved: dict[str, Any] | None = None) -> None:
        saved = saved if isinstance(saved, dict) else {}
        self.saved: dict[str, dict[str, Any]] = dict(saved.get("networks") or {})  # learned rate, baselines, dates
        self.flags: dict[str, dict[str, Any]] = {k: dict(v) for k, v in (saved.get("flags") or {}).items() if isinstance(v, dict)}
        self.light_net: dict[str, str] = {}
        self.light_dev: dict[str, str] = {}
        self.device_net: dict[str, str] = {}
        self.nets: dict[str, Network] = {}
        # light -> (sent, network id, deadline, changing-scene command?): commands waiting for the light's report
        self.pending: dict[str, tuple[float, str, float, bool]] = {}
        self.counts: dict[str, list[int]] = {}  # light -> [confirmed, missed]
        self.dyn_dev_at: dict[str, float] = {}  # device -> last changing-scene command to one of its lights
        # (room id, scene id) -> {scene, room, lights}: names for flags (set by the engine)
        self.describe: Callable[[str, str], dict[str, Any]] = lambda room, scene: {}
        self._ticks = 0
        for nid, s in self.saved.items():
            net = self.nets[nid] = Network(nid, s.get("name") or nid, s.get("integration") or nid.split(":")[0])
            for key, dq in (("delay", net.base_delay), ("call", net.base_call)):
                if isinstance(s.get(key), (int, float)):
                    dq.append(float(s[key]))

    # -------------------------------------------------------------- map
    def set_networks(self, light_net: dict[str, str], light_dev: dict[str, str], device_net: dict[str, str],
                     names: dict[str, tuple[str, str]]) -> None:
        """New light -> network map (on reload). names: network id -> (name, integration)."""
        self.light_net, self.light_dev, self.device_net = light_net, light_dev, device_net
        for nid, (name, integration) in names.items():
            net = self.nets.get(nid)
            if net is None:
                self.nets[nid] = Network(nid, name, integration)
            else:
                net.name, net.integration = name, integration
        for net in self.nets.values():
            net.lights = 0
        for nid in light_net.values():
            self.nets[nid].lights += 1
        self.pending = {e: p for e, p in self.pending.items() if e in light_net}
        self.counts = {e: c for e, c in self.counts.items() if e in light_net}

    def net_id(self, entity_id: str) -> str:
        return self.light_net.get(entity_id, OTHER)

    def net(self, nid: str) -> Network:
        net = self.nets.get(nid)
        if net is None:
            net = self.nets[nid] = Network(nid, "Other lights" if nid == OTHER else nid, nid.split(":")[0])
        return net

    # -------------------------------------------------------------- what the Sender reports
    def sent(self, nid: str, now: float, key: Any = None, lights: Iterable[str] = ()) -> None:
        """One command (service call) to a network; key = (room, scene) for a changing-scene step."""
        net = self.net(nid)
        net.sends.append((now, key))
        if key is not None:
            net.last_dynamic = now
            for e in lights:
                if dev := self.light_dev.get(e):
                    self.dyn_dev_at[dev] = now
        if len(net.sends) > 64 and net.sends[0][0] < now - WINDOW:
            net.trim(now)

    def expect(self, entity_id: str, nid: str, now: float, until: float, dynamic: bool) -> None:
        """Wait for this light's report (an older command still waiting keeps its place: its delay is measured)."""
        if entity_id in self.pending:
            return
        c = self.counts.get(entity_id)
        if c is not None and c[0] == 0 and c[1] >= SILENT_MISSES:
            return  # reports late or only when polled: judged by call results and dropouts instead
        self.pending[entity_id] = (now, nid, until, dynamic)
        self.net(nid).waiting[entity_id] = now

    def call_started(self, nid: str) -> None:
        self.net(nid).inflight += 1

    def call_done(self, nid: str, now: float, duration: float, kind: str | None, dynamic: bool) -> None:
        net = self.net(nid)
        net.inflight = max(0, net.inflight - 1)
        net.calls.append((now, duration, kind))
        if not dynamic and not kind and now - net.last_dynamic > RECENT:
            net.base_call.append(duration)

    # -------------------------------------------------------------- what the engine reports
    def report(self, entity_id: str, now: float) -> None:
        """The light reported after our command (our context or the look we sent)."""
        p = self.pending.pop(entity_id, None)
        if p is None:
            return
        sent, nid, _, dynamic = p
        net = self.net(nid)
        net.waiting.pop(entity_id, None)
        delay = max(0.0, now - sent)
        net.confirms.append((now, delay))
        self.counts.setdefault(entity_id, [0, 0])[0] += 1
        if not dynamic and now - net.last_dynamic > RECENT:
            net.base_delay.append(delay)

    def dropout(self, device_id: str, now: float) -> None:
        """A device went unavailable: counts for its network while a changing scene runs there, unless it is one
        of the devices getting the changing scene's steps."""
        nid = self.device_net.get(device_id)
        if nid is None:
            return
        net = self.net(nid)
        if now - net.last_dynamic > RECENT or now - self.dyn_dev_at.get(device_id, -1e9) <= RECENT:
            return
        net.dropouts.append((now, device_id))

    # -------------------------------------------------------------- throttle questions (Sender)
    def throttled(self, nid: str) -> bool:
        net = self.nets.get(nid)
        return net is not None and net.throttle is not None

    def throttle_rate(self, nid: str) -> float | None:
        net = self.nets.get(nid)
        return net.throttle["rate"] if net is not None and net.throttle else None

    def busy(self, nid: str, now: float) -> bool:
        """Earlier commands haven't come back yet: a throttled network gets its next step only when they have (so
        nothing stacks up in the network's own queue)."""
        net = self.net(nid)
        typical = _median(net.base_delay) or DEFAULT_DELAY
        late = max(1.0, 3 * typical)
        rate = net.throttle["rate"] if net.throttle else 10.0
        cap = max(2, math.ceil(rate * typical * 3))
        outstanding = net.inflight + sum(1 for t in net.waiting.values() if now - t < late)
        return outstanding >= cap

    def backlog(self, nid: str, now: float) -> None:
        self.net(nid).backlog_at = now

    # -------------------------------------------------------------- decisions
    def tick(self, now: float, epoch: float) -> list[tuple[str, str]]:
        """Expire missed confirmations, decide each network's state and throttle, flag scenes. Returns events:
        (throttle_start | throttle_stop | issue_create | issue_clear | changed | save, network id or "")."""
        self._ticks += 1
        events: list[tuple[str, str]] = []
        for e, (sent, nid, until, _) in list(self.pending.items()):
            if now > until:
                del self.pending[e]
                net = self.net(nid)
                net.waiting.pop(e, None)
                net.misses.append((now,))
                self.counts.setdefault(e, [0, 0])[1] += 1
        changed = False
        for net in self.nets.values():
            net.trim(now)
            # while throttled, judge only what came after the last rate change (older strain was already acted on)
            span = min(RECENT, max(2 * TICK, now - net.throttle["changed"])) if net.throttle else RECENT
            recent = window_stats(net.sends, net.confirms, net.misses, net.calls, net.dropouts, now, span,
                                  min(ERROR_SPAN, 2 * span) if net.throttle else ERROR_SPAN)
            state, reasons = classify(recent, _median(net.base_delay), _median(net.base_call))
            if state != net.state:
                net.state, net.state_since, changed = state, now, True
            net.reasons = reasons
            if state == OVERLOADED:
                if net.overloaded_since is None:
                    net.overloaded_since = now
            else:
                net.overloaded_since = None
            dynamic_active = now - net.last_dynamic <= RECENT
            th, ev = next_throttle(net.throttle, state, recent["rate"], dynamic_active, now, net.backlog_at)
            if ev == "start":
                net.throttle_since_epoch = epoch
                self._learn(net, th["rate"], epoch)
                events.append(("throttle_start", net.id))
                changed = True
            elif ev == "stop":
                self._learn(net, net.throttle["rate"] * RECOVER_STEP, epoch)
                net.throttle_since_epoch = None
                events.append(("throttle_stop", net.id))
                changed = True
            elif th and net.throttle and th["rate"] != net.throttle["rate"]:
                changed = True
            net.throttle = th
            if net.overloaded_since is not None and now - net.overloaded_since >= REPAIR_AFTER and not net.issue:
                net.issue = True
                events.append(("issue_create", net.id))
            elif net.issue and state == HEALTHY:
                net.issue = False
                events.append(("issue_clear", net.id))
            if state != HEALTHY or net.throttle:
                changed |= self._flag(net, now, epoch)
            net.view = self._view(net, now, recent)
        changed |= self._fade_flags(now, epoch)
        if changed:
            events.append(("changed", ""))
            events.append(("save", ""))
        elif self._ticks % 6 == 0 and any(n.state != HEALTHY or n.throttle for n in self.nets.values()):
            events.append(("changed", ""))  # keep the panel's live numbers fresh while something is wrong
        if self._ticks % 60 == 0:
            for net in self.nets.values():
                self._learn(net, None, epoch)
            events.append(("save", ""))
        return events

    def _learn(self, net: Network, rate: float | None, epoch: float) -> None:
        s = self.saved.setdefault(net.id, {})
        s.update({"name": net.name, "integration": net.integration})
        if rate is not None:
            s.update({"rate": round(rate, 2), "date": _iso(epoch)})
        if (d := _median(net.base_delay)) is not None:
            s["delay"] = round(d, 3)
        if (c := _median(net.base_call)) is not None:
            s["call"] = round(c, 3)

    def _flag(self, net: Network, now: float, epoch: float) -> bool:
        """Credit each running scene with its share of the network's changing-scene commands; flag the top one or
        two (the second with at least FLAG_SHARE)."""
        changed = False
        for i, (key, count, share) in enumerate(top_scenes(net.sends, now, WINDOW)[:2]):
            if i and share < FLAG_SHARE:
                break
            room_id, scene_id = key
            flag = self.flags.get(scene_id)
            info = self.describe(room_id, scene_id)
            if flag is None:
                changed = True
                flag = self.flags[scene_id] = {"scene_id": scene_id, "first": _iso(epoch)}
            span = min(WINDOW, max(TICK, now - (net.sends[0][0] if net.sends else now)))
            flag.update({
                "room_id": room_id, "network": net.id, "network_name": net.name, "date": _iso(epoch), "at": epoch,
                "rate": round(count / span, 1), "lights": info.get("lights"), "scene_name": info.get("scene"),
                "room_name": info.get("room"), "state": net.state, "clean": 0.0,
            })
        return changed

    def _fade_flags(self, now: float, epoch: float) -> bool:
        """A flagged scene that keeps running on a healthy, unthrottled network loses its flag after FLAG_CLEAN."""
        changed = False
        running: dict[str, Network] = {}
        for net in self.nets.values():
            for t, key in reversed(net.sends):
                if t < now - RECENT:
                    break
                if key is not None:
                    running.setdefault(key[1], net)
        for sid, flag in list(self.flags.items()):
            net = running.get(sid)
            if net is not None and net.state == HEALTHY and not net.throttle:
                flag["clean"] = flag.get("clean", 0.0) + TICK
            if flag.get("clean", 0.0) >= FLAG_CLEAN or epoch - float(flag.get("at") or 0) > FLAG_MAX_AGE:
                del self.flags[sid]
                changed = True
        return changed

    def _view(self, net: Network, now: float, recent: dict[str, Any]) -> dict[str, Any]:
        s = window_stats(net.sends, net.confirms, net.misses, net.calls, net.dropouts, now, WINDOW)
        saved = self.saved.get(net.id) or {}
        return {
            "id": net.id, "name": net.name, "integration": net.integration, "lights": net.lights,
            "state": net.state, "reasons": list(net.reasons),
            "typical_ms": _ms(_median(net.base_delay)), "current_ms": _ms(recent["median"]),
            "median_ms": _ms(s["median"]), "p90_ms": _ms(s["p90"]),
            "unconfirmed_pct": round(100 * s["unconfirmed"], 1), "rate": round(s["rate"], 2),
            "peak_rate": round(s["peak_rate"], 2), "errors": s["errors"], "rate_limits": s["rate_limits"],
            "dropouts": s["dropouts"], "throttled": net.throttle is not None,
            "throttled_since": _iso(net.throttle_since_epoch) if net.throttle and net.throttle_since_epoch else None,
            "throttle_rate": round(net.throttle["rate"], 2) if net.throttle else None,
            "learned_rate": saved.get("rate"), "learned_date": saved.get("date"),
            "issue": net.issue,
        }

    # -------------------------------------------------------------- read out
    def networks(self) -> list[dict[str, Any]]:
        """Per-network health for the payload (networks with managed lights, or measured lately)."""
        out = []
        for net in self.nets.values():
            if not net.lights and not net.sends:
                continue
            out.append(net.view or {
                "id": net.id, "name": net.name, "integration": net.integration, "lights": net.lights,
                "state": net.state, "reasons": [], "typical_ms": _ms(_median(net.base_delay)), "current_ms": None,
                "median_ms": None, "p90_ms": None, "unconfirmed_pct": 0.0, "rate": 0.0, "peak_rate": 0.0,
                "errors": 0, "rate_limits": 0, "dropouts": 0, "throttled": False, "throttled_since": None,
                "throttle_rate": None, "learned_rate": (self.saved.get(net.id) or {}).get("rate"),
                "learned_date": (self.saved.get(net.id) or {}).get("date"), "issue": False,
            })
        return sorted(out, key=lambda v: v["name"].casefold())

    def scene_flags(self) -> list[dict[str, Any]]:
        return sorted(({k: v for k, v in f.items() if k != "clean"} for f in self.flags.values()),
                      key=lambda f: -float(f.get("at") or 0))

    def flagged_names(self, nid: str) -> list[str]:
        return [f.get("scene_name") or f["scene_id"] for f in self.flags.values() if f.get("network") == nid]

    def export(self) -> dict[str, Any]:
        return {"networks": self.saved, "flags": self.flags}


# ---------------------------------------------------------------- the map (registries; on reload only)
def build_network_map(hass: Any, lights: Iterable[str]) -> tuple[dict[str, str], dict[str, str], dict[str, str], dict[str, tuple[str, str]]]:
    """light -> network id, light -> device id, device -> network id (for dropouts) and network id -> (name,
    integration). A network is an integration plus the bridge/coordinator its devices hang off (`via_device`),
    else the integration's config entry."""
    from homeassistant.helpers import device_registry as dr, entity_registry as er  # noqa: PLC0415

    ent_reg, dev_reg = er.async_get(hass), dr.async_get(hass)
    light_net: dict[str, str] = {}
    light_dev: dict[str, str] = {}
    hubs: dict[str, str] = {}
    names: dict[str, tuple[str, str]] = {}
    for e in lights:
        entry = ent_reg.async_get(e)
        if entry is None:
            light_net[e] = OTHER
            names.setdefault(OTHER, ("Other lights", OTHER))
            continue
        dev = dev_reg.async_get(entry.device_id) if entry.device_id else None
        hub = dev_reg.async_get(dev.via_device_id) if dev and dev.via_device_id else None
        nid = f"{entry.platform}:{hub.id if hub else entry.config_entry_id or 'none'}"
        light_net[e] = nid
        if dev:
            light_dev[e] = dev.id
        if hub:
            hubs[hub.id] = nid
        if nid not in names:
            label = INTEGRATION_NAMES.get(entry.platform, entry.platform)
            where = (hub.name_by_user or hub.name) if hub else None
            if where is None and entry.config_entry_id and (ce := hass.config_entries.async_get_entry(entry.config_entry_id)):
                where = ce.title
            names[nid] = (f"{label}: {where}" if where and where.casefold() != label.casefold() else label, entry.platform)
    device_net = dict(hubs)
    if hubs:
        # devices by config entry (using dev_reg.devices as a mapping is deprecated)
        for ce in hass.config_entries.async_entries():
            for d in dr.async_entries_for_config_entry(dev_reg, ce.entry_id):
                if d.via_device_id in hubs:
                    device_net[d.id] = hubs[d.via_device_id]
    return light_net, light_dev, device_net, names
