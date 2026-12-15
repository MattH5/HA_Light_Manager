/**
 * Light Manager dashboard cards in the panel's design ("design A": rounded pills, sideways-drag sliders).
 *
 * Bundled to custom_components/light_manager/frontend/light-manager-cards.js and loaded on every
 * Home Assistant page by the integration, so no Lovelace resource is needed. Every card points
 * at a room's scene picker, e.g. `select.study_scene`; its attributes (select.py) carry the
 * room's name, icon, lights, on state and scenes (colour, picture, favourite).
 *
 *   custom:light-manager-room-card     room button: tap toggles, + opens the pop-up
 *   custom:light-manager-slider-card   room button with brightness: drag sideways to dim
 *   custom:light-manager-toggle-card   bulb tile (4 per row): tap toggles, long press opens the pop-up
 *   custom:light-manager-icon-toggle-card  the same tile with the room's own icon instead of the bulb and name
 *   custom:light-manager-scenes-card   "Scene buttons": brightness pill, then Auto + favourites, 6 per page (swipe for more)
 *   custom:light-manager-hue-card      "Full controls" (`brightness: true`, with the 48px brightness bar) or "Compact controls",
 *                                      otherwise the compact one-row version
 *
 * c3 (design D): on every card the room icon toggles the room (outlined when off, filled when on) and a bare +
 * after a thin divider opens the pop-up; the tiles have no +. All open the same pop-up (brightness, warmth, Auto, every scene). Turning a room on and
 * brightness go through light_manager.run_action, so they count as Light Manager's own changes. Only the
 * warmth slider sets the lights directly, which Light Manager treats as a hand change until "Auto".
 *
 * Sliders only move on a sideways drag; an up/down swipe scrolls the page and a tap never jumps
 * the level (bindDrag from ../drag, the same as the panel's sliders).
 */

import { LitElement, html, svg, css, nothing, PropertyValues } from "lit";
import { bindDrag } from "../drag";
import { registerSectionStrategy } from "./strategy";
import { css as rgbCss, dotRgb, roomIcon, tintVars, type RGB } from "../look";

type Hass = any;
interface SceneInfo { id: string; name: string; icon: string; color: string; kelvin?: number; picture: string; favourite: boolean; colours?: number[][] }
/** The scene's dot colour: the same helper as the panel's chips (look.dotRgb), from its colour temperature or colour. */
const dot = (s: SceneInfo) => rgbCss(dotRgb(s));

/** A scene button's swatch: its picture, or a Hue/HA scene's captured colours as a gradient. */
const swatchImage = (s: SceneInfo) => s.picture?.includes("token=") ? `url("${encodeURI(s.picture)}")`
  : s.colours?.length ? `linear-gradient(135deg, ${s.colours.map((c) => `rgb(${c.join(",")})`).join(", ")})` : "none";
interface CardConfig { type: string; entity: string; name?: string; brightness?: boolean }

const AUTO = "Auto";
const MANUAL = "Manual";

// ---------------------------------------------------------------- state helpers
const rawAttrs = (hass: Hass, entity: string) => hass?.states?.[entity]?.attributes || {};
const roomLights = (hass: Hass, entity: string): string[] => rawAttrs(hass, entity).lights || [];
/** roomAttrs() results per `hass.states` object (a new one comes with every state change), so the several helpers a
 *  render calls work it out once (C4). */
const attrCache = new WeakMap<object, Map<string, any>>();
/** The room's select entity attributes, with `on` false as soon as its lights report off or 0% while it turns off
 *  (the entity's own `on` follows a moment later), so cards never show "<scene> · 0%". */
const roomAttrs = (hass: Hass, entity: string) => {
  const states = hass?.states;
  let m = states && attrCache.get(states);
  if (m?.has(entity)) return m.get(entity);
  const a = rawAttrs(hass, entity);
  const lights = roomLights(hass, entity);
  const lit = !a.on || !lights.length
    || lights.map((e) => states[e]).some((s: any) => s?.state === "on" && (s.attributes.brightness == null || s.attributes.brightness > 0));
  const res = lit ? a : { ...a, on: false };
  if (states) { if (!m) attrCache.set(states, (m = new Map())); m.set(entity, res); }
  return res;
};
/** Whether a new hass changed what a room's card or pop-up shows: its select entity, its lights or the theme. */
const roomChanged = (old: Hass | undefined, h: Hass | undefined, e: string) =>
  !old || !h || old.themes !== h.themes || old.states?.[e] !== h.states?.[e] || roomLights(h, e).some((l) => old.states?.[l] !== h.states?.[l]);
const onLights = (hass: Hass, entity: string) =>
  roomLights(hass, entity).map((e) => hass.states[e]).filter((s: any) => s?.state === "on");

/** Average brightness (0–100) of the lights that are on, or 0. */
function brightnessOf(hass: Hass, entity: string): number {
  const on = onLights(hass, entity).filter((s: any) => s.attributes.brightness != null);
  if (!on.length) return 0;
  return Math.round(on.reduce((t: number, s: any) => t + s.attributes.brightness, 0) / on.length / 2.55);
}

/** Average colour temperature of lights that are on in colour-temp mode, or undefined. */
function kelvinOf(hass: Hass, entity: string): number | undefined {
  const on = onLights(hass, entity).filter((s: any) => s.attributes.color_temp_kelvin);
  if (!on.length) return undefined;
  return Math.round(on.reduce((t: number, s: any) => t + s.attributes.color_temp_kelvin, 0) / on.length);
}

/** Kelvin range covered by the room's lights. */
function kelvinRange(hass: Hass, entity: string): [number, number] | undefined {
  const lights = roomLights(hass, entity).map((e) => hass.states[e]).filter((s: any) => s?.attributes?.min_color_temp_kelvin);
  if (!lights.length) return undefined;
  return [Math.min(...lights.map((s: any) => s.attributes.min_color_temp_kelvin)), Math.max(...lights.map((s: any) => s.attributes.max_color_temp_kelvin))];
}

/** Dot colour of the scene the room is in (drives the lit badge and the on tints), design default amber. */
function sceneRgb(hass: Hass, entity: string): RGB {
  const a = roomAttrs(hass, entity);
  const sel = hass?.states?.[entity]?.state;
  const name = sel && sel !== AUTO && sel !== MANUAL ? sel : a.active_scene;
  const s = (a.scenes || []).find((x: SceneInfo) => x.name === name);
  return s ? dotRgb(s) : [255, 180, 105];
}

/** u1: the scene's dot colour and the on tints made from it (look.tintVars), as custom properties on a card. */
function setTint(el: HTMLElement, hass: Hass, entity: string) {
  const c = sceneRgb(hass, entity);
  el.style.setProperty("--scene", rgbCss(c));
  for (const kv of tintVars(c).split(";")) { const i = kv.indexOf(":"); el.style.setProperty(kv.slice(0, i), kv.slice(i + 1)); }
}

/** Colour of the scene Auto shows now (the plan's or the default scene), for the Auto button. */
function planColour(hass: Hass, entity: string): string {
  const a = roomAttrs(hass, entity);
  const s = (a.scenes || []).find((x: SceneInfo) => x.name === a.active_scene);
  return s ? dot(s) : "#ffb469";
}

const roomName = (hass: Hass, cfg: CardConfig) => cfg.name || roomAttrs(hass, cfg.entity).room_name || cfg.entity;

/** "Relax · 60%" when on, "Off" when off. */
function sceneLine(hass: Hass, entity: string): string {
  const a = roomAttrs(hass, entity);
  if (!a.on) return "Off";
  const sel = hass.states[entity]?.state;
  const scene = sel === AUTO ? a.active_scene : sel === MANUAL ? "Changed by hand" : sel;
  const pct = brightnessOf(hass, entity);
  return [scene, pct ? `${pct}%` : ""].filter(Boolean).join(" · ") || "On";
}

/** "Auto · Relax", "Relax" (picked by hand), "Changed by hand" or "Off". */
function planLine(hass: Hass, entity: string): string {
  const a = roomAttrs(hass, entity);
  if (!a.on) return "Off";
  const sel = hass.states[entity]?.state;
  if (sel === AUTO) return a.active_scene ? `Auto · ${a.active_scene}` : "Auto";
  return sel === MANUAL ? "Changed by hand" : sel;
}

const toggleRoom = (hass: Hass, entity: string) =>
  hass.callService("light_manager", "run_action", { room: roomAttrs(hass, entity).room_id, action: "toggle" });
const pickOption = (hass: Hass, entity: string, option: string) =>
  hass.callService("select", "select_option", { entity_id: entity, option });
/** Through Light Manager, so the change counts as its own (not an outside change); an off room turns on. */
const setBrightness = (hass: Hass, entity: string, pct: number) =>
  hass.callService("light_manager", "run_action", { room: roomAttrs(hass, entity).room_id, action: "brightness", level: pct });

/** Bulb silhouette (glass, screw base, rays) for the small toggle; each part is recoloured by CSS. */
const BULB = svg`<svg viewBox="0 0 24 24">
  <g class="rays" fill="none"><path d="M12 -2.5v2.2M2.2 1.8l1.6 1.6M21.8 1.8l-1.6 1.6M-1.3 9h2.2M25.3 9h-2.2"/></g>
  <path class="glass" d="M12 2a7 7 0 0 0-4 12.74V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.26A7 7 0 0 0 12 2z"/>
  <path class="base" d="M9 18h6v1.2a1 1 0 0 1-.6.9L13.5 21h-3l-.9-.9a1 1 0 0 1-.6-.9z"/></svg>`;

/** The bare + that opens the pop-up (c3). */
const PLUS = svg`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;

/** A scene chip's orb (a radial gradient from white to --o, the scene's dot colour; softer and smaller in dark). */
const orb = (s: SceneInfo) => html`<span class="orb" style="--o:${dot(s)}"></span>`;

// ---------------------------------------------------------------- design A tokens and shared styles
/** Light/dark tokens from the spec; `.dark` follows hass.themes.darkMode. --scene drives the tints. */
const tokens = css`
  :host {
    --a-text: #1f1f1f; --a-sub: #5f6368; --a-offBg: #e6e6e3; --a-offBadge: #f7f7f5;
    --a-onText: #2a1a08; --a-selBg: #1f1f1f; --a-selText: #ffffff;
    --a-chipBg: rgba(255, 255, 255, 0.6); --a-track: rgba(255, 255, 255, 0.95);
    --scene: #ffb469;
    /* u1: on tints from the scene's dot colour (setTint: --tl/--tlf light, --td/--tdf dark), as in the panel */
    --a-onTint: var(--tl, color-mix(in srgb, var(--scene) 42%, #fbf8f3)); --a-onFill: var(--tlf, var(--a-onTint));
    --warm: var(--scene); --warmDeep: #2a1a08;
    font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
  }
  :host(.dark) {
    --a-text: #ececec; --a-sub: #a8abb0; --a-offBg: #26272b; --a-offBadge: #33353a;
    --a-onText: #ffe6c7; --a-selBg: #ffb469; --a-selText: #2a1a08;
    --a-chipBg: rgba(255, 255, 255, 0.08); --a-track: var(--a-onFill);
    --a-onTint: var(--td, color-mix(in srgb, var(--scene) 26%, #141416)); --a-onFill: var(--tdf, var(--a-onTint));
  }
  * { box-sizing: border-box; }
  button { font: inherit; color: inherit; cursor: pointer; border: none; background: none; padding: 0; }
  ha-card { background: none; box-shadow: none; border: none; overflow: visible;
    --ha-card-background: transparent; --ha-card-box-shadow: none; --ha-card-border-width: 0; }
  .pill { display: flex; align-items: center; gap: 10px; height: 56px; border-radius: 28px; padding: 0 6px; position: relative;
    overflow: hidden; background: var(--a-offBg); color: var(--a-text); }
  .pill.on { background: var(--a-onTint); color: var(--a-onText); }
  .badge { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none;
    position: relative; background: var(--a-offBadge); color: var(--a-sub); }
  /* c3 design D: the room icon is a ring when the room is off and filled with the scene colour when on */
  .badge.lit { background: none; box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--a-sub) 45%, transparent); }
  .on .badge.lit { background: var(--warm); color: var(--warmDeep); box-shadow: none; }
  :host(.dark) .on .badge.lit { box-shadow: 0 0 14px 1px color-mix(in srgb, var(--warm) 55%, transparent); }
  /* ...and a bare + after a thin divider opens the pop-up */
  .plus { margin-left: auto; width: 44px; height: 44px; flex: none; position: relative; display: flex; align-items: center; justify-content: center; }
  .plus::before { content: ""; position: absolute; left: 0; top: 12px; bottom: 12px; width: 1px; background: color-mix(in srgb, var(--a-sub) 35%, transparent); }
  .plus svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .end { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; position: relative; }
  .end.pwr { background: var(--a-offBadge); }
  .on .end.pwr { background: var(--a-selBg); color: var(--a-selText); }
  .txt { min-width: 0; position: relative; line-height: 1.25; }
  .name { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sub { font-size: 13px; opacity: 0.8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .drag { touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .fill { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); pointer-events: none; transition: opacity 0.2s; }
  .is-off .fill { opacity: 0; }
  .chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
  .chips::-webkit-scrollbar { display: none; }
  .chips.fit { overflow: hidden; }
  .chip[hidden] { display: none; }
  .chip.more { padding: 0 12px; font-weight: 600; }
  .is-off .bl { display: none; }
  .chips.fade { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
  .chip { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px 0 4px; border-radius: 18px;
    font-size: 13px; font-weight: 500; background: var(--a-chipBg); color: inherit; }
  /* The selected scene is tinted in its own colour (--sc on the button) with a ring, not the black/amber selection */
  .chip.sel, .scene.sel { background: color-mix(in srgb, var(--sc, #ffb469) 48%, var(--a-offBg)); color: var(--a-onText); font-weight: 600;
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc, #ffb469) 55%, #3a3330); }
  :host(.dark) .chip.sel, :host(.dark) .scene.sel { background: color-mix(in srgb, var(--sc, #ffb469) 30%, var(--a-offBg));
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc, #ffb469) 70%, var(--a-offBg)); }
  .orb { width: 28px; height: 28px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #fff, var(--o)); }
  /* u4: in dark the dots are smaller and softer, so they don't outshine the names */
  :host(.dark) .orb { width: 24px; height: 24px; margin-left: 2px;
    background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--o) 55%, #fff), color-mix(in srgb, var(--o) 80%, #000)); }
  /* u5: off, a brightness bar is flat and says what it does */
  .bri.is-off, .drag.bri.is-off { background: transparent; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--a-sub) 45%, transparent); }
  .bri.is-off .sub, .bri.is-off b { color: var(--a-sub); font-weight: 500; }
  ha-icon { --mdc-icon-size: 22px; }
  @media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
`;

// ---------------------------------------------------------------- shared pop-up
/** The one pop-up on document.body, once created. */
let popup: LmRoomPopup | undefined;

/** The focused element, looking inside shadow roots. */
function deepActive(): HTMLElement | null {
  let a = document.activeElement as HTMLElement | null;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement as HTMLElement;
  return a;
}

/** Room pop-up: brightness, warmth, Auto and every scene. One instance on document.body. */
class LmRoomPopup extends LitElement {
  static properties = { hass: { attribute: false }, entity: {}, open: { type: Boolean, reflect: true }, _bri: { state: true }, _k: { state: true } };
  declare hass: Hass;
  declare entity: string;
  declare open: boolean;
  declare _bri?: number;
  declare _k?: number;

  static show(hass: Hass, entity: string) {
    popup ??= (document.querySelector("lm-room-popup") as LmRoomPopup | null) || undefined;
    if (!popup) { popup = document.createElement("lm-room-popup") as LmRoomPopup; document.body.appendChild(popup); }
    popup._returnFocus = deepActive();
    popup.hass = hass;
    popup.entity = entity;
    popup.open = true;
  }

  /** Keep the open pop-up fresh: every card passes on the hass objects it receives, not just this room's cards, so
   *  the pop-up stays current when the card that opened it leaves the page (C2); shouldUpdate skips unrelated ones. */
  static update(hass: Hass) {
    if (popup?.open && popup.hass !== hass) popup.hass = hass;
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size !== 1 || !changed.has("hass")) return true;
    return roomChanged(changed.get("hass") as Hass | undefined, this.hass, this.entity);
  }

  private _returnFocus?: HTMLElement | null;

  private _close = () => {
    this.open = false;
    const back = this._returnFocus;
    this._returnFocus = undefined;
    if (back?.isConnected) back.focus({ preventScroll: true });
  };

  /** Open the room's scene list (stars, order, every scene) in the Light Manager panel; Done comes back here. */
  private _allScenes(roomId: string) {
    this._close();
    history.pushState(null, "", `/light-manager?scenes=${encodeURIComponent(roomId)}&back=1`);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }
  private _onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && this.open) this._close(); };
  /** A view change (or Back) closes the pop-up: the cards behind it are gone (C2). */
  private _onNav = () => { if (this.open) this._close(); };
  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this._onKey);
    window.addEventListener("location-changed", this._onNav);
    window.addEventListener("popstate", this._onNav);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this._onKey);
    window.removeEventListener("location-changed", this._onNav);
    window.removeEventListener("popstate", this._onNav);
  }

  protected updated(changed: PropertyValues) {
    if (changed.has("open") && this.open) this.renderRoot.querySelector<HTMLElement>(".pwrx")?.focus({ preventScroll: true });
    this.classList.toggle("dark", !!this.hass?.themes?.darkMode);
    setTint(this, this.hass, this.entity);
    const kr = kelvinRange(this.hass, this.entity);
    const bri = this.renderRoot.querySelector<HTMLElement>(".bri.drag");
    if (bri) bindDrag(bri, {
      label: "Brightness",
      value: () => (roomAttrs(this.hass, this.entity).on ? brightnessOf(this.hass, this.entity) : 0),
      preview: (v) => (this._bri = v),
      commit: (v) => { this._bri = undefined; setBrightness(this.hass, this.entity, v); },
    });
    const warm = this.renderRoot.querySelector<HTMLElement>(".warmth.drag");
    if (warm && kr) bindDrag(warm, {
      label: "Warmth",
      value: () => { const k = kelvinOf(this.hass, this.entity); return k ? ((k - kr[0]) / (kr[1] - kr[0] || 1)) * 100 : 50; },
      real: (v) => Math.round((kr[0] + ((kr[1] - kr[0]) * v) / 100) / 50) * 50,
      preview: (v) => (this._k = Math.round((kr[0] + ((kr[1] - kr[0]) * v) / 100) / 50) * 50),
      commit: (v) => {
        this._k = undefined;
        const k = Math.round((kr[0] + ((kr[1] - kr[0]) * v) / 100) / 50) * 50;
        const lights = roomLights(this.hass, this.entity).filter((l) =>
          (this.hass.states[l]?.attributes?.supported_color_modes || []).some((m: string) => m !== "onoff" && m !== "brightness"));
        this.hass.callService("light", "turn_on", { entity_id: lights, color_temp_kelvin: k });
      },
    });
  }

  render() {
    if (!this.open || !this.hass || !this.entity) return nothing;
    const a = roomAttrs(this.hass, this.entity);
    const sel = this.hass.states[this.entity]?.state;
    const bri = this._bri ?? brightnessOf(this.hass, this.entity);
    const kr = kelvinRange(this.hass, this.entity);
    const k = this._k ?? kelvinOf(this.hass, this.entity);
    return html`
      <div class="backdrop" @click=${this._close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label=${a.room_name}>
        <div class="row">
          <div class="pill grow"><span class="badge"><ha-icon icon=${roomIcon(a.room_icon, a.room_name)}></ha-icon></span><span class="name">${a.room_name}</span></div>
          <button class="end pwrx" title="Close" aria-label="Close" @click=${this._close}><ha-icon icon="mdi:close"></ha-icon></button>
        </div>
        <div class="row ${a.on ? "on" : ""}">
          <div class="pill grow bri drag ${a.on ? "on" : "is-off"}">
            <span class="fill"></span>
            <span class="badge"><ha-icon icon="mdi:brightness-6"></ha-icon></span>
            <div class="txt"><div class="name">Brightness</div><div class="sub">${a.on || this._bri !== undefined ? `${bri}%` : "Off · drag to turn on"}</div></div>
          </div>
          <button class="end pwr" title="Turn ${a.on ? "off" : "on"}" aria-label="Turn ${a.on ? "off" : "on"}" @click=${() => toggleRoom(this.hass, this.entity)}><ha-icon icon="mdi:power"></ha-icon></button>
        </div>
        ${kr && a.on ? html`<div class="pill warmth drag" style="--lvl:${k ? ((k - kr[0]) / (kr[1] - kr[0] || 1)) * 100 : 50}%">
          <span class="knob" ?hidden=${!k}></span>
          <span class="badge"><ha-icon icon="mdi:thermometer"></ha-icon></span>
          <div class="txt"><div class="name">Warmth</div><div class="sub">${k ? `${k}K` : "Off"}</div></div>
        </div>` : nothing}
        <div class="section"><ha-icon icon="mdi:palette-outline"></ha-icon>Favourite scenes</div>
        <div class="grid">
          <button class="scene ${sel === AUTO ? "sel" : ""}" style="--sc:${planColour(this.hass, this.entity)}" @click=${() => pickOption(this.hass, this.entity, AUTO)}>
            <span class="swatch auto"><ha-icon icon="mdi:calendar-clock"></ha-icon></span>
            <span class="txt"><span class="name">Auto</span>${sel === AUTO && a.active_scene ? html`<span class="sub">${a.active_scene}</span>` : nothing}</span>
          </button>
          ${(a.scenes || []).filter((s: SceneInfo) => s.favourite).map((s: SceneInfo) => html`
            <button class="scene ${sel === s.name ? "sel" : ""}" style="--sc:${dot(s)}" @click=${() => pickOption(this.hass, this.entity, s.name)}>
              ${swatchImage(s) !== "none" ? html`<span class="swatch" style="background-image:${swatchImage(s)}; background-color:${dot(s)}"></span>` : html`<span class="swatch">${orb(s)}</span>`}
              <span class="txt"><span class="name">${s.name}</span></span>
            </button>`)}
          <button class="allscenes" @click=${() => this._allScenes(a.room_id)}><ha-icon icon="mdi:format-list-bulleted"></ha-icon>All scenes</button>
        </div>
      </div>`;
  }

  static styles = [tokens, css`
    :host { position: fixed; inset: 0; z-index: 9; display: none; }
    :host([open]) { display: flex; align-items: flex-start; justify-content: center; }
    .backdrop { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.35); backdrop-filter: blur(4px); }
    .sheet { position: relative; margin-top: 6vh; width: min(440px, calc(100vw - 24px)); max-height: 88vh; overflow: auto;
      background: var(--card-background-color, #fff); color: var(--a-text); border-radius: 32px; padding: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3); display: flex; flex-direction: column; gap: 10px; animation: up 0.18s ease-out; }
    :host(.dark) .sheet { background: #1c1c1f; }
    @keyframes up { from { transform: translateY(12px); opacity: 0; } }
    @media (max-width: 600px) { :host([open]) { align-items: flex-end; } .sheet { margin: 0; width: 100vw; border-radius: 28px 28px 0 0; max-height: 92vh; } }
    .row { display: flex; gap: 8px; align-items: center; }
    .grow { flex: 1; min-width: 0; }
    .pwrx, .end.pwr { background: var(--a-offBg); }
    .bri .fill { background: var(--a-onFill); }
    .swatch .orb { width: 40px; height: 40px; }
    :host(.dark) .swatch .orb { width: 34px; height: 34px; margin: 0; }
    .warmth { background: linear-gradient(90deg, #ffb35c, #fff1dd, #cfe3ff); color: #1f1f1f; }
    :host(.dark) .warmth { background: linear-gradient(90deg, #7a4a1c, #6b6255, #3d4f6b); color: #ececec; }
    .knob { position: absolute; top: 8px; bottom: 8px; width: 6px; border-radius: 3px; left: calc(var(--lvl, 50%) - 3px); background: #fff; box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.2); pointer-events: none; }
    .section { display: flex; align-items: center; gap: 8px; margin: 6px 6px 0; font-size: 13px; color: var(--a-sub); }
    .section ha-icon { --mdc-icon-size: 18px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .allscenes { grid-column: 1 / -1; height: 48px; border-radius: 24px; border: 1.5px solid var(--a-text); display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 600; }
    .allscenes ha-icon { --mdc-icon-size: 20px; }
    .scene { display: flex; align-items: center; gap: 10px; height: 52px; padding: 0 10px 0 6px; border-radius: 26px; text-align: left; background: var(--a-offBg); }
    .scene .name { font-size: 14px; display: block; }
    .scene .sub { display: block; }
    .swatch { width: 40px; height: 40px; border-radius: 50%; flex: none; background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; }
    .swatch.auto { background: var(--a-offBadge); color: var(--a-sub); }
  `];
}

// ---------------------------------------------------------------- base card
abstract class LmCardBase extends LitElement {
  static properties = { hass: { attribute: false }, _config: { state: true } };
  declare hass: Hass;
  declare _config: CardConfig;

  setConfig(config: CardConfig) {
    if (!config?.entity) throw new Error("Pick a Light Manager room");
    this._config = config;
  }

  /**
   * HA sets `hass` on every card for every state change in the house. Re-render only when this card's room
   * entity, its lights, the theme or the config changed. An open pop-up gets the new hass either way.
   */
  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has("hass") && this.hass) LmRoomPopup.update(this.hass);
    if (changed.size !== 1 || !changed.has("hass") || !this._config) return true;
    return roomChanged(changed.get("hass") as Hass | undefined, this.hass, this._config.entity);
  }

  /** Theme, scene colour and slider bindings after each render. */
  protected updated() {
    if (!this.hass || !this._config) return;
    this.classList.toggle("dark", !!this.hass.themes?.darkMode);
    setTint(this, this.hass, this._config.entity);
    // u6: Compact controls show only the chips that fit whole, then a "+N" chip that opens the pop-up
    this.renderRoot.querySelectorAll<HTMLElement>(".chips.fit").forEach((c) => {
      const fit = () => {
        const kids = [...c.querySelectorAll<HTMLElement>(".chip:not(.more)")], more = c.querySelector<HTMLElement>(".more")!;
        kids.forEach((k) => (k.hidden = false));
        more.hidden = c.scrollWidth <= c.clientWidth + 1;
        for (let i = kids.length - 1, n = 1; i > 0 && !more.hidden && c.scrollWidth > c.clientWidth + 1; i--, n++) { kids[i].hidden = true; more.textContent = `+${n}`; }
      };
      fit();
      if (!(c as any)._ro) ((c as any)._ro = new ResizeObserver(fit)).observe(c);
    });
    // A scene chip row that runs past the card's edge fades out there (it scrolls sideways)
    this.renderRoot.querySelectorAll<HTMLElement>(".chips:not(.fit)").forEach((c) => {
      const fit = () => c.classList.toggle("fade", c.scrollWidth - c.scrollLeft > c.clientWidth + 2);
      fit();
      if (!c.dataset.fadeBound) { c.dataset.fadeBound = "1"; c.addEventListener("scroll", fit, { passive: true }); }
    });
    const drag = this.renderRoot.querySelector<HTMLElement>(".drag");
    if (drag) bindDrag(drag, {
      label: `${roomName(this.hass, this._config)} brightness`,
      value: () => (roomAttrs(this.hass, this._config.entity).on ? brightnessOf(this.hass, this._config.entity) : drag.classList.contains("is-off") ? 80 : 0),
      preview: (v) => { const t = drag.querySelector("[data-pct]"); if (t) t.textContent = `${v}%`; drag.classList.remove("is-off"); },
      reset: () => { const on = roomAttrs(this.hass, this._config.entity).on, t = drag.querySelector("[data-pct]"); drag.classList.toggle("is-off", !on);
        if (t) t.textContent = on ? `${brightnessOf(this.hass, this._config.entity)}%` : "Off · drag to turn on"; },
      commit: (v) => setBrightness(this.hass, this._config.entity, v), // turns an off room on, too
    });
  }

  protected openPopup = () => LmRoomPopup.show(this.hass, this._config.entity);
  protected toggle = () => toggleRoom(this.hass, this._config.entity);

  /** The room icon as a button that switches the room on or off (c3). */
  protected iconToggle(on: boolean, icon: string | undefined, name: string, size?: number) {
    return html`<button class="badge lit" style=${size ? `width:${size}px;height:${size}px` : ""} aria-label="Turn ${name} ${on ? "off" : "on"}"
      title="Turn ${on ? "off" : "on"}" @click=${this.toggle}><ha-icon icon=${icon || "mdi:sofa-outline"}></ha-icon></button>`;
  }

  /** The + that opens the room's pop-up (c3); its click doesn't reach a card that toggles on tap. */
  protected plus(name: string) {
    return html`<button class="plus" aria-label="Open ${name} scenes" title="Scenes" @click=${(ev: Event) => { ev.stopPropagation(); this.openPopup(); }}>${PLUS}</button>`;
  }

  /** The editors are a separate chunk, loaded only when a dashboard editor asks for one (C3). */
  static async getConfigElement() { await import("./editors"); return document.createElement("light-manager-card-editor"); }

  static getStubConfig(hass: Hass) {
    const entity = Object.keys(hass.states).find((e) => e.startsWith("select.") && hass.states[e].attributes?.room_id && hass.states[e].attributes?.scenes);
    return { entity: entity || "" };
  }

  protected missing() {
    return html`<ha-card><div class="pill"><span class="txt">Light Manager room not found: ${this._config?.entity}</span></div></ha-card>`;
  }

  protected chips(entity: string, favouritesOnly = true, fit = false) {
    const a = roomAttrs(this.hass, entity);
    const sel = this.hass.states[entity]?.state;
    const list: SceneInfo[] = (a.scenes || []).filter((s: SceneInfo) => !favouritesOnly || s.favourite);
    return html`<div class="chips ${fit ? "fit" : ""}">
      <button class="chip ${sel === AUTO ? "sel" : ""}" style="--sc:${planColour(this.hass, entity)};padding-left:12px" @click=${() => pickOption(this.hass, entity, AUTO)}>Auto</button>
      ${list.map((s) => html`<button class="chip ${sel === s.name ? "sel" : ""}" style="--sc:${dot(s)}" @click=${() => pickOption(this.hass, entity, s.name)}>
        ${orb(s)}${s.name}</button>`)}
      ${fit ? html`<button class="chip more" hidden aria-label="More scenes" @click=${this.openPopup}></button>` : nothing}
    </div>`;
  }
}

// ---------------------------------------------------------------- 1 · room button
class LmRoomCard extends LmCardBase {
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 4 }; }

  render() {
    if (!this.hass || !this._config) return nothing;
    const e = this._config.entity;
    if (!this.hass.states[e]) return this.missing();
    const a = roomAttrs(this.hass, e);
    const name = roomName(this.hass, this._config);
    const key = (ev: KeyboardEvent) => {
      if (ev.target === ev.currentTarget && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); this.toggle(); }
    };
    return html`<ha-card><div class="pill ${a.on ? "on" : ""}" @click=${this.toggle} @keydown=${key}
        role="button" tabindex="0" aria-label="Turn ${name} ${a.on ? "off" : "on"}">
      <span class="badge lit"><ha-icon icon=${roomIcon(a.room_icon, a.room_name)}></ha-icon></span>
      <div class="txt"><div class="name">${name}</div><div class="sub">${sceneLine(this.hass, e)}</div></div>
      ${this.plus(name)}
    </div></ha-card>`;
  }

  /* c1: at half width on a phone (about 178 px, 163 px at 360) the name gets everything but the icon and the +; narrow
     cards use a 36 px icon and + and a smaller name, and a name that still doesn't fit wraps to a second line */
  static styles = [tokens, css`
    :host { display: block; container-type: inline-size; }
    .pill { cursor: pointer; gap: 8px; padding: 0 0 0 6px; }
    .badge { width: 40px; height: 40px; }
    .txt { flex: 1; }
    .name { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: break-word; line-height: 1.15; }
    .plus { width: 40px; }
    @container (max-width: 200px) {
      .pill { gap: 6px; } .badge, .plus { width: 36px; } .badge { height: 36px; } .badge ha-icon { --mdc-icon-size: 20px; }
      .name { font-size: 14px; } .sub { font-size: 11.5px; }
    }
    @container (max-width: 172px) { .name { font-size: 13px; } }
  `];
}

// ---------------------------------------------------------------- 2 · room button with brightness
class LmSliderCard extends LmCardBase {
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 12, rows: 1, min_columns: 6 }; }

  render() {
    if (!this.hass || !this._config) return nothing;
    const e = this._config.entity;
    if (!this.hass.states[e]) return this.missing();
    const a = roomAttrs(this.hass, e);
    const name = roomName(this.hass, this._config);
    return html`<ha-card><div class="pill drag ${a.on ? "on" : "is-off"}">
      <span class="fill"></span>
      ${this.iconToggle(a.on, roomIcon(a.room_icon, a.room_name), name)}
      <div class="txt"><div class="name">${name}</div><div class="sub">${a.on ? html`${planLine(this.hass, e).replace(/^Auto · /, "")} · <span data-pct .textContent=${`${brightnessOf(this.hass, e)}%`}></span>` : "Off"}</div></div>
      ${this.plus(name)}
    </div></ha-card>`;
  }

  static styles = [tokens, css`
    .pill.on { background: var(--a-onTint); }
    .fill { background: var(--a-onFill); }
    .drag.on .txt { color: var(--a-onText); }
    .drag.is-off .txt { color: var(--a-text); }
  `];
}

// ---------------------------------------------------------------- 3 · small toggle (and 3b · small toggle · room icon)
class LmToggleCard extends LmCardBase {
  getCardSize() { return 2; }
  /** c2: "auto" rows, so a sections grid row is as tall as the tile (about square) instead of two fixed rows with a
   *  gap under it; with rows set by hand the tile fills its cell (height: 100%). */
  getGridOptions() { return { columns: 3, rows: "auto", min_columns: 3 }; }

  /** HA sets `layout = "grid"` on cards in a sections grid. Elsewhere (card picker, masonry) the tile keeps a small
   *  tile's size instead of growing to the full width; in a grid it fills a cell only when rows are fixed. */
  static properties = { ...LmCardBase.properties, layout: {} };
  declare layout?: string;

  protected willUpdate() {
    const grid = this.layout === "grid";
    this.toggleAttribute("grid", grid);
    this.toggleAttribute("fill", grid && typeof (this._config as any)?.grid_options?.rows === "number");
  }

  private _held = false;
  private _holdTimer?: number;
  private _start?: { x: number; y: number };

  /** Tap toggles; a long press (500 ms without moving) opens the scene pop-up instead. */
  private _down = (e: PointerEvent) => {
    this._held = false;
    this._start = { x: e.clientX, y: e.clientY };
    clearTimeout(this._holdTimer);
    this._holdTimer = window.setTimeout(() => { this._held = true; this.openPopup(); }, 500);
  };
  private _move = (e: PointerEvent) => {
    if (this._start && Math.hypot(e.clientX - this._start.x, e.clientY - this._start.y) > 10) clearTimeout(this._holdTimer);
  };
  private _up = () => clearTimeout(this._holdTimer);
  /** Leaving the page mid-press must not open the pop-up later (C1). */
  disconnectedCallback() { super.disconnectedCallback(); clearTimeout(this._holdTimer); this._held = false; }
  private _click = () => { if (this._held) { this._held = false; return; } this.toggle(); };

  render() {
    if (!this.hass || !this._config) return nothing;
    const e = this._config.entity;
    if (!this.hass.states[e]) return this.missing();
    const a = roomAttrs(this.hass, e);
    const name = roomName(this.hass, this._config);
    return html`<ha-card><button class="tile ${a.on ? "on" : ""}" aria-pressed=${a.on ? "true" : "false"} aria-label="${name} lights"
        title="${this.showsName ? "" : `${name}: `}Tap to switch ${a.on ? "off" : "on"}; hold for scenes"
        @pointerdown=${this._down} @pointermove=${this._move} @pointerup=${this._up} @pointercancel=${this._up} @pointerleave=${this._up}
        @contextmenu=${(ev: Event) => ev.preventDefault()} @click=${this._click}
        @keydown=${(ev: KeyboardEvent) => { if (ev.key === "ContextMenu" || (ev.key === "Enter" && ev.shiftKey)) { ev.preventDefault(); this.openPopup(); } }}>
      ${this.face(a.on, name, roomIcon(a.room_icon, a.room_name))}
    </button></ha-card>`;
  }

  /** Whether the tile shows the room name (otherwise the tooltip carries it). */
  protected showsName = true;

  /** What the tile shows: the bulb, the name and On/Off. */
  protected face(on: boolean, name: string, _icon?: string) {
    return html`<span class="bulb" aria-hidden="true"><span class="halo"></span>${BULB}</span>
      <span class="n">${name}</span>
      <span class="st">${on ? "On" : "Off"}</span>`;
  }

  static styles = [tokens, css`
    :host { --a-offIcon: #a9aaa6; }
    :host(.dark) { --a-offIcon: #5b5d63; }
    :host { display: block; }
    :host([fill]), :host([fill]) ha-card, :host([fill]) .tile { height: 100%; }
    :host(:not([grid])) .tile { max-width: 128px; margin: 0 auto; }
    .tile { width: 100%; aspect-ratio: 1 / 1.05; border-radius: 22px; background: var(--a-offBg); color: var(--a-sub);
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 8px 4px; min-width: 0;
      transition: background .25s; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
    .tile.on { background: var(--a-onFill); color: var(--a-onText); }
    .bulb { position: relative; display: block; width: 38%; aspect-ratio: 1; }
    .bulb svg { display: block; width: 100%; height: 100%; overflow: visible; }
    .bulb .glass { fill: var(--a-offIcon); transition: fill .25s; }
    .bulb .base { fill: var(--a-offIcon); opacity: .8; transition: fill .25s; }
    .bulb .rays { stroke: var(--scene); stroke-width: 2; stroke-linecap: round; opacity: 0; transform-origin: 12px 9px; transform: scale(.7); transition: opacity .25s, transform .25s; }
    .bulb .halo { position: absolute; inset: -35%; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--scene) 70%, transparent) 0%, transparent 65%); opacity: 0; transition: opacity .25s; }
    .on .bulb .glass { fill: var(--scene); }
    .on .bulb .base { fill: color-mix(in srgb, var(--scene) 55%, #6b5a48); }
    .on .bulb .rays { opacity: 1; transform: scale(1); }
    .on .bulb .halo { opacity: 1; }
    .n { font-size: 13px; font-weight: 600; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; position: relative; }
    .st { font-size: 12px; opacity: .8; margin-top: -4px; position: relative; }
    @media (prefers-reduced-motion: reduce) { .tile, .bulb * { transition: none; } }
  `];
}

/** c3 "Small toggle · room icon": the same tile, showing the room's own icon large instead of the bulb and text. */
class LmIconToggleCard extends LmToggleCard {
  protected showsName = false;
  protected face(_on: boolean, _name: string, icon?: string) {
    return html`<ha-icon class="ri" aria-hidden="true" icon=${icon || "mdi:sofa-outline"}></ha-icon>`;
  }

  static styles = [...LmToggleCard.styles, css`
    /* the icon follows the tile's size only (46% of its width, at most 70% of its height) */
    .tile { container-type: size; }
    .ri { display: flex; --mdc-icon-size: min(46cqw, 70cqh); color: var(--a-offIcon); transition: color .25s, filter .25s; }
    .on .ri { color: color-mix(in srgb, var(--scene) 55%, #4a2a10); }
    :host(.dark) .on .ri { color: var(--scene); filter: drop-shadow(0 0 6px color-mix(in srgb, var(--scene) 75%, transparent)); }
    @media (prefers-reduced-motion: reduce) { .ri { transition: none; } }
  `];
}

// ---------------------------------------------------------------- 6 · Scene buttons
/** Brightness pill on top (the slider card's), then Auto + the room's favourites as a 3×2 grid; more slide sideways in pages of 6. */
class LmScenesCard extends LmCardBase {
  static properties = { ...LmCardBase.properties, _page: { state: true } };
  declare _page: number;
  getCardSize() { return 3; }
  getGridOptions() { return { columns: 12, rows: 3, min_columns: 6 }; }

  render() {
    if (!this.hass || !this._config) return nothing;
    const e = this._config.entity;
    if (!this.hass.states[e]) return this.missing();
    const a = roomAttrs(this.hass, e);
    const name = roomName(this.hass, this._config);
    const sel = this.hass.states[e]?.state;
    const favs: SceneInfo[] = (a.scenes || []).filter((s: SceneInfo) => s.favourite);
    const items: (SceneInfo | null)[] = [null, ...favs]; // null = Auto
    const pages: (SceneInfo | null)[][] = [];
    for (let i = 0; i < items.length; i += 6) pages.push(items.slice(i, i + 6));
    const page = Math.min(this._page || 0, pages.length - 1);
    const btn = (s: SceneInfo | null) => {
      const on = s ? sel === s.name : sel === AUTO;
      return html`<button class="sb ${on ? "sel" : ""}" style="--sc:${s ? dot(s) : planColour(this.hass, e)}" aria-pressed=${on ? "true" : "false"}
        @click=${() => pickOption(this.hass, e, s ? s.name : AUTO)}>
        ${s ? orb(s) : html`<span class="orb auto"><ha-icon icon="mdi:calendar-clock"></ha-icon></span>`}
        <span class="nm">${s ? s.name : "Auto"}</span></button>`;
    };
    return html`<ha-card><div class="box ${a.on ? "on" : ""}">
      <div class="pill drag ${a.on ? "on" : "is-off"}">
        <span class="fill"></span>
        ${this.iconToggle(a.on, roomIcon(a.room_icon, a.room_name), name)}
        <div class="txt"><div class="name">${name}</div><div class="sub">${a.on ? html`${planLine(this.hass, e).replace(/^Auto · /, "")} · <span data-pct .textContent=${`${brightnessOf(this.hass, e)}%`}></span>` : "Off"}</div></div>
        ${this.plus(name)}
      </div>
      <div class="pages" @scroll=${(ev: Event) => { const el = ev.currentTarget as HTMLElement; this._page = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); }}>
        ${pages.map((p) => html`<div class="pg">${p.map(btn)}</div>`)}
      </div>
      ${pages.length > 1 ? html`<div class="dots" aria-hidden="true">${pages.map((_, i) => html`<i class=${i === page ? "on" : ""}></i>`)}</div>` : nothing}
    </div></ha-card>`;
  }

  static styles = [tokens, css`
    .box { border-radius: 28px; padding: 6px; background: var(--a-offBg); display: flex; flex-direction: column; gap: 6px; }
    .box.on { background: var(--a-onTint); }
    .pill.on { background: var(--a-offBadge); }
    :host(.dark) .pill.on { background: var(--a-offBg); }
    .pill.is-off { background: var(--a-offBadge); }
    .fill { background: var(--a-onFill); }
    :host(.dark) .sb .orb { width: 30px; height: 30px; }
    .drag.on .txt { color: var(--a-onText); }
    .drag.is-off .txt { color: var(--a-text); }
    .pages { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; }
    .pages::-webkit-scrollbar { display: none; }
    .pg { flex: 0 0 100%; scroll-snap-align: start; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; padding: 2px 2px 0; align-content: start; }
    .sb { display: flex; align-items: center; gap: 8px; height: 44px; border-radius: 22px; padding: 0 10px 0 4px; min-width: 0; text-align: left; font-size: 13px; color: var(--a-text); }
    .sb .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
    .sb .orb { width: 34px; height: 34px; }
    .sb .orb.auto { background: var(--a-offBadge); display: flex; align-items: center; justify-content: center; color: var(--a-sub); }
    .sb .orb.auto ha-icon { --mdc-icon-size: 18px; }
    .sb.sel { background: color-mix(in srgb, var(--sc) 48%, var(--a-offBg)); color: var(--a-onText); font-weight: 600; box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); }
    :host(.dark) .sb.sel { background: color-mix(in srgb, var(--sc) 30%, var(--a-offBg)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); }
    .dots { display: flex; justify-content: center; gap: 5px; padding: 0 0 4px; }
    .dots i { width: 6px; height: 6px; border-radius: 3px; background: var(--a-sub); opacity: .4; transition: width .2s; }
    .dots i.on { width: 16px; opacity: .8; }
    @media (prefers-reduced-motion: reduce) { .dots i { transition: none; } .pages { scroll-behavior: auto; } }
  `];
}

// ---------------------------------------------------------------- 4 / 5 · Full controls / Compact controls
class LmHueCard extends LmCardBase {
  getCardSize() { return this._config?.brightness ? 3 : 1; }
  getGridOptions() { return { columns: 12, rows: this._config?.brightness ? 3 : 1, min_columns: 6 }; }

  render() {
    if (!this.hass || !this._config) return nothing;
    const e = this._config.entity;
    if (!this.hass.states[e]) return this.missing();
    const a = roomAttrs(this.hass, e);
    const name = roomName(this.hass, this._config);
    if (!this._config.brightness) {
      return html`<ha-card><div class="compact ${a.on ? "on" : ""}">
        ${this.iconToggle(a.on, roomIcon(a.room_icon, a.room_name), name, 40)}
        <div class="txt" style="flex:none;width:72px"><div class="name">${name}</div><div class="sub">${a.on ? a.active_scene || "On" : "Off"}</div></div>
        <div style="flex:1;min-width:0">${this.chips(e, true, true)}</div>
        ${this.plus(name)}
      </div></ha-card>`;
    }
    const bri = brightnessOf(this.hass, e);
    return html`<ha-card><div class="hue ${a.on ? "on" : ""}">
      <div class="head">
        ${this.iconToggle(a.on, roomIcon(a.room_icon, a.room_name), name, 52)}
        <div class="txt" style="flex:1"><div class="name">${name}</div><div class="sub">${planLine(this.hass, e)}</div></div>
        ${this.plus(name)}
      </div>
      ${this.chips(e)}
      <div class="bri drag ${a.on ? "" : "is-off"}"><span class="fill"></span><b><span class="bl">Brightness</span><span data-pct style="margin-left:4px" .textContent=${a.on ? `${bri}%` : "Off · drag to turn on"}></span></b></div>
    </div></ha-card>`;
  }

  static styles = [tokens, css`
    .hue { border-radius: 28px; padding: 14px; background: var(--a-offBg); color: var(--a-text); display: flex; flex-direction: column; gap: 12px; }
    .hue.on { background: var(--a-onTint); color: var(--a-onText); }
    .head { display: flex; align-items: center; gap: 12px; }
    .bri { position: relative; height: 48px; border-radius: 24px; background: var(--a-chipBg); overflow: hidden; }
    .bri .fill { background: var(--a-track); }
    .bri b { position: absolute; left: 16px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 14px; font-weight: 600; pointer-events: none; }
    .compact { border-radius: 28px; padding: 8px 4px 8px 8px; background: var(--a-offBg); color: var(--a-text); display: flex; align-items: center; gap: 10px; }
    .compact.on { background: var(--a-onTint); color: var(--a-onText); }
    .compact .chips { gap: 6px; }
    .compact .chip:not(.sel) { background: var(--a-offBadge); }
  `];
}

// ---------------------------------------------------------------- registration
const define = (name: string, cls: CustomElementConstructor) => { if (!customElements.get(name)) customElements.define(name, cls); };
define("lm-room-popup", LmRoomPopup);
define("light-manager-room-card", LmRoomCard);
define("light-manager-slider-card", LmSliderCard);
define("light-manager-toggle-card", LmToggleCard);
define("light-manager-icon-toggle-card", LmIconToggleCard);
define("light-manager-hue-card", LmHueCard);
define("light-manager-scenes-card", LmScenesCard);

const w = window as any;
w.customCards = w.customCards || [];
for (const [type, name, description] of [
  ["light-manager-room-card", "Light Manager room", "Room button: tap toggles, + opens scenes, brightness and warmth."],
  ["light-manager-slider-card", "Light Manager room with brightness", "Room button you drag sideways to dim; the icon switches the room, + opens scenes."],
  ["light-manager-toggle-card", "Light Manager toggle", "Bulb tile (4 per row): tap toggles the room, hold for scenes."],
  ["light-manager-icon-toggle-card", "Light Manager toggle · room icon", "Small toggle showing the room's own icon (4 per row): tap toggles the room, hold for scenes."],
  ["light-manager-scenes-card", "Light Manager scene buttons", "Brightness button on top, Auto and the room's favourite scenes as buttons below; swipe for more."],
  ["light-manager-hue-card", "Light Manager controls", "Full controls: the icon switches the room, + opens scenes; Auto, favourite scenes and a brightness bar. Untick the bar for Compact controls."],
]) {
  if (!w.customCards.some((c: any) => c.type === type)) w.customCards.push({
    type, name, description, preview: true,
    documentationURL: "https://github.com/MattH5/HA_Light_Manager#light-manager-cards",
  });
}

// the "Light Manager rooms" automatic section for HA's add-section dialog
registerSectionStrategy();
