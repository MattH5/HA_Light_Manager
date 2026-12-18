/** Small shared helpers: ids, entity names and areas, scene colours (tints, gradients, tile layers), white-only and error text. */
import type { Hass, Scene } from "./types";
import { contrast, css, dotRgb, kRgb, over, type RGB } from "./look";

export const uid = () => Math.random().toString(16).slice(2, 14);
export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));

/** Text for an error shown to the user; never "[object Object]". */
export const errText = (e: any): string =>
  typeof e === "string" ? e : e?.message || e?.code || JSON.stringify(e) || String(e);

/**
 * Approximate RGB for a colour temperature.
 * Algorithm by Tanner Helland (2012): https://tannerhelland.com/2012/09/18/convert-temperature-rgb-algorithm-code.html
 */
export function kelvinToRgb(k: number): [number, number, number] {
  const t = k / 100;
  let r: number, g: number, b: number;
  if (t <= 66) {
    r = 255;
    g = 99.47 * Math.log(t) - 161.12;
    b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  } else {
    r = 329.7 * Math.pow(t - 60, -0.1332);
    g = 288.12 * Math.pow(t - 60, -0.0755);
    b = 255;
  }
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return [c(r), c(g), c(b)];
}

/** A scene's dot colour as a CSS colour (with alpha), or the divider colour for none. */
export function sceneColor(s: Scene | undefined, alpha = 1): string {
  if (!s) return "var(--divider-color)";
  const [r, g, b] = sceneDot(s);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const rgbToHex = (c?: number[]) =>
  "#" + (c || [255, 255, 255]).map((v) => v.toString(16).padStart(2, "0")).join("");
export const hexToRgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

export const friendly = (hass: Hass, entityId: string) =>
  hass.states[entityId]?.attributes?.friendly_name || entityId;

export function entityArea(hass: Hass, entityId: string): string | undefined {
  const ent = hass.entities?.[entityId];
  if (!ent) return undefined;
  if (ent.area_id) return ent.area_id;
  return ent.device_id ? hass.devices?.[ent.device_id]?.area_id : undefined;
}

export const areaName = (hass: Hass, areaId?: string | null) =>
  (areaId && hass.areas?.[areaId]?.name) || "No area";

export const humanize = (s?: unknown) =>
  String(s ?? "").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const fmtTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

export { kColour } from "./look";

/** The part a scene's tile and picture show: its colour main part, else a colour scene's accent, else its main. */
export function lookPart(s: Scene): Scene {
  if (s.main_colour && Object.keys(s.main_colour).length) return { ...s, ...s.main_colour } as Scene;
  if (s.kind === "colour" && s.accent) return { ...s, ...s.accent } as Scene;
  return s;
}

/** Tint colour for a scene in design A: temperature colour for whites, the colour for colour scenes (the shared
 *  dot colour, `look.dotRgb`, the same as the cards'). */
export function sceneTint(s?: Scene | null): string {
  return s ? css(dotRgb(lookPart(s))) : "#ffb469";
}
/** The scene's dot colour as RGB (see sceneTint). */
export const sceneDot = (s?: Scene | null): RGB => dotRgb(s ? lookPart(s) : undefined);

/** Gradient for dynamic (or colour-collection) scenes; undefined for plain scenes. */
export function sceneGradient(s: Scene): string | undefined {
  const d = lookPart(s);
  if (d.type !== "dynamic" || !d.palette?.length) return undefined;
  return `linear-gradient(135deg, ${d.palette.map((c) => `rgb(${c})`).join(", ")})`;
}

/** Two-tone tile layers: top = main lights, bottom = accent lights, fading together.
 *  `colourMains`: the room has main lights that can do colour, so a scene's main_colour shows on top. */
export interface TileLayer { bg: string; rgb: number[]; dyn: boolean; interval?: number; n?: number; brightness: number }
const PAPER = [230, 230, 227];
const paper = (c: number[], w: number) => c.map((v, i) => Math.round(v * w + PAPER[i] * (1 - w)));
function tileLayer(p: Partial<Scene> | undefined, kelvin: number, brightness: number): TileLayer {
  if (p && p.type === "dynamic" && p.palette?.length) {
    const cols = p.palette.map((c) => paper(c, 0.72));
    return { bg: `linear-gradient(90deg, ${[...cols, cols[0]].map((c) => `rgb(${c})`).join(", ")})`, rgb: cols[0], dyn: true, interval: p.interval, n: cols.length, brightness: p.brightness ?? brightness };
  }
  if (p && p.color_mode === "rgb" && p.rgb_color) { const c = paper(p.rgb_color, 0.72); return { bg: `rgb(${c})`, rgb: c, dyn: false, brightness: p.brightness ?? brightness }; }
  const c = paper(kRgb(p?.color_temp_kelvin || kelvin), 0.55);
  return { bg: `rgb(${c})`, rgb: c, dyn: false, brightness: p?.brightness ?? brightness };
}
export interface TileText { dark: boolean; scrL: number; scrD: number }
export function tileLayers(s: Scene, colourMains = true): { top: TileLayer; bottom: TileLayer; text: TileText } {
  const kelvin = s.color_temp_kelvin || 2700;
  const mc = colourMains && s.main_colour && Object.keys(s.main_colour).length ? s.main_colour : undefined;
  const mainPart = mc || (s.type === "dynamic" || s.color_mode === "rgb" ? s : { color_temp_kelvin: kelvin, brightness: s.brightness });
  const top = tileLayer(mainPart, kelvin, s.brightness);
  const bottom = s.accent && Object.keys(s.accent).length ? tileLayer({ ...s, ...s.accent } as Scene, kelvin, s.accent.brightness ?? s.brightness) : top;
  return { top, bottom, text: tileText([...layerColours(top), ...layerColours(bottom)]) };
}

/** Every colour a layer can show under the tile's text: its colour, or for a drifting gradient points all along it. */
function layerColours(l: TileLayer): number[][] {
  const stops = (l.bg.match(/rgb\([^)]*\)/g) || []).map((x) => x.match(/\d+/g)!.map(Number));
  if (stops.length < 2) return stops.length ? stops : [l.rgb];
  const out: number[][] = [];
  for (let i = 0; i < stops.length - 1; i++) for (let t = 0; t < 1; t += 0.125) out.push(over(stops[i + 1], t, stops[i]));
  return [...out, stops[stops.length - 1]];
}

/** u3: tile text colour and the soft scrim under it, so the name and subtitle keep 4.5:1 on every colour that can be
 *  under them (both layers, conservatively, in light and in dark where the tile is dimmed by TILE_DIM). Dark text with
 *  a light scrim or white text with a dark one, whichever needs less scrim; usually none. */
export const TILE_DIM = 0.14;
export const TILE_INK: RGB = [42, 26, 8];
function tileText(cols: number[][]): TileText {
  const need = (ink: number[], scrim: number[], dim: number) => {
    for (let a = 0; a <= 0.7; a += 0.02) {
      if (cols.every((c) => contrast(ink, over(scrim, a, over([0, 0, 0], dim, c))) >= 4.6)) return Math.round(a * 100) / 100;
    }
    return 0.7;
  };
  const dark = [need(TILE_INK, [255, 255, 255], 0), need(TILE_INK, [255, 255, 255], TILE_DIM)];
  const white = [need([255, 255, 255], [0, 0, 0], 0), need([255, 255, 255], [0, 0, 0], TILE_DIM)];
  const useDark = Math.max(...dark) <= Math.max(...white);
  const [scrL, scrD] = useDark ? dark : white;
  return { dark: useDark, scrL, scrD };
}

const filled = (o?: Partial<Scene> | null) => !!o && Object.keys(o).length > 0;
export const hasMotion = (s: Scene) => !!s.ext?.dynamic || [s, s.main_colour, s.accent].some(
  (part) => part?.type === "dynamic" || part?.breathe?.on || part?.flicker?.on,
);

/** A scene with colour in it (colour main lights, or a colour/changing accent): offers the white-only choice. */
export const hasColour = (s: Scene) => filled(s.main_colour) || (filled(s.accent) && (s.accent!.type === "dynamic" || s.accent!.color_mode === "rgb"));
/** What white-only main lights get: "off", a level (dim) or undefined (same as the main lights). */
export function whiteOnly(s: Scene): "off" | number | undefined {
  const w = s.white_only;
  if (!w || !hasColour(s) || s.color_mode === "brightness") return undefined;
  return w.mode === "off" ? "off" : w.mode === "dim" ? w.brightness ?? s.brightness : undefined;
}
