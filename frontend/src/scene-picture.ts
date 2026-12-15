/** `lm-scene-picture`: the scene editor's animated room picture (see the class comment below). */
import { LitElement, html, css, nothing } from "lit";
import type { Scene } from "./types";
import { kelvinToRgb, whiteOnly } from "./util";

/**
 * A room at night lit by a scene. Ceiling glow = the main lights (main_colour when set, else the main
 * part); two lamps and a strip = the accent lights, or, without their own part, the same as the ceiling.
 * Changing colours follow the engine: rotate shifts the palette along the lights, random picks per light,
 * together gives every light the same colour. Breathe runs on its own clock (half a breath down to its depth,
 * half back). Take turns starts light i's changes i x (step / lights) later. Flicker gives each light its own level in
 * the range at its own irregular moments (base x 0.5-1.5). Speed: Real time / 10x / Paused.
 * Tapping the ceiling or a lamp fires `lm-jump` with detail "main" or "accent". Reduced motion: still.
 */
type Rgb = number[];
interface Part { type?: string; palette?: Rgb[]; effect?: string; interval?: number; step_transition?: number; brightness?: number;
  color_mode?: string; rgb_color?: Rgb; color_temp_kelvin?: number; timing?: string; breathe?: { on?: boolean; to?: number; period_s?: number };
  flicker?: { on?: boolean; low?: number; high?: number; speed?: string } }
type Which = "main" | "acc";

/** The engine's MIN_DYNAMIC_INTERVAL: the shortest step (colour, half a breath, a flicker) the lights can follow. */
export const MIN_INTERVAL = 0.25;
/** The engine's PHOTOSENSITIVE_STEP: steps shorter than this change a light more than 3 times a second. */
export const PHOTOSENSITIVE_STEP = 0.35;
const N = { main: 1, acc: 3 };
const rgba = ([r, g, b]: Rgb, a = 1) => `rgba(${r},${g},${b},${a})`;
const partRgb = (p: Part): Rgb => (p.color_mode === "rgb" && p.rgb_color ? p.rgb_color : kelvinToRgb(p.color_temp_kelvin || 2700));
/** Brightness to glow strength: dim scenes still need to show in a small picture. */
const glow = (bri: number) => 0.18 + 0.82 * Math.pow(Math.max(1, bri) / 100, 0.6);
const changing = (p: Part) => p.type === "dynamic" && !!p.palette?.length;
const interval = (p: Part) => Math.max(MIN_INTERVAL, Number(p.interval ?? 20));
const stepFade = (p: Part) => Math.min(p.step_transition == null ? interval(p) * 0.8 : Number(p.step_transition), interval(p));
const FLICKER_S: Record<string, number> = { slow: 3, medium: 1.5, fast: 0.8 }; // engine FLICKER_BASE
const flick = (p: Part) => (p.flicker?.on ? { lo: Math.max(5, p.flicker.low ?? 55), hi: Math.min(100, p.flicker.high ?? 100), base: FLICKER_S[p.flicker.speed || "medium"] ?? 1.5 } : undefined);
const breath = (p: Part) => (p.breathe?.on && !p.flicker?.on ? { to: Math.max(5, Math.min(95, p.breathe.to ?? 45)), period: Math.max(2, Math.min(120, p.breathe.period_s ?? 10)) } : undefined);
const has = (o?: Partial<Scene> | null) => !!o && Object.keys(o).length > 0;

/** The two looks the picture shows (same rules as the engine's scene_part / part_role). */
export function pictureParts(s: Scene): { main: Part; acc: Part } {
  const main = (has(s.main_colour) ? { ...s, ...s.main_colour } : s) as Part;
  const acc = (has(s.accent) ? { ...s, ...s.accent } : main) as Part;
  return { main, acc };
}

export class LmScenePicture extends LitElement {
  static properties = { scene: { attribute: false }, _speed: { state: true }, _tick: { state: true } };
  declare scene: Scene;
  declare _speed: number;
  declare _tick: number;
  /** Pending clock timers; each removes itself when it fires, so a long-open editor doesn't pile up ids. */
  private _timers = new Set<number>();
  private _step = { main: 0, acc: 0 };
  private _low = { main: false, acc: false };
  private _fade = { main: 0, acc: 0 };
  private _bfade = { main: 0, acc: 0 };
  private _rand: Record<Which, Rgb[]> = { main: [], acc: [] };
  private _flick: Record<Which, { lvl: number; fade: number }[]> = { main: [], acc: [] };
  private _key = "";

  constructor() {
    super();
    this._speed = 10;
    this._tick = 0;
  }

  private get _still() {
    return this._speed === 0 || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }

  willUpdate(changed: Map<string, unknown>) {
    if (!this.scene || !(changed.has("scene") || changed.has("_speed"))) return;
    const parts = pictureParts(this.scene);
    // restart the clocks only when timing or palette changed; other edits repaint in place
    const key = JSON.stringify([this._speed, [parts.main, parts.acc].map((p) => [p.type, p.palette, p.effect, p.interval, p.step_transition, p.breathe, p.timing, p.flicker])]);
    if (key === this._key) return;
    this._key = key;
    this._stop();
    if (!changed.has("_speed")) { this._step = { main: 0, acc: 0 }; this._low = { main: false, acc: false }; }
    this._fade = { main: 0, acc: 0 };
    this._bfade = { main: 0, acc: 0 };
    for (const w of ["main", "acc"] as Which[]) { this._roll(w, parts[w]); this._start(w, parts[w]); }
  }

  private _roll(w: Which, p: Part) {
    if (changing(p) && p.effect === "random") this._rand[w] = Array.from({ length: N[w] }, () => p.palette![Math.floor(Math.random() * p.palette!.length)]);
  }

  private _start(w: Which, p: Part) {
    if (this._still) return;
    const every = (s: number, fn: () => void) => {
      const tick = () => { fn(); this._tick++; this._later(tick, (s * 1000) / this._speed); };
      this._later(tick, (s * 1000) / this._speed);
    };
    if (changing(p)) every(interval(p), () => { this._step[w]++; this._roll(w, p); this._fade[w] = stepFade(p) / this._speed; });
    const f = flick(p);
    this._flick[w] = [];
    if (f) for (let i = 0; i < N[w]; i++) {
      this._flick[w][i] = { lvl: 1, fade: 0 };
      const next = () => {
        const gap = Math.max(MIN_INTERVAL, f.base * (0.5 + Math.random()));
        this._flick[w][i] = { lvl: (f.lo + Math.random() * (f.hi - f.lo)) / 100, fade: (gap * 0.6) / this._speed };
        this._tick++;
        this._later(next, (gap * 1000) / this._speed);
      };
      this._later(next, (Math.random() * f.base * 1000) / this._speed);
    }
    const b = breath(p);
    if (b) every(Math.max(MIN_INTERVAL, b.period / 2), () => { this._low[w] = !this._low[w]; this._bfade[w] = b.period / 2 / this._speed; });
  }

  /** Run fn after ms, tracked so _stop() can cancel it. */
  private _later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => { this._timers.delete(id); fn(); }, ms);
    this._timers.add(id);
  }

  private _stop() {
    this._timers.forEach(clearTimeout);
    this._timers.clear();
  }

  connectedCallback() {
    super.connectedCallback();
    this._key = ""; // restart clocks after being reattached
    if (this.scene) this.requestUpdate("scene");
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stop();
  }

  /** Colour, brightness and CSS transition for light i of a part. */
  private _light(w: Which, p: Part, i: number) {
    const n = N[w];
    let c: Rgb = partRgb(p);
    if (changing(p)) {
      const pal = p.palette!, step = this._step[w];
      c = p.effect === "random" ? this._rand[w][i] || pal[0] : p.effect === "together" ? pal[step % pal.length] : pal[(i + step) % pal.length];
    }
    const b = breath(p), bri0 = p.brightness ?? 70;
    const fl = flick(p) ? this._flick[w][i] : undefined;
    const bri = fl ? Math.max(1, bri0 * fl.lvl) : b && this._low[w] ? Math.max(1, Math.round((bri0 * b.to) / 100)) : bri0;
    const turns = p.timing === "turns" && n > 1;
    const cLag = turns && changing(p) ? (i * interval(p)) / n / Math.max(1, this._speed) : 0;
    const bLag = turns && b ? (i * b.period) / n / Math.max(1, this._speed) : 0;
    // colour and breath can fade at different speeds: background follows the colour, opacity the breath
    const peak = b || fl ? Math.max(1, bri0) : bri;
    const tr = `transition: background ${this._fade[w]}s linear ${cLag}s, box-shadow ${this._fade[w]}s linear ${cLag}s, opacity ${fl ? fl.fade : this._bfade[w]}s ease-in-out ${fl ? 0 : bLag}s`;
    return { c, bri: peak, op: b || fl ? glow(bri) / glow(peak) : 1, tr };
  }

  /** Enter or Space on a focusable light jumps like a tap. */
  private _jumpKey(e: KeyboardEvent, where: "main" | "accent") {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._jump(where); }
  }

  private _jump(where: "main" | "accent") {
    this.dispatchEvent(new CustomEvent("lm-jump", { detail: where, bubbles: true, composed: true }));
  }

  render() {
    if (!this.scene) return nothing;
    const s = this.scene, parts = pictureParts(s);
    const g = (c: Rgb, bri: number) => `radial-gradient(closest-side, ${rgba(c, glow(bri))}, transparent)`;
    const m = this._light("main", parts.main, 0);
    const a = [0, 1, 2].map((i) => this._light("acc", parts.acc, i));
    const moving = [parts.main, parts.acc].some((p) => changing(p) || !!breath(p) || !!flick(p));
    const wk = s.color_temp_kelvin || 2700;
    const wo = whiteOnly(s);
    return html`
      <div class="room" role="group" aria-label=${`${s.name || "Scene"} in a room at night`}>
        <div class="ceil" title="Main lights" role="button" tabindex="0" aria-label="Main lights: go to their settings"
          style="background:${g(m.c, m.bri)};opacity:${m.op};${m.tr}" @click=${() => this._jump("main")} @keydown=${(e: KeyboardEvent) => this._jumpKey(e, "main")}></div>
        <div class="lamp l" title="Accent lights" role="button" tabindex="0" aria-label="Accent lights: go to their settings"
          style="background:${g(a[0].c, a[0].bri)};opacity:${a[0].op};${a[0].tr}" @click=${() => this._jump("accent")} @keydown=${(e: KeyboardEvent) => this._jumpKey(e, "accent")}></div>
        <div class="lamp r" title="Accent lights" style="background:${g(a[1].c, a[1].bri)};opacity:${a[1].op};${a[1].tr}" @click=${() => this._jump("accent")}></div>
        <div class="strip" title="Accent lights" style="background:${g(a[2].c, a[2].bri)};opacity:${a[2].op};${a[2].tr}" @click=${() => this._jump("accent")}></div>
        <div class="bulb l" style="background:${rgba(a[0].c)};box-shadow:0 0 12px 4px ${rgba(a[0].c, 0.7)};opacity:${a[0].op};${a[0].tr}"></div>
        <div class="bulb r" style="background:${rgba(a[1].c)};box-shadow:0 0 12px 4px ${rgba(a[1].c, 0.7)};opacity:${a[1].op};${a[1].tr}"></div>
        <div class="floor"></div>
        <span class="tag c">Main lights · tap</span><span class="tag a">Accent lights · tap</span>
        <span class="tag w" title="What white-only lights get"><i style="background:${wo === "off" ? "#333" : rgba(kelvinToRgb(wk))}"></i>White-only ${wo === "off" ? "off" : wo !== undefined ? `${wo}%` : `${wk}K`}</span>
      </div>
      ${moving ? html`<div class="speed" role="radiogroup" aria-label="Picture speed">${[[1, "Real time"], [10, "10× faster"], [0, "Paused"]].map(([v, t]) =>
        html`<button role="radio" aria-checked=${this._speed === v} class=${this._speed === v ? "on" : ""} @click=${() => (this._speed = v as number)}>${t}</button>`)}</div>` : nothing}`;
  }

  static styles = css`
    :host { display: block; }
    .room { position: relative; aspect-ratio: 16 / 9; width: 100%; border-radius: 18px; overflow: hidden; isolation: isolate;
      background: linear-gradient(#1b1d22, #121316 70%); }
    .ceil { position: absolute; left: 50%; top: -38%; width: 120%; height: 120%; transform: translateX(-50%); border-radius: 50%; cursor: pointer; }
    .floor { position: absolute; left: 0; right: 0; bottom: 0; height: 22%; background: linear-gradient(transparent, rgba(0, 0, 0, 0.45)); pointer-events: none; }
    .lamp { position: absolute; bottom: 14%; width: 46%; height: 70%; border-radius: 50%; filter: blur(2px); cursor: pointer; }
    .lamp.l { left: -12%; } .lamp.r { right: -12%; }
    .strip { position: absolute; left: 28%; right: 28%; bottom: 9%; height: 7%; border-radius: 20px; filter: blur(6px); cursor: pointer; }
    .ceil:focus-visible, .lamp:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
    .bulb { position: absolute; bottom: 14%; width: 10px; height: 10px; border-radius: 50%; pointer-events: none; }
    .bulb.l { left: 12%; } .bulb.r { right: 12%; }
    .tag { position: absolute; display: flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px; background: rgba(0, 0, 0, 0.5);
      color: #f1f1f1; font-size: 10.5px; font-weight: 600; line-height: 15px; pointer-events: none; white-space: nowrap; }
    .tag.c { left: 50%; top: 10px; transform: translateX(-50%); }
    .tag.a { left: 8px; bottom: 8px; }
    .tag.w { right: 8px; bottom: 8px; padding-left: 4px; }
    .tag i { width: 13px; height: 13px; border-radius: 50%; display: inline-block; }
    .speed { display: flex; gap: 3px; padding: 3px; margin: 8px auto 0; width: fit-content; border-radius: 11px; background: var(--a-offBg, rgba(127, 127, 127, 0.15)); }
    .speed button { border: 0; background: none; color: var(--a-sub, inherit); font: inherit; font-size: 11.5px; padding: 4px 9px; border-radius: 8px; cursor: pointer; white-space: nowrap; }
    .speed button.on { background: var(--a-selBg, #1f1f1f); color: var(--a-selText, #fff); font-weight: 600; }
    @media (prefers-reduced-motion: reduce) { .room * { transition: none !important; } }
  `;
}

if (!customElements.get("lm-scene-picture")) customElements.define("lm-scene-picture", LmScenePicture);
