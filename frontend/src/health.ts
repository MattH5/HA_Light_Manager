/**
 * Network health wording (e1): the Settings card lines, scene flags and the scene editor's load suggestions.
 * Wording limits: Light Manager only counts its own commands, so a network "is busy"; a scene never "caused" it.
 */

import type { NetworkHealth, SceneFlag, SceneLoadTip } from "./types";

/** 0.2 s, 1.6 s, 12 s; under 0.1 s for very quick networks. */
export function secs(ms: number | null | undefined): string {
  if (ms == null) return "";
  if (ms < 100) return "under 0.1 s";
  const s = ms / 1000;
  return `${s < 10 ? Math.round(s * 10) / 10 : Math.round(s)} s`;
}

/** Commands a second, rounded so it reads naturally ("0.4", "3", "14"). */
export function perSec(n: number): string {
  return String(n < 1 ? Math.round(n * 10) / 10 : Math.round(n));
}

/** Local clock time of an ISO timestamp (21:14), or the date when it isn't today. */
export function when(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** The state word shown first on a network's line. */
export const STATE_WORD: Record<NetworkHealth["state"], string> = { healthy: "OK", strained: "Busy", overloaded: "Very busy" };

/** One network's line: healthy "OK · normally 0.2 s · up to 14 commands a second lately"; busy "normally 0.2 s,
 *  now 1.6 s; 4% unconfirmed in the last 5 min; changing scenes slowed since 21:14". */
export function netLine(n: NetworkHealth, now = new Date()): string {
  const parts: string[] = [];
  if (n.state === "healthy" && !n.throttled) {
    if (n.typical_ms != null) parts.push(`normally ${secs(n.typical_ms)}`);
    if (n.peak_rate >= 0.5) parts.push(`up to ${perSec(n.peak_rate)} commands a second lately`);
    return parts.length ? parts.join(" · ") : "No commands measured yet";
  }
  const delay = [n.typical_ms != null ? `normally ${secs(n.typical_ms)}` : "", n.current_ms != null ? `now ${secs(n.current_ms)}` : ""]
    .filter(Boolean).join(", ");
  if (delay) parts.push(delay);
  if (n.unconfirmed_pct >= 1) parts.push(`${Math.round(n.unconfirmed_pct)}% unconfirmed in the last 5 min`);
  if (n.rate_limits) parts.push(`asked to slow down ${n.rate_limits === 1 ? "once" : `${n.rate_limits} times`}`);
  else if (n.errors) parts.push(`${n.errors} command${n.errors === 1 ? "" : "s"} not delivered`);
  if (n.dropouts) parts.push(`${n.dropouts} other device${n.dropouts === 1 ? "" : "s"} dropped out`);
  parts.push(n.throttled ? `changing scenes slowed since ${when(n.throttled_since, now)}` : "the network is busy");
  return parts.join("; ");
}

/** A scene's flag: "Zigbee (ZHA) was busy while this ran in Lounge on 12 Dec: about 14 commands a second across 8 lights." */
export function flagLine(f: SceneFlag, now = new Date()): string {
  const d = f.date ? new Date(f.date) : undefined;
  const day = d && !Number.isNaN(d.getTime())
    ? d.toDateString() === now.toDateString() ? "today" : `on ${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : "";
  const where = f.room_name ? ` in ${f.room_name}` : "";
  const load = [f.rate ? `about ${perSec(f.rate)} commands a second` : "", f.lights ? `across ${f.lights} light${f.lights === 1 ? "" : "s"}` : ""]
    .filter(Boolean).join(" ");
  return `${f.network_name || "A light network"} was busy while this ran${where}${day ? ` ${day}` : ""}${load ? `: ${load}` : ""}.`;
}

/** A flag under its network in Settings: "Aurora in Lounge today: about 14 commands a second across 8 lights". */
export function flagShort(f: SceneFlag, name: string, now = new Date()): string {
  const full = flagLine(f, now);
  const rest = full.slice(full.indexOf(" was busy while this ran") + " was busy while this ran".length).replace(/\.$/, "");
  return `${name}${rest}`;
}

/** Short tag for a flagged scene's tile. */
export const FLAG_TAG = "Network busy";

/** A fix suggestion from light_manager/scene_load, in words. */
export function tipText(t: SceneLoadTip): string {
  switch (t.code) {
    case "longer_interval": return `Change colours every ${t.interval} s or slower: about half the commands.`;
    case "together": return `"All together" sends one command per change to all the lights${t.rate != null ? ` (about ${perSec(t.rate)} a second)` : ""}.`;
    case "flicker_fewer_lights": return `Flicker on fewer lights (about ${t.lights}), for example only the accent lights.`;
    case "flicker_slower": return `A ${t.speed} flicker sends fewer commands.`;
    default: return "";
  }
}
