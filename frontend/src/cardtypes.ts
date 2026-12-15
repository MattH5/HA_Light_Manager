/**
 * Light Manager card styles and the Lovelace config for one room's card. Shared by the panel's dashboard maker and
 * the "Light Manager rooms" automatic section (cards bundle), so both write the same cards.
 */

export type CardType = "bri" | "room" | "tog" | "itog" | "hue" | "huec" | "scenes" | "none";

export const CARD_TYPES: { id: CardType; label: string; short: string; cols: number; size: string; why: string }[] = [
  { id: "bri", label: "Room button with brightness", short: "Brightness button", cols: 12, size: "Full width", why: "Dim by dragging the button; the icon switches, + opens scenes. Best for rooms you adjust often." },
  { id: "room", label: "Room button", short: "Room button", cols: 6, size: "Half width", why: "Tap to switch on or off; + opens scenes. Two per row." },
  { id: "tog", label: "Small toggle", short: "Small toggle", cols: 3, size: "Quarter width", why: "A bulb that lights up; tap to switch, hold for scenes. Four per row, for hallways and cupboards." },
  { id: "itog", label: "Small toggle · room icon", short: "Icon toggle", cols: 3, size: "Quarter width", why: "The small toggle with the room's own icon instead of the bulb and name; tap to switch, hold for scenes." },
  { id: "hue", label: "Full controls", short: "Full controls", cols: 12, size: "Full width", why: "Favourite scenes and a brightness bar on the card. Best for main rooms." },
  { id: "scenes", label: "Scene buttons", short: "Scene buttons", cols: 12, size: "Full width", why: "A brightness button with the room's favourite scenes as buttons below; swipe for more." },
  { id: "huec", label: "Compact controls", short: "Compact controls", cols: 12, size: "Full width", why: "Favourite scenes in one slim row, without the brightness bar." },
  { id: "none", label: "Leave out", short: "Leave out", cols: 0, size: "", why: "This room isn't added to the dashboard." },
];

/** Lovelace card config for one room. */
export function roomCard(entity: string, type: CardType): Record<string, any> | undefined {
  const cols = CARD_TYPES.find((t) => t.id === type)?.cols || 12;
  const base = { entity, grid_options: { columns: cols } };
  switch (type) {
    case "bri": return { type: "custom:light-manager-slider-card", ...base };
    case "room": return { type: "custom:light-manager-room-card", ...base };
    case "tog": return { type: "custom:light-manager-toggle-card", ...base };
    case "itog": return { type: "custom:light-manager-icon-toggle-card", ...base };
    case "hue": return { type: "custom:light-manager-hue-card", brightness: true, ...base };
    case "huec": return { type: "custom:light-manager-hue-card", brightness: false, ...base };
    case "scenes": return { type: "custom:light-manager-scenes-card", ...base };
    default: return undefined;
  }
}


/**
 * Even rows (dashboard maker and automatic section): HA fills the 12-column grid in order, so a room-icon toggle (about square, ~120 px on a desktop) next to
 * a one-row card (56 px) made an uneven row. Such toggles get `rows: 1` and fill the 56 px row; the icon scales to the
 * tile. Rows of small toggles only keep their square tiles. (The bulb toggle needs its height for the name; it stays.)
 */
export function evenRows(cards: Record<string, any>[]) {
  let row: Record<string, any>[] = [], used = 0;
  const flush = () => {
    if (row.some((c) => c.type !== "custom:light-manager-icon-toggle-card" && c.type !== "custom:light-manager-toggle-card"))
      for (const c of row) if (c.type === "custom:light-manager-icon-toggle-card") c.grid_options = { ...c.grid_options, rows: 1 };
    row = []; used = 0;
  };
  for (const c of cards) {
    const cols = c.grid_options?.columns || 12;
    if (used + cols > 12) flush();
    row.push(c); used += cols;
  }
  flush();
  return cards;
}

/** The "Light Manager rooms" automatic section's strategy type (cards/strategy.ts). */
export const STRATEGY_TYPE = "custom:light-manager";

/** HA renders section strategies from 2025.12 (and lists custom ones in its add-section dialog from 2026.11). */
export function hasSectionStrategies(version?: string): boolean {
  const m = /^(\d+)\.(\d+)/.exec(version || "");
  return !!m && (+m[1] > 2025 || (+m[1] === 2025 && +m[2] >= 12));
}
