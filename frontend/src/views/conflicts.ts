/**
 * Possible conflicts: finds automations, scripts, scenes and Adaptive Lighting switches that may
 * fight Light Manager in a room (via Home Assistant's "Related" search plus a read of their
 * actions), and the "Add this room to a dashboard" tip.
 */

import { html, nothing } from "lit";
import { friendly } from "../util";
import { View } from "./view";

export class ConflictsView extends View {
  /** Find automations, scripts, scenes and Adaptive Lighting that may fight Light Manager in a room. */
  async _scanConflicts(roomId: string) {
    const st = this.s._rs(roomId);
    const room = this.s.room(roomId);
    if (!st || !room) return;
    this.s._conflicts = { ...this.s._conflicts, [roomId]: { loading: true, items: [] } };
    const lights = st.lights;
    const relays = (room.relays || []).flatMap((x) => [x.entity_id, x.detach_entity].filter(Boolean) as string[]);
    const linked = this.s.bindings.filter((b) => b.rooms.includes(roomId));
    const ctrlEntities = linked.flatMap((b) => [b.config?.entity_id, ...(b.config?.entities || [])].filter(Boolean));
    const ctrlDevices = linked.map((b) => b.config?.trigger?.device_id).filter(Boolean);
    // Configured relays count fully. Without any, detected relay candidates are only a guess:
    // a multi-channel switch may power other rooms on its other channels.
    const candidates = relays.length ? [] : (st.relay_candidates || []).flatMap((c) => [c.entity_id, c.detach_entity]).filter((e): e is string => !!e);
    const targets = new Set([...lights, ...relays]);
    // An automation can also name these lights by device, entity-registry id, area or floor.
    if (!this.s._regIds) {
      try {
        const reg = await this.hass.callWS({ type: "config/entity_registry/list" });
        this.s._regIds = Object.fromEntries(reg.map((e: any) => [e.id, e.entity_id]));
      } catch { this.s._regIds = {}; }
    }
    const regIdOf = Object.fromEntries(Object.entries(this.s._regIds || {}).map(([id, eid]) => [eid, id]));
    const deviceIds = [...targets].map((e) => this.hass.entities?.[e]?.device_id).filter(Boolean) as string[];
    const area = room.area_id || undefined;
    const floor = area ? this.hass.areas?.[area]?.floor_id : undefined;
    // Strong matches name these exact lights/relays (or their area/floor). A device id alone is weak:
    // a multi-channel switch has other channels that may drive a different room.
    const strong = [...targets, ...[...targets].map((e) => regIdOf[e]).filter(Boolean), area, floor].filter(Boolean) as string[];
    const weak = deviceIds;
    const guessed = [...candidates, ...candidates.map((e) => regIdOf[e]).filter(Boolean)] as string[];
    type Group = "turns" | "control" | "mentions";
    const found = new Map<string, { entity: string; group: Group; note?: string }>();
    const add = (entity: string, group: Group, note?: string) => {
      const rank = { turns: 0, control: 1, mentions: 2 };
      const cur = found.get(entity);
      if (!cur || rank[group] < rank[cur.group]) found.set(entity, { entity, group, note });
    };
    const related = async (item_type: string, item_id: string) => {
      try { return await this.hass.callWS({ type: "search/related", item_type, item_id }); } catch { return {}; }
    };
    const fromTargets: string[] = [];
    for (const e of [...targets, ...candidates]) {
      const r = await related("entity", e);
      for (const kind of ["automation", "script", "scene"]) fromTargets.push(...(r[kind] || []));
    }
    if (area) {
      const r = await related("area", area);
      for (const kind of ["automation", "script", "scene"]) fromTargets.push(...(r[kind] || []));
    }
    for (const d of deviceIds) {
      const r = await related("device", d);
      for (const kind of ["automation", "script", "scene"]) fromTargets.push(...(r[kind] || []));
    }
    // Floor-wide automations (e.g. "all ground floor lights off") aren't linked to the area,
    // so also read every automation/script and keep those whose actions name the floor.
    const related_ = new Set(fromTargets);
    const sweep = floor ? Object.keys(this.hass.states).filter((e) => e.startsWith("automation.") || e.startsWith("script.")) : [];
    for (const e of ctrlEntities) {
      const r = await related("entity", e);
      for (const a of [...(r.automation || []), ...(r.script || [])]) add(a, "control");
    }
    for (const d of ctrlDevices) {
      const r = await related("device", d);
      for (const a of [...(r.automation || []), ...(r.script || [])]) add(a, "control");
    }
    // Does it actually switch these lights, or only mention them (e.g. as a condition)?
    const isOurs = (e: string) => this.hass.entities?.[e]?.platform === "light_manager";
    for (const e of new Set([...fromTargets, ...sweep])) {
      if (isOurs(e)) continue;
      const s = this.hass.states[e];
      if (e.startsWith("scene.")) { add(e, "turns"); continue; } // HA scenes always set light states
      let body = "";
      try {
        if (e.startsWith("automation.") && s?.attributes?.id) {
          const cfg = (await this.hass.callWS({ type: "automation/config", entity_id: e })).config || {};
          body = JSON.stringify(cfg.actions || cfg.action || []);
        } else if (e.startsWith("script.")) {
          const cfg = (await this.hass.callWS({ type: "script/config", entity_id: e })).config || {};
          body = JSON.stringify(cfg.sequence || []);
        }
      } catch { body = "?"; }
      const has = (t: string) => body.includes(`"${t}"`);
      if (strong.some(has) || (body === "?" && related_.has(e))) add(e, "turns");
      else if (guessed.some(has)) add(e, "mentions", "uses a switch channel that might power these lights");
      else if (related_.has(e) || weak.some(has)) add(e, "mentions"); // linked, but doesn't switch these lights
    }
    // Hue room scenes point at the Hue room, not at the light entities.
    const names = [this.s._roomName(roomId), area ? this.hass.areas?.[area]?.name : ""].filter(Boolean).map((n) => n!.toLowerCase());
    for (const [e, s] of Object.entries(this.hass.states) as [string, any][]) {
      if (e.startsWith("scene.") && !isOurs(e) && names.includes(String(s.attributes?.group_name || "").toLowerCase())) add(e, "turns");
    }
    for (const [e, s] of Object.entries(this.hass.states) as [string, any][]) {
      if (e.startsWith("switch.adaptive_lighting_") && !/sleep_mode|adapt_|_brightness|_color/.test(e.replace("switch.adaptive_lighting_", "x_"))
          && (s.attributes?.configured_lights || []).some((l: string) => lights.includes(l))) add(e, "turns");
    }
    this.s._conflicts = { ...this.s._conflicts, [roomId]: { loading: false, items: [...found.values()] } };
  }

  /** Rows as shown: Hue room scenes collapse into one row each, so counts match the screen. */
  _conflictCount(roomId: string, groups: string[] = ["turns", "control"]): number {
    const items = this.s._conflicts?.[roomId]?.items || [];
    return this._groupHueScenes(items.filter((x) => groups.includes(x.group))).length;
  }

  /** Collapse Hue room scenes (they come in dozens) into one expandable row per Hue room. */
  _groupHueScenes(items: { entity: string; note?: string }[]): { entity: string; note?: string; hue?: { room: string; items: string[] } }[] {
    const hue = new Map<string, string[]>();
    const rest: { entity: string; note?: string; hue?: { room: string; items: string[] } }[] = [];
    for (const it of items) {
      const room = this.hass.states[it.entity]?.attributes?.group_name;
      if (it.entity.startsWith("scene.") && room) hue.set(room, [...(hue.get(room) || []), it.entity]);
      else rest.push(it);
    }
    return [...rest, ...[...hue].map(([room, list]) => ({ entity: list[0], hue: { room, items: list } }))];
  }

  _conflictLink(e: string): string | undefined {
    const s = this.hass.states[e];
    if (e.startsWith("automation.") && s?.attributes?.id) return `/config/automation/edit/${s.attributes.id}`;
    if (e.startsWith("script.")) return `/config/script/edit/${e.slice(7)}`;
    if (e.startsWith("scene.") && s?.attributes?.id) return `/config/scene/edit/${s.attributes.id}`;
    return undefined;
  }

  async _toggleConflict(e: string) {
    const on = this.hass.states[e]?.state === "on";
    const domain = e.split(".")[0];
    await this.hass.callService(domain, on ? "turn_off" : "turn_on", { entity_id: e });
    this.s._showToast(`${friendly(this.hass, e)} ${on ? "disabled" : "enabled"}`, () =>
      this.hass.callService(domain, on ? "turn_on" : "turn_off", { entity_id: e }));
  }

  /** Grouped conflict list with Open and Disable/Enable (automations and switches only; never edits them). */
  _renderConflicts(roomId: string, compact = false) {
    const c = this.s._conflicts?.[roomId];
    if (!c) return html`<div class="row"><span class="grow muted small">Older automations, scripts or scenes may still switch these lights. Light Manager then backs off.</span>
      <button class="btn small" @click=${() => this._scanConflicts(roomId)}><ha-icon icon="mdi:magnify"></ha-icon>Check</button></div>`;
    if (c.loading) return html`<div class="muted small">Checking automations, scripts and scenes…</div>`;
    if (!c.items.length) return html`<div class="muted small">No automations, scripts or scenes found that switch these lights. ✓</div>`;
    const groups: [string, string, boolean][] = [["turns", "Turns these lights on or off", true], ["control", "Uses a switch or sensor that is now a Light Manager control", true], ["mentions", "Only mentions them", false]];
    return html`${groups.map(([g, label, open]) => {
      const items = c.items.filter((x) => x.group === g);
      if (!items.length) return nothing;
      return html`<details class="conflicts" ?open=${open && !compact}>
        <summary><b>${label}</b> <span class="muted small">(${this._groupHueScenes(items).length})</span></summary>
        <div class="card list">${this._groupHueScenes(items).map(({ entity: e, hue, note }) => {
          if (hue) return html`<details class="huegroup"><summary class="row listrow"><ha-icon icon="mdi:palette-outline" class="muted"></ha-icon>
            <span class="grow">Hue scenes for ${hue.room} (${hue.items.length})<br /><small class="muted">Hue room scenes set these lights when activated</small></span></summary>
            ${hue.items.map((x) => html`<div class="row listrow sub"><span class="grow">${friendly(this.hass, x)}</span></div>`)}</details>`;
          const s = this.hass.states[e];
          const link = this._conflictLink(e);
          const canToggle = e.startsWith("automation.") || e.startsWith("switch.");
          const last = s?.attributes?.last_triggered;
          return html`<div class="row listrow">
            <ha-icon icon=${e.startsWith("automation.") ? "mdi:robot-outline" : e.startsWith("script.") ? "mdi:script-text-outline" : e.startsWith("scene.") ? "mdi:palette-outline" : "mdi:theme-light-dark"} class="muted"></ha-icon>
            <span class="grow">${friendly(this.hass, e)}<br /><small class="muted">${note ? `${note} · ` : ""}${e.startsWith("switch.adaptive") ? "Adaptive Lighting" : e.split(".")[0]}${last ? ` · last ran ${new Date(last).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}` : ""}</small></span>
            ${canToggle ? html`<span class="chip ${s?.state === "on" ? "" : "warn"}">${s?.state === "on" ? "enabled" : "disabled"}</span>` : nothing}
            ${link ? html`<a class="btn small" href=${link} target="_blank" rel="noopener">Open</a>` : nothing}
            ${canToggle ? html`<button class="btn small" @click=${() => this._toggleConflict(e)}>${s?.state === "on" ? "Disable" : "Enable"}</button>` : nothing}
          </div>`;
        })}</div></details>`;
    })}
    <button class="linkbtn small" @click=${() => this._scanConflicts(roomId)}>Check again</button>`;
  }

  /** Entity ids and copyable tile-card YAML for putting this room on a dashboard. */
  _renderDashboardTip(roomId: string, inline = false) {
    const st = this.s._rs(roomId);
    if (!st?.select_entity) return nothing;
    const yaml = `type: tile\nentity: ${st.select_entity}\nfeatures:\n  - type: select-options`;
    const copy = (t: string) => { navigator.clipboard?.writeText(t); this.s._showToast("Copied"); };
    const body = html`
      <div class="muted small">Light Manager cards (room button, slider, toggle, full and compact controls) are in the card picker: search "Light Manager" and pick this room. For other cards:</div>
      <div class="row wrap"><span class="muted small">Scene picker:</span><code>${st.select_entity}</code>
        <button class="btn small" @click=${() => copy(st.select_entity!)}>Copy</button></div>
      ${st.scene_entities?.length ? html`<div class="row wrap"><span class="muted small">Scene buttons (starred scenes):</span>
        ${st.scene_entities.map((e) => html`<code>${e}</code>`)}</div>` : nothing}
      <div class="muted small">Tile card with a scene drop-down:</div>
      <pre>${yaml}</pre>
      <div><button class="btn small" @click=${() => copy(yaml)}><ha-icon icon="mdi:content-copy"></ha-icon>Copy card YAML</button>
        <span class="muted small">Dashboard → Edit → Add card → Manual. More examples (Hue-Like, Bubble, Mushroom) are in the README.</span></div>`;
    return inline ? html`<div class="tip section">${body}</div>` : html`<details class="section tip">
      <summary><b>Add this room to a dashboard</b> <span class="muted small">— scene picker and scene buttons for any card</span></summary>${body}</details>`;
  }
}
