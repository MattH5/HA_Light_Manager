/**
 * "Light Manager rooms": an automatic section (custom section strategy) for Home Assistant dashboards.
 *
 * Registered as `ll-strategy-section-light-manager`, so a section `{strategy: {type: "custom:light-manager", ...}}`
 * renders as a grid of Light Manager room cards, worked out again each time the dashboard loads: new, renamed or
 * removed rooms show up without editing the dashboard. HA lists it under the community sections of its add-section
 * dialog (HA 2026.11+), shows the visual editor below in the section's settings (2026.10+), and renders section
 * strategies written in YAML or by the dashboard maker from 2025.12. On older HA the registration is simply unused.
 *
 * Config:
 *   title        optional heading above the cards
 *   card         card style for rooms without their own (default "room"); see cardtypes.ts
 *   rooms        [{room: <room id>, card?: <style or "none">}] in order; rooms not listed follow, by name
 *   only_listed  true = only the listed rooms (default false: every Light Manager room, new ones included)
 */

import { CARD_TYPES, roomCard, evenRows, STRATEGY_TYPE, type CardType } from "../cardtypes";

type Hass = any;
export interface SectionConfig {
  type: string;
  title?: string;
  card?: CardType;
  rooms?: { room: string; card?: CardType }[];
  only_listed?: boolean;
}
export { STRATEGY_TYPE };

/** Light Manager rooms on this HA: their select entity (the cards' source), id and name, by name. */
export function lmRooms(hass: Hass): { id: string; entity: string; name: string }[] {
  return Object.entries(hass?.states || {})
    .filter(([e, s]: [string, any]) => e.startsWith("select.") && s?.attributes?.room_id && Array.isArray(s.attributes.scenes)
      && (!hass.entities?.[e] || hass.entities[e].platform === "light_manager"))
    .map(([e, s]: [string, any]) => ({ id: s.attributes.room_id as string, entity: e, name: (s.attributes.room_name as string) || e }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The rooms in section order with their card style ("none" = left out); unknown or disabled rooms are skipped. */
export function sectionRooms(config: SectionConfig, hass: Hass): { id: string; entity: string; name: string; card: CardType }[] {
  const all = lmRooms(hass);
  const byId = new Map(all.map((r) => [r.id, r]));
  const fallback = config.card && CARD_TYPES.some((t) => t.id === config.card) ? config.card : "room";
  const listed = (config.rooms || []).filter((x) => x && byId.has(x.room));
  const seen = new Set(listed.map((x) => x.room));
  const rest = config.only_listed ? [] : all.filter((r) => !seen.has(r.id)).map((r) => ({ room: r.id, card: undefined }));
  return [...listed, ...rest].map((x) => ({ ...byId.get(x.room)!, card: (x.card && CARD_TYPES.some((t) => t.id === x.card) ? x.card : fallback) as CardType }));
}

/** The generated section: an optional heading, then one card per room. */
export function generateSection(config: SectionConfig, hass: Hass): { type: "grid"; cards: Record<string, any>[] } {
  const cards = evenRows(sectionRooms(config || { type: STRATEGY_TYPE }, hass).map((r) => roomCard(r.entity, r.card)).filter(Boolean) as Record<string, any>[]);
  const title = (config?.title || "").trim();
  if (!cards.length) cards.push({ type: "markdown", content: "No Light Manager rooms yet. Set up a room in the Light Manager panel." });
  return { type: "grid", cards: title ? [{ type: "heading", heading: title }, ...cards] : cards };
}

class LightManagerSectionStrategy extends HTMLElement {
  static async generate(config: SectionConfig, hass: Hass) { return generateSection(config, hass); }
  /** The add-section dialog's preview: all rooms as room buttons. */
  static getStubConfig(_hass: Hass): SectionConfig { return { type: STRATEGY_TYPE, title: "Lights", card: "room" }; }
  static async getConfigElement() { await import("./editors"); return document.createElement("light-manager-section-editor"); }
  /** New, renamed or removed rooms change the entity registry. */
  static registryDependencies = ["entities"];
}

/** Register the strategy once (its editor loads from ./editors on demand), and list it in HA's add-section dialog. */
export function registerSectionStrategy() {
  if (!customElements.get("ll-strategy-section-light-manager")) customElements.define("ll-strategy-section-light-manager", LightManagerSectionStrategy);
  const w = window as any;
  w.customStrategies = w.customStrategies || [];
  if (!w.customStrategies.some((s: any) => s.type === "light-manager" && s.strategyType === "section")) {
    w.customStrategies.push({ type: "light-manager", strategyType: "section", name: "Light Manager rooms",
      description: "A card for each Light Manager room. Updates by itself when you add or change rooms." });
  }
}
