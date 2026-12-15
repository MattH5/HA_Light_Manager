/**
 * The card editor and the "Light Manager rooms" section editor. A separate chunk of the cards bundle (C3): the cards
 * load on every Home Assistant page, the editors only when a dashboard editor asks for them (`getConfigElement()`).
 */

import { LitElement, html, css, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { CARD_TYPES, type CardType } from "../cardtypes";
import { startSort } from "../sortable";
import { sectionRooms, STRATEGY_TYPE, type SectionConfig } from "./strategy";

type Hass = any;
interface CardConfig { type: string; entity: string; name?: string; brightness?: boolean }

// ---------------------------------------------------------------- GUI editor (shared)
class LmCardEditor extends LitElement {
  static properties = { hass: { attribute: false }, _config: { state: true } };
  declare hass: Hass;
  declare _config: CardConfig;

  setConfig(config: CardConfig) { this._config = config; }

  private _set(patch: Partial<CardConfig>) {
    this._config = { ...this._config, ...patch };
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
  }

  render() {
    if (!this.hass || !this._config) return nothing;
    const rooms = Object.keys(this.hass.states)
      .filter((e) => e.startsWith("select.") && this.hass.states[e].attributes?.room_id && this.hass.states[e].attributes?.scenes)
      .sort((x, y) => String(this.hass.states[x].attributes.room_name).localeCompare(String(this.hass.states[y].attributes.room_name)));
    const isHue = this._config.type?.endsWith("light-manager-hue-card");
    const isTog = /light-manager-(icon-)?toggle-card$/.test(this._config.type || "");
    return html`
      <label>Room
        <select @change=${(e: any) => this._set({ entity: e.target.value })}>
          <option value="" ?selected=${!this._config.entity}>Pick a room…</option>
          ${rooms.map((e) => html`<option value=${e} ?selected=${e === this._config.entity}>${this.hass.states[e].attributes.room_name}</option>`)}
        </select></label>
      <label>Name (optional)
        <input type="text" .value=${this._config.name || ""} placeholder=${this.hass.states[this._config.entity]?.attributes?.room_name || ""}
          @change=${(e: any) => this._set({ name: e.target.value || undefined })} /></label>
      ${isHue ? html`<label class="check"><input type="checkbox" .checked=${!!this._config.brightness}
          @change=${(e: any) => this._set({ brightness: e.target.checked })} />Full controls: show the brightness bar (off = Compact controls, one row)</label>` : nothing}
      ${isTog ? html`<label class="check"><input type="checkbox" .checked=${this._config.type.includes("icon-toggle")}
          @change=${(e: any) => this._set({ type: `custom:light-manager-${e.target.checked ? "icon-" : ""}toggle-card` })} />Room icon: show the room's icon instead of the bulb and name</label>` : nothing}
      <p>Scenes, plan and favourites come from Light Manager.</p>`;
  }

  static styles = css`
    :host { display: flex; flex-direction: column; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    label.check { flex-direction: row; align-items: center; gap: 8px; }
    select, input[type="text"] { font: inherit; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); }
    p { margin: 0; font-size: 12px; opacity: 0.7; }
  `;
}

/** The section's visual editor: heading, all rooms or only some, a default card style, and the rooms in order. */
class LightManagerSectionEditor extends LitElement {
  static properties = { hass: { attribute: false }, _config: { state: true } };
  declare hass: Hass;
  declare _config: SectionConfig;

  setConfig(config: SectionConfig) { this._config = { ...config, type: config?.type || STRATEGY_TYPE }; }

  private _set(p: Partial<SectionConfig>) {
    const next: SectionConfig = { ...this._config, ...p };
    if (!next.title) delete next.title;
    if (!next.only_listed) delete next.only_listed;
    this._config = next;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }

  /** Every room in the section's order, with its own style if it has one. */
  private _rows() {
    const cfg = { ...this._config, only_listed: false };
    const own = new Map((this._config.rooms || []).map((x) => [x.room, x.card]));
    return sectionRooms(cfg, this.hass).map((r) => ({ ...r, own: own.get(r.id) }));
  }

  private _setRoom(id: string, card: CardType | "") {
    const rows = this._rows();
    this._set({ rooms: rows.map((r) => ({ room: r.id, ...(r.id === id ? (card ? { card } : {}) : r.own ? { card: r.own } : {}) })) });
  }

  private _order(order: string[]) {
    const own = new Map(this._rows().map((r) => [r.id, r.own]));
    this._set({ rooms: order.map((id) => ({ room: id, ...(own.get(id) ? { card: own.get(id) } : {}) })) });
  }

  render() {
    if (!this._config) return nothing;
    const c = this._config;
    const def = c.card || "room";
    const rows = this._rows();
    const styles = CARD_TYPES.filter((t) => t.id !== "none");
    return html`
      <label class="field">Heading<input type="text" placeholder="None" .value=${c.title || ""} @change=${(e: any) => this._set({ title: e.target.value.trim() })} /></label>
      <div class="seg" role="radiogroup" aria-label="Rooms">
        ${[[false, "All rooms"], [true, "Only these rooms"]].map(([v, t]) => html`<button role="radio" aria-checked=${!!c.only_listed === v ? "true" : "false"}
          class=${!!c.only_listed === v ? "on" : ""} @click=${() => this._set(v ? { only_listed: true, rooms: rows.map((r) => ({ room: r.id, ...(r.own ? { card: r.own } : {}) })) } : { only_listed: false })}>${t}</button>`)}
      </div>
      <label class="field">Card for ${c.only_listed ? "these rooms" : "rooms, including new ones"}
        <select @change=${(e: any) => this._set({ card: e.target.value })}>${styles.map((t) => html`<option value=${t.id} ?selected=${t.id === def}>${t.label}</option>`)}</select></label>
      <div class="list" data-roomlist>${repeat(rows, (r) => r.id, (r) => html`<div class="row ${r.card === "none" ? "out" : ""}" data-key=${r.id}>
        <button class="handle" aria-label="Move ${r.name}" @pointerdown=${(e: PointerEvent) => startSort(e, { onDrop: (o) => this._order(o) })}>☰</button>
        <span class="name">${r.name}</span>
        <select aria-label="Card for ${r.name}" @change=${(e: any) => this._setRoom(r.id, e.target.value)}>
          <option value="" ?selected=${!r.own}>Same as above</option>
          ${CARD_TYPES.map((t) => html`<option value=${t.id} ?selected=${r.own === t.id}>${t.short}</option>`)}
        </select></div>`)}</div>
      ${!rows.length ? html`<div class="note">No Light Manager rooms yet.</div>` : nothing}
      <div class="note">Updates by itself when you add or change rooms. To edit cards one by one, use HA's "Take control" or the dashboard maker.</div>`;
  }

  static styles = css`
    :host { display: flex; flex-direction: column; gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--secondary-text-color); }
    input, select { font: inherit; font-size: 14px; color: var(--primary-text-color); background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, #ccc); border-radius: 12px; padding: 10px 12px; min-height: 44px; box-sizing: border-box; }
    .seg { display: flex; gap: 4px; padding: 4px; border-radius: 22px; background: var(--secondary-background-color, #eee); }
    .seg button { flex: 1; min-height: 36px; border: 0; border-radius: 18px; background: none; font: inherit; font-size: 13px; color: var(--primary-text-color, #1d1d1f); cursor: pointer; }
    .seg button.on { background: var(--primary-text-color, #1d1d1f); color: var(--card-background-color, #fff); }
    .list { display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: var(--secondary-background-color, #eee); }
    .row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; min-height: 48px; background: var(--secondary-background-color, #eee);
      border-bottom: 1px solid var(--divider-color, #ddd); }
    .row:last-child { border-bottom: 0; }
    .row.out .name { opacity: .5; }
    .handle { width: 44px; height: 44px; border: 0; background: none; color: var(--secondary-text-color); font-size: 18px; cursor: grab; touch-action: none; }
    .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
    .row select { width: 46%; max-width: 200px; min-height: 40px; padding: 6px 8px; }
    .note { font-size: 12px; color: var(--secondary-text-color); }
  `;
}

const define = (name: string, cls: CustomElementConstructor) => { if (!customElements.get(name)) customElements.define(name, cls); };
define("light-manager-card-editor", LmCardEditor);
define("light-manager-section-editor", LightManagerSectionEditor);
