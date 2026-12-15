/**
 * Shared by the panel and the cards bundle (keep it small: the cards load on every HA page): the one scene dot colour
 * (colour temperature or RGB to a display colour), the "on" tints made from it for light and dark, contrast maths and
 * default room icons picked from the room's name.
 */
export type RGB = [number, number, number];

/** Display colour for a colour temperature (rough match to Hue bulbs, 2000–6500K). */
const K_STOPS: [number, RGB][] = [[2000, [255, 138, 42]], [2200, [255, 154, 60]], [2700, [255, 180, 105]], [3000, [255, 197, 128]],
  [3500, [255, 214, 160]], [4000, [255, 228, 191]], [4500, [255, 240, 224]], [5000, [238, 242, 255]], [6000, [219, 231, 255]], [6500, [207, 224, 255]]];
export function kRgb(k: number): RGB {
  for (let i = 1; i < K_STOPS.length; i++) {
    if (k <= K_STOPS[i][0]) {
      const [k0, c0] = K_STOPS[i - 1], [k1, c1] = K_STOPS[i], t = Math.max(0, (k - k0) / (k1 - k0));
      return c0.map((v, j) => Math.round(v + (c1[j] - v) * t)) as RGB;
    }
  }
  return [207, 224, 255];
}
export const css = (c: number[]) => `rgb(${c.map(Math.round).join(",")})`;
export const kColour = (k: number) => css(kRgb(k));

/** The part of a scene a dot shows, as the panel has it (a scene or scene part) or as a card gets it from the room's
 *  select entity (`kelvin` for whites, `color` hex otherwise). */
export interface DotPart { type?: string; palette?: number[][]; color_mode?: string; rgb_color?: number[]; color_temp_kelvin?: number; kelvin?: number; color?: string }
/** The one dot colour for a scene part, used by the panel's chips and tints and the cards' orbs, pop-up and tints:
 *  whites by colour temperature, colour scenes by their (first) colour. */
export function dotRgb(p?: DotPart | null): RGB {
  if (!p) return [255, 180, 105];
  if (p.kelvin) return kRgb(p.kelvin);
  if (p.color && /^#[0-9a-f]{6}$/i.test(p.color)) return [1, 3, 5].map((i) => parseInt(p.color!.slice(i, i + 2), 16)) as RGB;
  if (p.type === "dynamic" && p.palette?.length) return p.palette[0] as RGB;
  if (p.color_mode === "rgb" && p.rgb_color) return p.rgb_color as RGB;
  if (p.color_temp_kelvin) return kRgb(p.color_temp_kelvin); // as select.py: any part with a colour temperature
  return [255, 180, 105];
}

// ---- contrast (WCAG 2)
const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a: number[], b: number[]) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** `top` at opacity `a` over `under` (sRGB, as the browser composites). */
export const over = (top: number[], a: number, under: number[]) => under.map((v, i) => top[i] * a + v * (1 - a));

// ---- the "on" look
function hsl(c: number[]): [number, number, number] {
  const [r, g, b] = c.map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l];
}
function rgbOf(h: number, s: number, l: number): RGB {
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))) as RGB;
}
/** Tints for a room that is on, from its scene's dot colour, as a lighter (or in dark, darker) version of the light:
 *  `bg` for the row or card, `fill` for its brightness fill; 5000K gives a light / dark cool blue-grey, 2200K amber.
 *  A grey colour (an uncaptured Hue scene) stays grey. */
export function onTints(c: number[]): { lb: RGB; lf: RGB; db: RGB; df: RGB } {
  // saturation follows how coloured the light is (chroma). Cool whites (bluish and nearly white: 5000K and up) are
  // almost white light, so their tint stays a near-neutral cool white (HSL calls them fully saturated); real blues
  // keep their colour.
  const [h, s0] = hsl(c), chroma = (Math.max(...c) - Math.min(...c)) / 255;
  let f = 0.4 + 0.6 * Math.min(1, chroma / 0.5);
  if (c[2] > c[0]) f = 0.22 + (f - 0.22) * Math.max(0, Math.min(1, (chroma - 0.3) / 0.3));
  const w = s0 * f;
  return { lb: rgbOf(h, 0.6 * w, 0.9), lf: rgbOf(h, 0.7 * w, 0.81), db: rgbOf(h, 0.36 * w, 0.19), df: rgbOf(h, 0.44 * w, 0.27) };
}
/** CSS custom properties for an element showing a room that is on: --dot, and --tl/--tlf (light), --td/--tdf (dark). */
export function tintVars(c: number[]): string {
  const t = onTints(c);
  return `--dot:${css(c)};--tl:${css(t.lb)};--tlf:${css(t.lf)};--td:${css(t.db)};--tdf:${css(t.df)}`;
}

// ---- default room icons
const ICONS: [RegExp, string][] = [
  [/washroom|toilet|\bwc\b|\bloo\b|restroom|lavatory|cloakroom/, "mdi:toilet"], [/bath|ensuite|en-suite|shower|powder/, "mdi:shower"],
  [/nursery|baby|kid|child|playroom/, "mdi:teddy-bear"], [/bed|sleep|guest/, "mdi:bed-outline"],
  [/laundry|washing|utility/, "mdi:washing-machine"], [/kitchen|pantry/, "mdi:stove"], [/dining|dinner/, "mdi:silverware-fork-knife"],
  [/workshop|shed/, "mdi:hammer-wrench"], [/stud|office|desk|work|\bden\b/, "mdi:desk"], [/garage|carport/, "mdi:garage"],
  [/garden|yard|lawn|outdoor|outside/, "mdi:flower-outline"], [/patio|terrace|balcony|deck|porch|veranda/, "mdi:balcony"],
  [/\btv\b|media|cinema|theat|movie|entertain/, "mdi:television"], [/entr|foyer|door|vestibule|lobby/, "mdi:door"],
  [/stair|landing/, "mdi:stairs"], [/hall|corridor|passage/, "mdi:shoe-print"],
  [/gym|fitness/, "mdi:dumbbell"], [/librar|reading/, "mdi:bookshelf"], [/closet|wardrobe|dressing/, "mdi:hanger"],
  [/basement|cellar/, "mdi:stairs-down"], [/attic|loft/, "mdi:home-roof"], [/pool/, "mdi:pool"],
];
/** The room's icon: its own (or its area's), else one picked from its name (bed, bath, door, hallway, kitchen, desk,
 *  washing machine, garage, garden, ...), else the sofa. */
export function roomIcon(icon: string | null | undefined, name?: string): string {
  if (icon && icon !== "mdi:sofa-outline") return icon; // the backend's old fallback counts as none
  const n = (name || "").toLowerCase();
  return ICONS.find(([re]) => re.test(n))?.[1] || "mdi:sofa-outline";
}
