/** Shared panel elements: `lm-entity-picker` (searchable entity list) and `lm-dialog` (modal sheet with focus handling and Escape). */
import { LitElement, html, css, nothing } from "lit";
import { shared } from "./styles";
import type { Hass } from "./types";
import { areaName, entityArea, friendly } from "./util";

/** The focused element, looking inside shadow roots. */
export function deepActive(): HTMLElement | null {
  let a = document.activeElement as HTMLElement | null;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement as HTMLElement;
  return a;
}

const fire = (el: HTMLElement, value: unknown) =>
  el.dispatchEvent(new CustomEvent("value-changed", { detail: { value }, bubbles: true, composed: true }));

/** Searchable entity picker grouped by area. Single or multi select. */
export class LmEntityPicker extends LitElement {
  static properties = {
    hass: { attribute: false },
    domains: { attribute: false },
    value: { attribute: false },
    multiple: { type: Boolean },
    filter: { attribute: false },
    _q: { state: true },
    _open: { state: true },
  };
  declare hass: Hass;
  declare domains: string[];
  declare value: string[] | string | undefined;
  declare multiple: boolean;
  declare filter?: (entityId: string) => boolean;
  declare _q: string;
  declare _open: boolean;

  constructor() {
    super();
    this.domains = [];
    this.multiple = false;
    this._q = "";
    this._open = false;
  }

  private get _selected(): string[] {
    if (!this.value) return [];
    return Array.isArray(this.value) ? this.value : [this.value];
  }

  private _toggle(id: string) {
    if (!this.multiple) {
      fire(this, id);
      this._open = false;
      this._q = "";
      return;
    }
    const sel = this._selected;
    fire(this, sel.includes(id) ? sel.filter((e) => e !== id) : [...sel, id]);
  }

  private _memo?: { key: unknown[]; groups: [string, string[]][] };

  /** Matching entities grouped by area, sorted; rebuilt only when states, search, domains or filter change. */
  private _groups(): [string, string[]][] {
    const key = [this.hass.states, this._q, this.domains.join(), this.filter];
    if (this._memo && this._memo.key.every((k, i) => k === key[i])) return this._memo.groups;
    const q = this._q.toLowerCase();
    const groups = new Map<string, string[]>();
    for (const e of Object.keys(this.hass.states)) {
      if (this.domains.length && !this.domains.includes(e.split(".")[0])) continue;
      if (this.filter && !this.filter(e)) continue;
      const area = areaName(this.hass, entityArea(this.hass, e));
      if (q && !e.includes(q) && !friendly(this.hass, e).toLowerCase().includes(q) && !area.toLowerCase().includes(q)) continue;
      if (!groups.has(area)) groups.set(area, []);
      groups.get(area)!.push(e);
    }
    const sorted = [...groups.entries()].sort(([a], [b]) => (a === "No area" ? 1 : b === "No area" ? -1 : a.localeCompare(b)));
    for (const [, list] of sorted) {
      const name = new Map(list.map((e) => [e, friendly(this.hass, e)]));
      list.sort((a, b) => name.get(a)!.localeCompare(name.get(b)!));
    }
    this._memo = { key, groups: sorted };
    return sorted;
  }

  render() {
    const sel = this._selected;
    const sorted = this._open ? this._groups() : []; // nothing to build while the list is closed
    return html`
      <input
        type="text"
        placeholder=${this.multiple ? "Search to add…" : sel.length ? "Change…" : "Search entities…"}
        .value=${this._q}
        @focus=${() => (this._open = true)}
        @input=${(e: any) => { this._q = e.target.value; this._open = true; }}
      />
      ${this._open
        ? html`<div class="list">
            ${sorted.length === 0 ? html`<div class="muted pad">No matches</div>` : nothing}
            ${sorted.map(
              ([area, list]) => html`
                <div class="group">${area}</div>
                ${list.map(
                  (e) => html`<button class="item ${sel.includes(e) ? "on" : ""}" @click=${() => this._toggle(e)}>
                    <ha-state-icon .hass=${this.hass} .stateObj=${this.hass.states[e]}></ha-state-icon>
                    <span class="grow">${friendly(this.hass, e)}<br /><small class="muted">${e}</small></span>
                    ${sel.includes(e) ? html`<ha-icon icon="mdi:check"></ha-icon>` : nothing}
                  </button>`
                )}
              `
            )}
          </div>
          <div class="row" style="justify-content:flex-end">
            <button class="btn small" @click=${() => { this._open = false; this._q = ""; }}>Done</button>
          </div>`
        : nothing}
      ${sel.length
        ? html`<div class="row wrap selected">
            ${sel.map(
              (e) => html`<span class="chip">
                <ha-state-icon .hass=${this.hass} .stateObj=${this.hass.states[e]}></ha-state-icon>
                ${friendly(this.hass, e)}
                <button class="x" @click=${() => this._toggle(e)} title="Remove" aria-label="Remove ${friendly(this.hass, e)}">✕</button>
              </span>`
            )}
          </div>`
        : nothing}
    `;
  }

  static styles = [
    shared,
    css`
      :host { display: flex; flex-direction: column; gap: 8px; }
      .selected { gap: 6px; }
      .x { opacity: 0.6; padding: 0 0 0 2px; font-size: 12px; }
      .x:hover { opacity: 1; }
      .list {
        max-height: 280px; overflow: auto; border: 1px solid var(--lm-divider);
        border-radius: 10px; background: var(--lm-bg);
      }
      .group {
        position: sticky; top: 0; background: var(--lm-card); padding: 6px 12px;
        font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--lm-muted);
      }
      .item { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; padding: 8px 12px; }
      .item:hover { background: var(--lm-chip); }
      .item.on { color: var(--lm-accent); }
      .pad { padding: 12px; }
      ha-state-icon { --mdc-icon-size: 18px; }
    `,
  ];
}

/** Open dialogs, newest last: Escape closes only the top one. */
const openDialogs: LmDialog[] = [];

/** Lightweight modal dialog: Escape or the backdrop closes it; focus moves in on open and back on close. */
export class LmDialog extends LitElement {
  static properties = { heading: {} };
  declare heading: string;
  private _returnFocus?: HTMLElement | null;

  private _close = () => this.dispatchEvent(new CustomEvent("closed"));
  private _onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && openDialogs[openDialogs.length - 1] === this) { e.preventDefault(); this._close(); }
  };

  connectedCallback() {
    super.connectedCallback();
    this._returnFocus = deepActive();
    openDialogs.push(this);
    window.addEventListener("keydown", this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    const i = openDialogs.indexOf(this);
    if (i >= 0) openDialogs.splice(i, 1);
    window.removeEventListener("keydown", this._onKey);
    const back = this._returnFocus;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }

  firstUpdated() {
    this.renderRoot.querySelector<HTMLElement>(".head .icon-btn")?.focus({ preventScroll: true });
  }

  render() {
    return html`
      <div class="backdrop" @click=${this._close}></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label=${this.heading}>
        <div class="head row between">
          <h2>${this.heading}</h2>
          <button class="icon-btn" aria-label="Close" title="Close" @click=${this._close}>
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>
        <div class="body"><slot></slot></div>
        <div class="foot row"><slot name="footer"></slot></div>
      </div>
    `;
  }

  static styles = [
    shared,
    css`
      :host { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; }
      .backdrop { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.55); backdrop-filter: blur(3px); }
      .dialog {
        position: relative; width: min(640px, calc(100vw - 24px)); max-height: calc(100vh - 48px);
        display: flex; flex-direction: column; background: var(--a-bg, var(--lm-card));
        border-radius: 28px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45); overflow: hidden;
        animation: pop 0.16s ease-out;
      }
      @keyframes pop { from { transform: scale(0.96); opacity: 0; } }
      .head { padding: 18px 20px 8px; }
      .body { padding: 8px 20px 16px; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; gap: 16px; }
      /* children keep their height so the body scrolls instead of squashing (or clipping) them */
      .body ::slotted(*) { flex-shrink: 0; }
      .foot { padding: 12px 20px 18px; gap: 8px; }
      @media (max-width: 600px) {
        :host { align-items: flex-end; }
        .dialog { width: 100vw; max-height: 92vh; border-radius: 28px 28px 0 0; }
      }
    `,
  ];
}

// Guard: HA can load a newer panel bundle next to an old one after an update.
if (!customElements.get("lm-entity-picker")) customElements.define("lm-entity-picker", LmEntityPicker);
if (!customElements.get("lm-dialog")) customElements.define("lm-dialog", LmDialog);
