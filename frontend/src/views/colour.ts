/**
 * Colour sheet: replaces the browser's colour input in the scene editor.
 * Single colour: Colour (hue/saturation wheel, always full value) or White (kelvin bar), plus brightness,
 * quick picks and Recent. Palette mode (dynamic parts): every palette colour is a numbered handle on the
 * same wheel; dots pick the active one, + adds (up to 6), a long press removes. "Try on lights" previews
 * live; Cancel puts the scene (and the room) back. The scene data model is unchanged.
 */

import { html, nothing } from "lit";
import type { Scene } from "../types";
import { humanize, kColour, rgbToHex } from "../util";
import { reactive } from "../store";
import { View } from "./view";

type RGB = [number, number, number];
/** A wheel position; `rgb` keeps a picked swatch exact (the wheel itself is always full value). */
interface HS { h: number; s: number; rgb?: RGB }

/** Ten soft, lamp-friendly colours: amber, orange, coral, rose, magenta, violet, blue, teal, green, gold. */
export const QUICK_COLOURS: RGB[] = [[255, 180, 105], [255, 138, 70], [255, 95, 90], [255, 70, 130], [200, 80, 220],
  [130, 90, 255], [80, 140, 255], [60, 200, 190], [90, 210, 110], [255, 210, 80]];

export function hsvToRgb(h: number, s: number, v = 1): RGB {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map((x) => Math.round(x * 255)) as RGB;
}

/** The colour an HS stands for: the exact picked RGB if there is one, else the wheel colour. */
const hsRgb = (x: HS): RGB => x.rgb || hsvToRgb(x.h, x.s);

export function rgbToHs([r, g, b]: number[]): HS {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0 };
}

const css = (c: number[]) => `rgb(${c.join(",")})`;
const kRgb = (k: number) => kColour(k).match(/\d+/g)!.map(Number) as RGB;

export interface ColourSheet {
  mode: "single" | "palette";
  title: string;
  sub: string;
  kind: "colour" | "white";
  hs: HS;
  kelvin: number;
  bri: number;
  palette: HS[];
  active: number;
  effect?: string;
  apply: (p: Record<string, any>) => void;
  before: string; // the scene being edited, as JSON, for Cancel
  trying: boolean;
  startedPreview: boolean;
}

export class ColourView extends View {
  /** The colour sheet while it is open. */
  declare _colour?: ColourSheet;

  editorOpened() { this._colour = undefined; }

  /** The sheet's wheel and bars follow every new hass. */
  liveHass() { return !!this._colour; }

  /** Open the sheet for a single colour (static part in Colour mode). */
  _openColour(part: Scene, apply: (p: Record<string, any>) => void, sub: string) {
    const white = part.color_mode === "color_temp";
    this._colour = {
      mode: "single", title: sub.includes("accent") ? "Accent colour" : "Colour", sub,
      kind: white ? "white" : "colour", hs: { ...rgbToHs(part.rgb_color || [255, 180, 105]), rgb: part.rgb_color || [255, 180, 105] }, kelvin: part.color_temp_kelvin || 2700,
      bri: part.brightness ?? 70, palette: [], active: 0, apply, before: JSON.stringify(this.s._edit!.item), trying: false, startedPreview: false,
    };
  }

  /** Open the sheet on a dynamic part's palette. */
  _openPalette(part: Scene, apply: (p: Record<string, any>) => void, sub: string, active = 0) {
    const pal = (part.palette?.length ? part.palette : [[255, 94, 58], [255, 154, 68]]).map((c) => ({ ...rgbToHs(c), rgb: c as RGB }));
    this._colour = {
      mode: "palette", title: "Palette colours", sub, kind: "colour", hs: pal[0], kelvin: part.color_temp_kelvin || 2700,
      bri: part.brightness ?? 70, palette: pal, active: Math.min(active, pal.length - 1), effect: `${humanize(part.effect || "rotate")} every ${part.interval ?? 20} s`,
      apply, before: JSON.stringify(this.s._edit!.item), trying: false, startedPreview: false,
    };
  }

  /** What the sheet would write into the scene part. */
  _colourResult(c: ColourSheet): Record<string, any> {
    if (c.mode === "palette") return { palette: c.palette.map(hsRgb), brightness: c.bri };
    return c.kind === "white" ? { color_mode: "color_temp", color_temp_kelvin: c.kelvin, brightness: c.bri }
      : { color_mode: "rgb", rgb_color: hsRgb(c.hs), brightness: c.bri };
  }

  /** Change the sheet; while trying, the scene (and so the live preview) follows straight away. */
  _cset(p: Partial<ColourSheet>) {
    const c = { ...this._colour!, ...p };
    this._colour = c;
    if (c.trying) c.apply(this._colourResult(c));
  }

  /** The selected colour (single: hs; palette: the active handle). */
  _cCur(c: ColourSheet): HS { return c.mode === "palette" ? c.palette[c.active] : c.hs; }

  _cSetCur(hs: HS) {
    const c = this._colour!;
    if (c.mode === "palette") this._cset({ palette: c.palette.map((x, i) => (i === c.active ? hs : x)) });
    else this._cset({ hs });
  }

  /** Lights' white range for the scene's rooms, within 2000–6500K. */
  _kRange(): [number, number] {
    const lights = [...new Set(this.s.enabledRooms.flatMap((r) => this.s._rs(r.id)?.lights || []))].map((e) => this.hass.states[e]?.attributes).filter((a) => a?.min_color_temp_kelvin);
    if (!lights.length) return [2000, 6500];
    return [Math.max(2000, Math.min(...lights.map((a: any) => a.min_color_temp_kelvin))), Math.min(6500, Math.max(...lights.map((a: any) => a.max_color_temp_kelvin)))];
  }

  async _cTry() {
    const c = this._colour!;
    if (c.trying) { // stop: back to the scene as it was, and the room with it
      this.s._edit = { ...this.s._edit!, item: JSON.parse(c.before) };
      if (c.startedPreview) { this.s._previewRoom = undefined; this.s._ws({ type: "light_manager/preview_end", restore: true }); } else this.s._queuePreview();
      this._colour = { ...c, trying: false, startedPreview: false };
      return;
    }
    let started = false;
    if (!this.s._previewRoom) {
      const room = this.v.scenes._defaultTryRoom(this.s._edit!.item);
      if (room) { this.s._startPreview(room); started = true; }
    }
    this._colour = { ...c, trying: true, startedPreview: started };
    c.apply(this._colourResult(c));
    if (started) await this.s._sendPreview();
  }

  _cCancel() {
    const c = this._colour!;
    if (c.trying) {
      this.s._edit = { ...this.s._edit!, item: JSON.parse(c.before) };
      if (c.startedPreview) { this.s._previewRoom = undefined; this.s._ws({ type: "light_manager/preview_end", restore: true }); } else this.s._queuePreview();
    }
    this._colour = undefined;
  }

  _cDone() {
    const c = this._colour!;
    c.apply(this._colourResult(c));
    // Recent: the colours just used, newest first, without repeats (stored in the LM settings)
    const used = c.mode === "palette" ? c.palette.map(hsRgb) : c.kind === "colour" ? [hsRgb(c.hs)] : [];
    if (used.length) {
      const old = this.s._config?.settings?.recent_colours || [];
      const key = (x: number[]) => rgbToHex(x);
      const recent = [...used, ...old].filter((x, i, a) => a.findIndex((y) => key(y) === key(x)) === i).slice(0, 8);
      this.hass.callWS({ type: "light_manager/settings", recent_colours: recent }).catch(() => undefined);
    }
    this._colour = undefined;
  }

  /** Pointer drag with capture (wheel, white bar, brightness bar). */
  _cDrag(e: PointerEvent, onMove: (ev: PointerEvent, r: DOMRect) => void) {
    const el = e.currentTarget as HTMLElement;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const r = el.getBoundingClientRect();
    onMove(e, r);
    const mv = (ev: PointerEvent) => onMove(ev, el.getBoundingClientRect());
    const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }

  /** Arrow keys on the sheet's sliders: Left/Down = -1 step, Right/Up = +1 (Home/End to the ends). */
  _cKey(e: KeyboardEvent, apply: (dir: number) => void) {
    const dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -1000, End: 1000 }[e.key];
    if (dir === undefined) return;
    e.preventDefault();
    apply(dir);
  }

  private _palHold?: number;
  private _palHeld = false;

  _renderColourSheet() {
    const c = this._colour!;
    const palette = c.mode === "palette";
    const white = !palette && c.kind === "white";
    const cur = this._cCur(c);
    const rgb = white ? kRgb(c.kelvin) : hsRgb(cur);
    const [klo, khi] = this._kRange();
    const near = (a: number[], b: number[]) => a.every((v, j) => Math.abs(v - b[j]) < 10);
    const pos = (x: HS) => { const a = ((x.h - 90) * Math.PI) / 180; return `left:${50 + Math.cos(a) * x.s * 50}%;top:${50 + Math.sin(a) * x.s * 50}%`; };
    const recent = this.s._config?.settings?.recent_colours || [];
    const pick = (q: number[]) => this._cSetCur({ ...rgbToHs(q), rgb: q as RGB }); // keep the swatch's exact colour
    const wheel = (ev: PointerEvent, r: DOMRect) => {
      const dx = ev.clientX - r.left - r.width / 2, dy = ev.clientY - r.top - r.height / 2;
      this._cSetCur({ h: ((Math.atan2(dy, dx) * 180) / Math.PI + 450) % 360, s: Math.min(1, Math.hypot(dx, dy) / (r.width / 2)) });
    };
    return html`<lm-dialog heading=${c.title} @closed=${() => this._cCancel()}>
      <div class="cshead"><div class="grow muted small">${c.sub}</div>
        <button class="btn small ${c.trying ? "primary" : ""}" aria-pressed=${c.trying ? "true" : "false"} @click=${() => this._cTry()}>
          <ha-icon icon=${c.trying ? "mdi:eye-off-outline" : "mdi:eye-outline"}></ha-icon>${c.trying ? "Trying…" : "Try on lights"}</button></div>
      ${palette ? nothing : html`<div class="segc">
        <button class=${c.kind === "colour" ? "sel" : ""} @click=${() => this._cset({ kind: "colour" })}><i class="dotc hue"></i>Colour</button>
        <button class=${white ? "sel" : ""} @click=${() => this._cset({ kind: "white", kelvin: Math.min(khi, Math.max(klo, c.kelvin)) })}><i class="dotc wht"></i>White</button></div>`}
      ${white ? html`<div class="wpane">
          <div class="whitebar" role="slider" tabindex="0" aria-label="White" aria-valuemin=${klo} aria-valuemax=${khi} aria-valuenow=${c.kelvin}
            @keydown=${(e: KeyboardEvent) => this._cKey(e, (d) => this._cset({ kelvin: Math.min(khi, Math.max(klo, Math.round((c.kelvin + d * 100) / 50) * 50)) }))}
            @pointerdown=${(e: PointerEvent) => this._cDrag(e, (ev, r) => this._cset({ kelvin: Math.round((klo + Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (khi - klo)) / 50) * 50 }))}>
            <span class="knob" style="left:${((c.kelvin - klo) / (khi - klo || 1)) * 100}%"></span></div>
          <div class="wlabels"><span>Candle ${klo}K</span><b>${c.kelvin}K</b><span>Daylight ${khi}K</span></div></div>`
        : html`<div class="wheel" role="slider" tabindex="0" aria-label="Colour wheel: Left and Right change the hue, Up and Down the saturation"
            aria-valuetext=${rgbToHex(rgb).toUpperCase()} @keydown=${(e: KeyboardEvent) => this._cKey(e, (d) => {
              const x = this._cCur(c), vert = e.key === "ArrowUp" || e.key === "ArrowDown";
              this._cSetCur(vert ? { h: x.h, s: Math.min(1, Math.max(0, x.s + d * 0.05)) } : { h: (x.h + Math.max(-1, Math.min(1, d)) * 5 + 360) % 360, s: x.s });
            })}
            @pointerdown=${(e: PointerEvent) => this._cDrag(e, wheel)}>
          ${(palette ? c.palette : [c.hs]).map((x, i) => html`<span class="whandle ${palette && i === c.active ? "active" : ""}" style="${pos(x)};background:${css(hsRgb(x))}">${palette ? html`<span class="n">${i + 1}</span>` : nothing}</span>`)}</div>`}
      ${palette ? html`<div class="sect" style="margin-top:0"><span class="grow">Palette colours</span><span class="sectval">${c.effect || ""}</span></div>
        <div class="palrow">${c.palette.map((x, i) => html`<button class="pdot ${i === c.active ? "sel" : ""}" aria-label="Palette colour ${i + 1}${c.palette.length > 2 ? " (hold to remove)" : ""}" style="background:${css(hsRgb(x))}"
            @pointerdown=${() => { this._palHeld = false; clearTimeout(this._palHold); if (c.palette.length > 2) this._palHold = window.setTimeout(() => {
              this._palHeld = true; const p = this._colour!.palette.filter((_, j) => j !== i); this._cset({ palette: p, active: Math.min(this._colour!.active, p.length - 1) }); }, 600); }}
            @pointerup=${() => clearTimeout(this._palHold)} @pointerleave=${() => clearTimeout(this._palHold)} @contextmenu=${(e: Event) => e.preventDefault()}
            @click=${() => { if (this._palHeld) { this._palHeld = false; return; } this._cset({ active: i }); }}></button>`)}
          ${c.palette.length < 6 ? html`<button class="addc" aria-label="Add a colour" @click=${() => { const last = c.palette[c.palette.length - 1];
            this._cset({ palette: [...c.palette, { h: (last.h + 40) % 360, s: 0.7 }], active: c.palette.length }); }}>+</button>` : nothing}</div>
        <div class="muted small">Tap a dot to move its handle; hold a dot to remove it.</div>` : nothing}
      <div class="cbri" style="--cur:${css(rgb)}" role="slider" tabindex="0" aria-label="Brightness" aria-valuemin="1" aria-valuemax="100" aria-valuenow=${c.bri}
        @keydown=${(e: KeyboardEvent) => this._cKey(e, (d) => this._cset({ bri: Math.max(1, Math.min(100, c.bri + d * 5)) }))}
        @pointerdown=${(e: PointerEvent) => this._cDrag(e, (ev, r) => this._cset({ bri: Math.max(1, Math.min(100, Math.round(((ev.clientX - r.left) / r.width) * 100))) }))}>
        <span class="lvl" style="width:${c.bri}%"></span><b>Brightness&nbsp;${c.bri}%</b></div>
      ${white ? nothing : html`<div class="sect" style="margin-top:0">Quick picks</div>
        <div class="qsw">${QUICK_COLOURS.map((q) => html`<button class=${near(q, rgb) ? "sel" : ""} aria-label=${rgbToHex(q).toUpperCase()} style="background:${css(q)}" @click=${() => pick(q)}></button>`)}</div>
        ${recent.length ? html`<div class="sect" style="margin-top:0">Recent</div>
          <div class="qsw recent">${recent.map((q) => html`<button aria-label=${rgbToHex(q).toUpperCase()} style="background:${css(q)}" @click=${() => pick(q)}></button>`)}</div>` : nothing}`}
      <div slot="footer" class="row grow">
        <span class="cprev"><i style="background:${css(rgb)}"></i>${white ? `${c.kelvin}K white` : rgbToHex(rgb).toUpperCase()}</span>
        <span class="grow"></span>
        <button class="btn" @click=${() => this._cCancel()}>Cancel</button>
        <button class="btn primary" @click=${() => this._cDone()}>Done</button>
      </div>
    </lm-dialog>`;
  }
}

reactive(ColourView, ["_colour"]);
