/**
 * Room settings: lights with their main/accent role and brightness trim, the Day and Night brightness
 * adjustments, and the advanced options (lights from other areas, wall switch power/relays, fades).
 */

import { html, nothing } from "lit";
import type { Room } from "../types";
import { friendly } from "../util";
import { reactive } from "../store";
import { View } from "./view";

/** Help text for the room's brightness adjustment: normal fine-tuning, not a correction. */
export const BRIGHTNESS_HELP = "Added to every scene's brightness in this room: with +10, a scene at 25% gives 35%. Use it to balance rooms against each other.";

/** -50..+50 points on a 1-100 drag bar (0 in the middle), in 1-point steps. */
const adjToBar = (v: number) => 1 + ((v + 50) / 100) * 99;
const adjFromBar = (l: number) => Math.max(-50, Math.min(50, Math.round(-50 + ((l - 1) / 99) * 100)));
export const adjText = (v: number) => (v > 0 ? `+${v}` : `${v}`);

/** 25-150% (trim) on a 1-100 drag bar, in 5% steps. */
const toBar = (v: number, lo: number, hi: number) => 1 + ((v - lo) / (hi - lo)) * 99;
const fromBar = (l: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round((lo + ((l - 1) / 99) * (hi - lo)) / 5) * 5));
const pctText = (v: number) => (v === 100 ? "Normal" : `${v}%`);

export class RoomEditorView extends View {
  /** Room editor: offer switches as lights too. */
  declare _relays?: boolean;
  /** The light whose brightness trim bar is open on the room page / room editor. */
  declare _trimOpen?: string;

  _sharesDeviceWithLight(entityId: string): boolean {
    const dev = this.hass.entities?.[entityId]?.device_id;
    if (!dev) return false;
    return Object.values(this.hass.entities || {}).some((x: any) => x.device_id === dev && x.entity_id.startsWith("light."));
  }

  _relayLabel(entityId: string): string {
    const name = friendly(this.hass, entityId);
    const dev = this.hass.devices?.[this.hass.entities?.[entityId]?.device_id];
    const devName = dev?.name_by_user || dev?.name;
    // "Lounge switch Switch 2" -> "Lounge switch · Switch 2"
    if (devName && name.startsWith(devName) && name.length > devName.length) return `${devName} · ${name.slice(devName.length).trim()}`;
    return name;
  }

  /** Wall switch power: detected detachable-relay switches, per-relay mode, start-up wait and smart-mode keep-on. */
  _relayEditor(r: Room, patch: (p: Partial<Room>) => void = (p) => this.s._patch(p)) {
    const st = this.s._rs(r.id);
    const relays = r.relays || [];
    const setRelay = (i: number, p: Record<string, any>) => {
      const list = [...relays]; list[i] = { ...list[i], ...p }; patch({ relays: list });
    };
    const suggestions = (st?.relay_candidates || []).filter((c) => !relays.some((x) => x.entity_id === c.entity_id));
    const label = (e: string) => st?.relay_labels?.[e] || (st?.relay_candidates || []).find((c) => c.entity_id === e)?.label || this._relayLabel(e);
    // one hint per multi-gang device, above its first suggestion
    const hinted = new Set<string>();
    const gangHint = (c: (typeof suggestions)[number]) => {
      if (!c.gangs || c.gangs < 2 || !c.device_id || hinted.has(c.device_id)) return nothing;
      hinted.add(c.device_id);
      return html`<div class="muted small" data-ganghint>This switch has ${c.gangs} gangs. Add the one that powers these lights.</div>`;
    };
    return html`<div class="section">
      <div><h3>Wall switch power</h3><div class="muted small">If a wall switch cuts power to these smart bulbs, Light Manager turns it back on before turning the lights on.</div></div>
      ${suggestions.map((c) => html`${gangHint(c)}<div class="row suggest">
        <ha-icon icon="mdi:lightbulb-auto-outline"></ha-icon>
        <span class="grow small">Found <b>${label(c.entity_id)}</b></span>
        <button class="btn small primary" @click=${() => patch({ relays: [...relays, { entity_id: c.entity_id, detach_entity: c.detach_entity, mode: "ensure_on", keep_detached: true }] })}>Add</button>
      </div>`)}
      ${relays.map((x, i) => html`<div class="relay">
        <div class="row"><ha-icon icon="mdi:electric-switch"></ha-icon><b class="grow">${label(x.entity_id)}</b>
          <span class="chip">${this.hass.states[x.entity_id]?.state || "?"}</span>
          <button class="icon-btn" aria-label="Remove ${label(x.entity_id)}" title="Remove"
            @click=${() => patch({ relays: relays.filter((_, j) => j !== i) })}><ha-icon icon="mdi:delete-outline"></ha-icon></button></div>
        <select @change=${(e: any) => setRelay(i, { mode: e.target.value })}>
          <option value="ensure_on" ?selected=${x.mode !== "keep_on"}>Turn power on before turning lights on</option>
          <option value="keep_on" ?selected=${x.mode === "keep_on"}>Keep power always on</option>
        </select>
        ${this.s._number("Wait after power comes on", x.settle ?? 3, (v) => setRelay(i, { settle: v }), "seconds (bulb start-up time)", 0, 0.5)}
        ${x.detach_entity ? html`<label class="row small"><input type="checkbox" .checked=${!!x.keep_detached} @change=${(e: any) => setRelay(i, { keep_detached: e.target.checked })} />
          Keep the switch in smart mode (${friendly(this.hass, x.detach_entity)})</label>` : nothing}
      </div>`)}
      <details><summary class="muted small">Add another switch manually</summary>
        <lm-entity-picker .hass=${this.hass} .domains=${["switch"]} .filter=${(e: string) => !this.hass.entities?.[e]?.entity_category}
          @value-changed=${(e: any) => e.detail.value && patch({ relays: [...relays, { entity_id: e.detail.value, mode: "ensure_on" }] })}></lm-entity-picker>
      </details>
    </div>`;
  }

  /** A drag bar for a percentage between lo and hi (trims). */
  _pctBar(key: string, label: string, value: number, lo: number, hi: number, commit: (v: number) => void) {
    return this.v.scenes._bar(key, label, "#ffc982", value, pctText, commit, (v) => toBar(v, lo, hi), (l) => fromBar(l, lo, hi));
  }

  /** "Lights blend between the two through dusk and dawn (about 25 minutes here)". */
  _twilightHint(): string {
    const m = this.s._config?.status?.daylight?.twilight_minutes;
    return `Lights blend between the two through dusk and dawn${m ? ` (about ${m} minutes here)` : ""}.`;
  }

  /** A brightness adjustment bar, -50..+50 centred on 0. */
  _adjustBar(key: string, label: string, value: number, commit: (v: number) => void) {
    return this.v.scenes._bar(key, label, "#ffc982", value, adjText, commit, adjToBar, adjFromBar, "centred");
  }

  /** The Day and Night brightness adjustments (always shown), with the help and twilight hints. */
  _dayNight(r: Room, patch: (p: Partial<Room>) => void) {
    const key = r.id || "new";
    return html`<div class="adjbars">
      ${this._adjustBar(`day.${key}`, "Brightness adjustment - Day", r.adjust_day ?? 0, (v) => patch({ adjust_day: v }))}
      ${this._adjustBar(`night.${key}`, "Brightness adjustment - Night", r.adjust_night ?? 0, (v) => patch({ adjust_night: v }))}
      <div class="muted small">${BRIGHTNESS_HELP} ${this._twilightHint()}</div></div>`;
  }

  /** A light row's "Trim" chip; when open, the trim bar goes under the row (see _trimBar). */
  _trimChip(e: string, r: Room) {
    const t = r.light_trims?.[e] ?? 100;
    return html`<button class="chip trimchip ${this._trimOpen === e ? "on" : ""}" aria-expanded=${this._trimOpen === e ? "true" : "false"}
      title="Brightness trim" @click=${() => (this._trimOpen = this._trimOpen === e ? undefined : e)}>${t === 100 ? "Trim" : `Trim ${t}%`}</button>`;
  }

  /** Brightness trim for one light (25-150%): balances bulbs, on top of the scene and the room. */
  _trimBar(e: string, r: Room, patch: (p: Partial<Room>) => void) {
    if (this._trimOpen !== e) return nothing;
    const t = r.light_trims?.[e] ?? 100;
    return html`<div class="trimrow">${this._pctBar(`trim.${e}`, "Brightness trim", t, 25, 150, (v) => {
        const trims = { ...(r.light_trims || {}) };
        if (v === 100) delete trims[e]; else trims[e] = v;
        patch({ light_trims: trims });
      })}<div class="muted small">Makes this light brighter or dimmer than the others in every scene, e.g. a bright downlight next to dim lamps.</div></div>`;
  }

  /** Full room editor (used for custom rooms): name, icon, lights with roles, brightness and advanced options. */
  _roomEditor(r: Room) {
    const st = this.s._rs(r.id);
    const areaLights = st?.area_lights || [];
    const exclude = r.exclude || [];
    const areaName0 = r.area_id ? this.hass.areas?.[r.area_id]?.name : undefined;
    const isColor = (e: string) => (this.hass.states[e]?.attributes?.supported_color_modes || []).some((m: string) => ["hs", "xy", "rgb", "rgbw", "rgbww"].includes(m));
    const roleOf = (e: string) => r.roles?.[e] || (isColor(e) ? "accent" : "main");
    const lightRow = (e: string, included: boolean, onToggle: (v: boolean) => void, removable = false) => {
      const s = this.hass.states[e];
      return html`<div class="row lightrow ${included ? "" : "off"}">
        ${removable ? nothing : html`<input type="checkbox" .checked=${included} @change=${(ev: any) => onToggle(ev.target.checked)} />`}
        <ha-state-icon .hass=${this.hass} .stateObj=${s}></ha-state-icon>
        <span class="grow">${friendly(this.hass, e)}
          ${s?.state === "unavailable" ? html`<br /><small class="warntext">Offline — check power or Wi-Fi</small>` : nothing}</span>
        ${included && e.startsWith("light.") ? html`<div class="seg mini" title="Main: ceiling and general lights. Accent: lamps, strips, colour.">${["main", "accent"].map((role) => html`<button class=${roleOf(e) === role ? "on" : ""}
          @click=${() => this.s._patch({ roles: { ...(r.roles || {}), [e]: role } })}>${role === "main" ? "Main" : "Accent"}</button>`)}</div>` : nothing}
        ${included && e.startsWith("light.") ? this._trimChip(e, r) : nothing}
        ${removable ? html`<button class="icon-btn" aria-label="Remove ${friendly(this.hass, e)}" title="Remove" @click=${() => onToggle(false)}><ha-icon icon="mdi:close"></ha-icon></button>` : nothing}
      </div>${included ? this._trimBar(e, r, (p) => this.s._patch(p)) : nothing}`;
    };
    return html`
      <div class="row">
        <label class="field grow">Name<input type="text" .value=${r.name || areaName0 || ""} @input=${(e: any) => this.s._patch({ name: e.target.value === areaName0 ? "" : e.target.value })} /></label>
        ${r.area_id ? nothing : html`<div style="width:200px">${this.s._iconField(r.icon, "mdi:sofa", (v) => this.s._patch({ icon: v }))}</div>`}
      </div>
      <div class="row between">
        <div><h3>Light Manager controls this room</h3><div class="muted small">${r.area_id ? `Uses the lights in your "${areaName0 || "?"}" area` : "Custom room (not tied to an area)"}</div></div>
        <label class="switch"><input type="checkbox" .checked=${r.enabled !== false} @change=${(e: any) => this.s._patch({ enabled: e.target.checked })} /><span></span></label>
      </div>
      <div class="section">
        <div><h3>Lights</h3><div class="muted small">${r.area_id ? "New lights added to the area are included automatically. " : ""}Main lights: ceiling and general. Accent: lamps, strips and colour lights.</div></div>
        <div class="lightlist">
          ${areaLights.map((e) => lightRow(e, !exclude.includes(e), (v) => this.s._patch({ exclude: v ? exclude.filter((x) => x !== e) : [...exclude, e] })))}
          ${(r.lights || []).filter((e) => !areaLights.includes(e)).map((e) => lightRow(e, true, () => this.s._patch({ lights: r.lights.filter((x) => x !== e) }), true))}
          ${!areaLights.length && !r.lights?.length ? html`<div class="muted small pad">No lights yet — add some under "More options".</div>` : nothing}
        </div>
      </div>
      ${this._dayNight(r, (p) => this.s._patch(p))}
      <details class="section advanced">
        <summary><b>More options</b> <span class="muted small">— lights from other areas, wall switch power, fades</span></summary>
        ${this._roomAdvanced(r)}
      </details>`;
  }

  /** Lights from other areas, wall switch power, fades. */
  _roomAdvanced(r: Room, patch: (p: Partial<Room>) => void = (p) => this.s._patch(p), withRelays = true) {
    const st = this.s._rs(r.id);
    const areaLights = st?.area_lights || [];
    return html`
        <label class="field">${r.area_id ? "Add lights from other areas" : "Add lights"}
          <lm-entity-picker multiple .hass=${this.hass} .domains=${this._relays || r.lights.some((e) => e.startsWith("switch.")) ? ["light", "switch"] : ["light"]} .value=${r.lights}
            .filter=${(e: string) => !areaLights.includes(e) && (!e.startsWith("switch.") || (!this._sharesDeviceWithLight(e) && !this.hass.entities?.[e]?.entity_category))}
            @value-changed=${(e: any) => patch({ lights: e.detail.value })}></lm-entity-picker>
          <label class="row small"><input type="checkbox" .checked=${!!this._relays} @change=${(e: any) => (this._relays = e.target.checked)} />
            Include switches (for lamps on a smart plug or relay — not switches that power a smart bulb)</label>
        </label>
        ${withRelays ? this._relayEditor(r, patch) : nothing}
        <div class="section">
          <div><h3>Fade</h3><div class="muted small">Leave blank to use the default from Settings (${this.s._config!.settings?.fade_on ?? 1}s on / ${this.s._config!.settings?.fade_off ?? 1}s off).</div></div>
          <div class="row wrap">
            ${this.s._optNumber("Fade on", r.fade_on, (v) => patch({ fade_on: v }), "default")}
            ${this.s._optNumber("Fade off", r.fade_off, (v) => patch({ fade_off: v }), "default")}
          </div>
        </div>
    `;
  }
}

reactive(RoomEditorView, ["_relays", "_trimOpen"]);
