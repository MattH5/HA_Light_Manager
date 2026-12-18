/**
 * Scenes: the Library's scene cards, the scene editor (main/accent parts, static or dynamic
 * colours, picture/photo, live preview) and the "Apply to rooms" dialog.
 */

import { html, nothing } from "lit";
import type { Room, Scene, SceneFlag, SceneLoad } from "../types";
import { FLAG_TAG, flagLine, perSec, tipText } from "../health";
import { kColour, rgbToHex, humanize, sceneTint, errText, tileLayers, hasColour, whiteOnly } from "../util";
import type { TileLayer } from "../util";
import { bindDrag, bindRange } from "../drag";
import { reactive } from "../store";
import { View } from "./view";
import { MIN_INTERVAL, PHOTOSENSITIVE_STEP } from "../scene-picture";
import { repeat } from "lit/directives/repeat.js";
import { startSort, keyMove } from "../sortable";

/** A tile's drift through its palette, in seconds. About 5 s per full cycle so slow scenes visibly move, but
 *  never under 1 s per colour (no flashing); scenes already faster keep their pace, still at least 1 s a colour. */
export function tileCycle(l: TileLayer): number {
  const n = Math.max(1, l.n || 1);
  return +Math.min(n * Math.max(1, l.interval ?? 20), Math.max(5, n)).toFixed(2);
}


export const PALETTES: { name: string; colors: [number, number, number][] }[] = [
  { name: "Sunset", colors: [[255, 94, 58], [255, 154, 68], [255, 60, 120], [190, 70, 200]] },
  { name: "Ocean", colors: [[0, 120, 255], [0, 200, 210], [40, 80, 220], [0, 170, 140]] },
  { name: "Aurora", colors: [[40, 255, 140], [0, 200, 255], [150, 70, 255], [255, 80, 200]] },
  { name: "Party", colors: [[255, 0, 80], [255, 200, 0], [0, 220, 255], [140, 0, 255], [0, 255, 100]] },
  { name: "Forest", colors: [[40, 160, 60], [120, 200, 40], [20, 110, 80], [200, 180, 60]] },
  { name: "Fire", colors: [[255, 60, 0], [255, 120, 0], [255, 30, 30], [255, 170, 40]] },
];

/** One-line explanation under the selected dynamic effect. */
export const EFFECT_HELP: Record<string, string> = {
  rotate: "Each light shows a different colour; they shift one light along each time.",
  random: "Each light picks its own colour each time.",
  together: "All lights show the same colour and change together.",
};
/** Patterns, speed chips (change every / fade, s) and breathe paces (s per breath). */
export const PATTERNS = [["rotate", "Move along the lights"], ["random", "Random"], ["together", "All together"]] as const;
export const SPEEDS = [{ name: "Slow drift", i: 120, f: 100 }, { name: "Gentle", i: 60, f: 50 }, { name: "Lively", i: 15, f: 8 }, { name: "Fast", i: 4, f: 2 }];
export const PACES = [{ name: "Slow", s: 20 }, { name: "Calm", s: 10 }, { name: "Quick", s: 4 }];
/** Flicker speeds: about how often each light changes (the engine varies it 0.5-1.5x per light). */
export const FLICKERS = [{ id: "slow", name: "Slow", s: 3 }, { id: "medium", name: "Medium", s: 1.5 }, { id: "fast", name: "Fast", s: 0.8 }] as const;
export const EFFECT_NAME: Record<string, string> = { rotate: "Move along", random: "Random", together: "All together" };
type PartKey = "main" | "main_colour" | "accent";
const has = (o?: Partial<Scene> | null) => !!o && Object.keys(o).length > 0;
const fmtS = (v: number) => (v >= 60 && v % 60 === 0 ? `${v / 60} min` : `${v} s`);
/** A part's shortest step in seconds, as the engine runs it: a colour step, half a breath, or Flicker's fastest gap
 *  (half its base). Infinity when the part doesn't change. */
export function fastestStep(p: Partial<Scene>): number {
  const floor = (s: number) => Math.max(MIN_INTERVAL, s);
  if (p.flicker?.on) return floor((FLICKERS.find((x) => x.id === p.flicker!.speed)?.s ?? 1.5) * 0.5);
  let s = Infinity;
  if (p.type === "dynamic" && p.palette?.length) s = floor(Number(p.interval ?? 20));
  if (p.breathe?.on) s = Math.min(s, floor(Math.max(2, Math.min(120, p.breathe.period_s ?? 10)) / 2));
  return s;
}

/** The speed chip a part's timing matches, if any. */
function speedOf(p: Partial<Scene>) {
  const iv = p.interval ?? 20, fade = p.step_transition ?? Math.round(iv * 0.8 * 10) / 10;
  return SPEEDS.find((x) => x.i === iv && x.f === fade);
}

/** Quick icon choices in the scene editor. */
export const SCENE_ICONS = ["mdi:lightbulb", "mdi:weather-sunny", "mdi:sofa", "mdi:candle", "mdi:weather-night", "mdi:target", "mdi:book-open-variant", "mdi:silverware-fork-knife"];

/** Scene sections in the Scenes tab, in order (default scenes carry a `group`). */
export const SCENE_GROUPS = ["Everyday", "Unwind", "Entertainment", "Nature", "Seasonal", "Your scenes"];

export class ScenesView extends View {
  /** Scene editor: parts showing the Custom speed / breathe pace fields although their values match a chip. */
  declare _customSpeed: Set<string>;
  declare _customPace: Set<string>;
  /** Scene editor: the full icon list is open. */
  declare _moreIcons?: boolean;
  /** Scene editor: the room picked to try the scene in. */
  declare _tryRoom?: string;
  /** The "Apply to rooms" dialog while it is open. */
  declare _applyFor?: { scene: Scene; rooms: string[] };
  /** Scene id whose "favourite in…" sheet is open. */
  declare _favSheet?: string;
  /** Scenes page filter: "all", "fav" or a room id. */
  declare _sceneFilter?: string;
  /** Scene editor: the backend's load estimate (light_manager/scene_load) for the Preview room and the edited scene. */
  declare _load?: { key: string; res: SceneLoad | null };
  private _loadWant?: string;
  private _loadTimer?: number;

  /** Drag bars on the editor page, rebuilt every render (key -> value as 0-100, label text, commit). */
  /** The last white-only Dim level per scene, kept while the choice is Same or Off. */
  _woLevel = new Map<string, number>();
  _bars = new Map<string, { label: string; value: () => number; text: (l: number) => string; commit: (l: number) => void; real?: (l: number) => number }>();
  /** Two-handle range bars (Flicker), the same way: key -> low, high, label text, commit. */
  /** Rooms the fast-change note is about: the picked Preview in room, else the rooms that use the scene. */
  _fastCtx: { picked?: string; rooms: string[] } = { rooms: [] };
  _ranges = new Map<string, { label: string; lo: number; hi: number; min: number; text: (lo: number, hi: number) => string; commit: (lo: number, hi: number) => void }>();

  constructor(...a: ConstructorParameters<typeof View>) {
    super(...a);
    this._customSpeed = new Set();
    this._customPace = new Set();
  }

  editorOpened() {
    this._tryRoom = undefined;
    this._moreIcons = false;
    this._load = undefined; this._loadWant = undefined;
    this._customSpeed = new Set(); this._customPace = new Set();
  }

  /** Scene tiles only drift while on screen (battery): watched by one observer, dropped once removed. */
  private _tileObs?: IntersectionObserver;
  private _tilesSeen = new Set<Element>();

  _watchTiles() {
    if (typeof IntersectionObserver === "undefined") return;
    this._tileObs ??= new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("onscreen", e.isIntersecting)));
    for (const el of this._tilesSeen) if (!el.isConnected) { this._tileObs.unobserve(el); this._tilesSeen.delete(el); }
    this.s.host.renderRoot.querySelectorAll(".tile").forEach((el) => {
      if (!this._tilesSeen.has(el)) { this._tileObs!.observe(el); this._tilesSeen.add(el); }
    });
  }

  updated() {
    this._watchTiles();
  }

  disconnected() {
    this._tileObs?.disconnect();
    this._tileObs = undefined;
    this._tilesSeen.clear();
  }

  /** Scenes tab: intro, filter chips (All, Favourites, each room), grouped 2-column tiles. */
  _renderScenes() {
    const f = this._sceneFilter || "all";
    const pass = (sc: Scene) => f === "all" ? true : f === "fav" ? !!this._favWhere(sc) : this._roomFavIds(f).includes(sc.id);
    const groups = SCENE_GROUPS.map((g) => [g, this.s.scenes.filter((sc) => (sc.group || "Your scenes") === g && pass(sc))] as const).filter(([, l]) => l.length);
    return html`
      <div class="muted small" style="padding:0 4px">Stars make a scene a favourite in all rooms, or in the rooms you pick. To choose favourites for one room, open that room's scenes on the <b>Rooms</b> page.</div>
      <div class="chips">${[["all", "All"], ["fav", "Favourite scenes"], ...this.s.enabledRooms.map((r) => [r.id, this.s._roomName(r.id)])].map(([id, label]) =>
        html`<button class="achip plain ${f === id ? "sel" : "on-off"}" aria-pressed=${f === id ? "true" : "false"} @click=${() => (this._sceneFilter = id)}>${label}</button>`)}</div>
      <div class="sect"><span class="grow">${this.s.scenes.length} scenes</span>
        <button class="add" @click=${() => this.s._open("scenes", { name: "", icon: "mdi:lightbulb", brightness: 70, color_mode: "color_temp", color_temp_kelvin: 3000, transition: 1 }, true)}>
          <ha-icon icon="mdi:plus"></ha-icon>New scene</button></div>
      ${groups.map(([g, list]) => html`<div class="sect">${g === "Everyday" ? "Everyday whites" : g}</div>
          <div class="grid2">${list.map((sc) => this._sceneTile(sc))}</div>`)}
      ${!groups.length ? html`<div class="muted small" style="padding:8px 4px">${f === "fav" ? "No favourites yet." : `No favourites in ${this.s._roomName(f)} yet.`}</div>` : nothing}
      ${this._favSheet ? this._renderFavSheet() : nothing}`;
  }

  // ---- Favourites
  /** Rooms that can play a scene (colour scenes need colour lights). */
  _playable(sc: Scene): string[] {
    return this.s.enabledRooms.filter((r) => !this.s._isColor(sc) || this.s._rs(r.id)?.color_capable).map((r) => r.id);
  }

  /** A room's real favourites (not suggestions), in order. */
  _roomFavIds(roomId: string): string[] {
    const st = this.s._rs(roomId);
    return st?.favourites_suggested ? [] : st?.favourites || [];
  }

  /** Where a scene is a favourite, for its star pill: "All rooms", "All but Study", "Lounge", "3 rooms" or "". */
  _favWhere(sc: Scene): string {
    const rooms = this._playable(sc).filter((rid) => this._roomFavIds(rid).includes(sc.id));
    if (sc.favourite) {
      const hidden = this._playable(sc).filter((rid) => !rooms.includes(rid));
      return !hidden.length ? "All rooms" : hidden.length === 1 ? `All but ${this.s._roomName(hidden[0])}` : rooms.length ? `${rooms.length} rooms` : "";
    }
    return rooms.length === 1 ? this.s._roomName(rooms[0]) : rooms.length ? `${rooms.length} rooms` : "";
  }

  /** The label under a starred tile in a room's scene list: "All rooms", "This room", "3 rooms" or "Hidden here". */
  _roomFavLabel(sc: Scene, roomId: string): string {
    if (sc.ext) return `${sc.ext.source === "hue" ? "Hue" : "HA"} · ${sc.ext.available === false ? "Unavailable" : "This room"}`;
    const room = this.s.room(roomId);
    if (sc.favourite) return room?.favorites_hide?.includes(sc.id) ? "Hidden here" : "All rooms";
    const n = this.s.rooms.filter((r) => r.favorites_add?.includes(sc.id)).length;
    return n > 1 ? `${n} rooms` : "This room";
  }

  /** Star or unstar a scene in one room (saved straight away, with Undo). */
  async _favRoom(sc: Scene, roomId: string, on: boolean) {
    const set = (v: boolean, fail: string) => this.s._ws({ type: "light_manager/favourite", scene_id: sc.id, room_id: roomId, on: v }, fail);
    if (!(await set(on, "Favourite not saved"))) return;
    const room = this.s._roomName(roomId);
    if (sc.ext) this.v.rooms._extList = undefined; // the Hue/HA section re-reads what's starred
    const undo = async () => (await set(!on, "Couldn't undo")) !== undefined;
    if (on) this.s._showToast(sc.ext ? `${sc.name} added to ${room}` : `${sc.name} is a favourite in ${room}`, undo);
    else this.s._showToast(sc.favourite ? `${sc.name} hidden in ${room}. Still a favourite in other rooms.` : `${sc.name} removed from ${room}`, undo);
  }

  _favScene(sc: Scene, all: boolean, rooms?: string[]) {
    return this.s._ws({ type: "light_manager/favourite", scene_id: sc.id, all, ...(rooms ? { rooms } : {}) }, "Favourite not saved");
  }

  /** "<scene>: favourite in…": All rooms switch, then a tick per room. Changes save straight away. */
  _renderFavSheet() {
    const sc = this.s.scene(this._favSheet);
    if (!sc) return nothing;
    const close = () => (this._favSheet = undefined);
    const playable = this._playable(sc);
    const all = !!sc.favourite;
    const ticked = (rid: string) => this._roomFavIds(rid).includes(sc.id);
    const toggle = (rid: string) => {
      const set = new Set(playable.filter(ticked));
      if (set.has(rid)) set.delete(rid); else set.add(rid);
      const picked = [...set];
      if (all) this._favScene(sc, true, picked);
      else if (picked.length === playable.length && playable.length) this._favScene(sc, true); // every room ticked: all rooms
      else this._favScene(sc, false, picked);
    };
    return html`<lm-dialog heading="${sc.name}: favourite in…" @closed=${close}>
      <div class="glist">
        <div class="rowi"><div class="txt"><div class="name">All rooms</div><div class="sub">${all ? "Untick a room below to leave it out there" : "Or tick just the rooms you want"}</div></div>
          <button class="sw" aria-pressed=${all ? "true" : "false"} aria-label="All rooms" @click=${() => this._favScene(sc, !all)}><span></span></button></div>
        ${this.s.enabledRooms.map((r) => { const ok = playable.includes(r.id); return html`<label class="rowi ${ok ? "" : "off"}">
          <input type="checkbox" .checked=${ok && ticked(r.id)} ?disabled=${!ok} @change=${() => toggle(r.id)} />
          <div class="txt"><div class="name">${this.s._roomName(r.id)}</div>${ok ? nothing : html`<div class="sub">White lights only</div>`}</div></label>`; })}
      </div>
      <div slot="footer" class="row grow"><span class="grow"></span><button class="btn primary" @click=${close}>Done</button></div>
    </lm-dialog>`;
  }

  /** "6000K · 100%", "Dynamic · Rotate every 30s" or "#FF8800 · 60%". */
  _tileMeta(s: Scene): string {
    if (s.ext) return s.ext.available === false ? "Unavailable" : !s.ext.look?.colours?.length ? "Colours show after it's used once"
      : [s.ext.smart ? "Smart" : s.ext.dynamic ? "Dynamic" : "Scene", s.ext.zone ? "Zone" : ""].filter(Boolean).join(" · "); // the badge says Hue or HA
    const d = s.kind === "colour" && s.accent ? ({ ...s, ...s.accent } as Scene) : s;
    if (d.type === "dynamic") return `${EFFECT_NAME[d.effect || "rotate"] || humanize(d.effect || "rotate")} every ${d.interval ?? 20}s`;
    if (d.color_mode === "color_temp") return `${d.color_temp_kelvin}K · ${d.brightness}%`;
    if (d.color_mode === "rgb") return `${rgbToHex(d.rgb_color).toUpperCase()} · ${d.brightness}%`;
    return `${d.brightness}%`;
  }

  /** Rooms that use a scene: in their plan or as a favourite. */
  _sceneUsedIn(s: Scene): string[] {
    return this.s.enabledRooms.filter((r) => this.s._schedFor(r.id)?.periods.some((p) => p.scene_id === s.id) || this.s._rs(r.id)?.favourites?.includes(s.id))
      .map((r) => r.id);
  }

  /** Scene brightness for the tile's level bar (dynamic and colour scenes: their own brightness). */
  _tileBri(sc: Scene): number {
    const p = sc.kind === "colour" && sc.accent ? ({ ...sc, ...sc.accent } as Scene) : sc;
    return Math.max(2, Math.min(100, p.brightness ?? 70));
  }

  /** Shared scene tile (Scenes page and a room's scene list): tint, icon badge, name, meta, frosted level bar. */
  _tileShell(sc: Scene, star: unknown, extra: unknown, onTap: () => void, cls = "", colourMains = true) {
    // two-tone: main lights on top, accent lights below, fading together; Hue/HA scenes show their captured colours
    const L = sc.ext && !sc.ext.look?.colours?.length ? undefined : tileLayers(sc, colourMains);
    const layer = (l: TileLayer, where: string) => html`<span class="tlayer ${where} ${l.dyn ? "dyn" : ""}" style="background:${l.bg};--dur:${tileCycle(l)}s"></span>`;
    // u3: text colour and a soft scrim worked out from every colour that can be under the text
    const tx = L ? `--scrL:${L.text.scrL};--scrD:${L.text.scrD}` : "";
    const bars = L ? `Main ${L.top.brightness}% · Accent ${L.bottom.brightness}%` : `Brightness ${this._tileBri(sc)}%`;
    return html`<div class="tile ${L && !L.text.dark ? "txw" : "txd"} ${cls}" role="button" tabindex="0" style="--sc:${sceneTint(sc)};${tx}"
        @click=${onTap} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && e.target === e.currentTarget && onTap()}>
      ${L ? html`${layer(L.bottom, "bot")}${layer(L.top, "topl")}` : nothing}
      <div class="top"><span class="badge lit"><ha-icon icon=${sc.icon || "mdi:lightbulb"}></ha-icon></span>${star}</div>
      <div class="name">${sc.name}</div>
      <div class="meta">${this._tileMeta(sc)}</div>
      ${this._flagTag(sc)}
      ${extra}
      ${L ? html`<span class="bbars" role="img" aria-label=${bars} title=${bars}><i style="--b:${L.top.brightness}%"></i><i style="--b:${L.bottom.brightness}%"></i></span>`
        : sc.ext && !sc.ext.brightness ? nothing : html`<span class="bbar" role="img" aria-label=${bars} title=${bars} style="--b:${this._tileBri(sc)}%"></span>`}
    </div>`;
  }

  /** The network-busy flag of a scene (e1), if it has one. */
  _flagOf(id?: string): SceneFlag | undefined {
    return id ? this.s._config?.status.scene_flags?.find((f) => f.scene_id === id) : undefined;
  }

  /** Small tag on a flagged scene's tile; the full line is its title and label. */
  _flagTag(sc: Scene) {
    const f = sc.ext ? undefined : this._flagOf(sc.id);
    if (!f) return nothing;
    const line = flagLine(f);
    return html`<span class="flagtag" data-flag role="img" aria-label=${line} title=${line}><ha-icon icon="mdi:speedometer-slow"></ha-icon>${FLAG_TAG}</span>`;
  }

  /** Scenes page tile: tap edits; the star pill says where it's a favourite and opens the sheet. */
  _sceneTile(sc: Scene) {
    const where = this._favWhere(sc);
    const star = html`<button class="starpill ${where ? "on" : ""}" aria-label=${where ? `Favourite: ${where}` : "Make a favourite"}
        @click=${(e: Event) => { e.stopPropagation(); this._favSheet = sc.id; }}>
      <ha-icon icon=${where ? "mdi:star" : "mdi:star-outline"}></ha-icon>${where ? html`<span>${where}</span>` : nothing}</button>`;
    return this._tileShell(sc, star, nothing, () => this.s._open("scenes", sc));
  }

  /** Bind the drag bars on screen (sideways drag, same as the cards); each is registered by _bar/_warmth. */
  _bindSceneSliders() {
    this.s.host.renderRoot.querySelectorAll<HTMLElement>("[data-bar]").forEach((el) => {
      const reg = this._bars.get(el.dataset.bar!);
      if (!reg) return;
      const label = el.querySelector("[data-pct]");
      bindDrag(el, {
        label: reg.label,
        value: reg.value,
        real: reg.real,
        preview: (v) => { if (label) label.textContent = reg.text(v); },
        reset: () => { if (label) label.textContent = reg.text(reg.value()); },
        commit: reg.commit,
      });
    });
    this.s.host.renderRoot.querySelectorAll<HTMLElement>("[data-range]").forEach((el) => {
      const reg = this._ranges.get(el.dataset.range!);
      if (!reg) return;
      const label = el.querySelector("[data-pct]");
      bindRange(el, { label: reg.label, lo: () => reg.lo, hi: () => reg.hi, min: reg.min, commit: reg.commit,
        preview: (lo, hi) => { if (label) label.textContent = reg.text(lo, hi); } });
    });
  }

  _sceneRooms(s: Scene): Room[] {
    return this.s.enabledRooms.filter((r) => !this.s._isColor(s) || this.s._rs(r.id)?.color_capable);
  }

  /** Apply-to-rooms dialog; takes a snapshot first so the change can be undone from the toast. */
  _renderApply() {
    const { scene, rooms } = this._applyFor!;
    const all = this._sceneRooms(scene);
    const toggle = (id: string) => (this._applyFor = { scene, rooms: rooms.includes(id) ? rooms.filter((x) => x !== id) : [...rooms, id] });
    return html`<lm-dialog heading="Apply ${scene.name}" @closed=${() => (this._applyFor = undefined)}>
      <div class="muted small">Pick the rooms. Rooms that are off will be turned on. You can undo this afterwards.</div>
      <div class="lightlist">${all.map((r) => html`<label class="row lightrow">
        <input type="checkbox" .checked=${rooms.includes(r.id)} @change=${() => toggle(r.id)} />
        <span class="grow">${this.s._roomName(r.id)}</span><small class="muted">${this.s._rs(r.id)?.on ? "on" : "off"}</small></label>`)}</div>
      <button class="btn small" @click=${() => (this._applyFor = { scene, rooms: rooms.length === all.length ? [] : all.map((r) => r.id) })}>
        ${rooms.length === all.length ? "Select none" : "Select all"}</button>
      <div slot="footer" class="row grow">
        <span class="grow"></span>
        <button class="btn" @click=${() => (this._applyFor = undefined)}>Cancel</button>
        <button class="btn primary" ?disabled=${!rooms.length} @click=${async () => {
          this._applyFor = undefined;
          const snapshot = await this.s._ws({ type: "light_manager/snapshot", rooms }, `${scene.name} not applied`);
          if (!snapshot) return;
          if (!(await this.s._run(rooms, { type: "scene", scene_id: scene.id }))) return;
          this.s._showToast(`${scene.name} applied to ${rooms.length} room${rooms.length > 1 ? "s" : ""}`, async () => {
            const result = await this.s._ws({ type: "light_manager/undo", revision: snapshot.revision }, "Couldn't undo");
            if (result && !result.undone) this.s._showToast("This change can no longer be undone");
            return !!result?.undone;
          });
        }}>Apply to ${rooms.length || ""} room${rooms.length === 1 ? "" : "s"}</button>
      </div>
    </lm-dialog>`;
  }

  /** The "Preview in" room: the one picked in this editor, else the last room previewed in, else a room that is off
   *  (so nobody using a room has its lights changed), else the first that can show the scene. */
  _defaultTryRoom(s: Scene): string | undefined {
    const ids = this._sceneRooms(s).map((r) => r.id);
    for (const id of [this._tryRoom, this.s.lastPreview()]) if (id && ids.includes(id)) return id;
    return ids.find((id) => !this.v.rooms._roomOn(id)) || ids[0];
  }

  /** Scene editor page: picture, name, Preview in, then Main lights / Colour main lights / Accent lights
   *  (matching the picture), icon, favourite, Used in (links) and More options. */
  _sceneEditor(s: Scene) {
    this._bars.clear();
    this._ranges.clear();
    const rooms = this._sceneRooms(s);
    const usedRooms = s.id ? this._sceneUsedIn(s) : [];
    const plans = this.s.schedules.filter((p) => p.periods.some((x) => x.scene_id === s.id));
    const tryRoom = this._defaultTryRoom(s);
    const picked = this.s._previewRoom || (this._tryRoom && rooms.some((r) => r.id === this._tryRoom) ? this._tryRoom : undefined);
    this._fastCtx = { picked, rooms: picked ? [picked] : usedRooms };
    const icon = s.icon || "mdi:lightbulb";
    const transition = s.transition ?? 1;
    const briOnly = s.type !== "dynamic" && s.color_mode === "brightness";
    const sub = (o?: Partial<Scene> | null) => ({ brightness: s.brightness, color_temp_kelvin: s.color_temp_kelvin, ...(o || {}) }) as Scene;
    const patchPart = (k: "accent" | "main_colour") => (p: Record<string, any>) => this.s._patch({ [k]: { ...(this.s._edit!.item[k] || {}), ...p } });
    const row = (key: string, label: string, value: string, body: () => unknown) => html`
      <button class="rowi ${this.s._scenePart === key ? "open" : ""}" aria-expanded=${this.s._scenePart === key ? "true" : "false"}
        @click=${() => (this.s._scenePart = this.s._scenePart === key ? undefined : key)}>
        <div class="txt"><div class="name">${label}</div></div><span class="val">${value}</span><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
      ${this.s._scenePart === key ? html`<div class="rowbody">${body()}</div>` : nothing}`;
    const jump = (e: CustomEvent) => {
      const id = e.detail === "main" ? (has(s.main_colour) ? "main_colour" : "main") : "accent";
      const el = this.s.host.renderRoot.querySelector<HTMLElement>(`#sec-${id}`);
      if (!el) return;
      el.scrollIntoView({ block: "start", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      el.classList.add("flash");
      window.setTimeout(() => el.classList.remove("flash"), 900);
    };
    const stopTry = () => { this.s._previewRoom = undefined; this.s._ws({ type: "light_manager/preview_end", restore: true }); };
    const tryRs = this.s._previewRoom ? this.s._rs(this.s._previewRoom) : undefined;
    const colourBits = hasColour(s);
    return html`
      <lm-scene-picture class="scenepic" .scene=${s} @lm-jump=${jump}></lm-scene-picture>
      <input class="fieldbig" type="text" placeholder="Scene name" aria-label="Name" .value=${s.name} @input=${(e: any) => this.s._patch({ name: e.target.value })} />
      ${!this.s._edit?.isNew ? html`<div class="muted small hintline">Automations that pick this scene by name need updating if you rename it.</div>` : nothing}
      ${(() => { const f = this._flagOf(s.id); return f ? html`<div class="flagnote" role="note" data-flagnote><ha-icon icon="mdi:speedometer-slow"></ha-icon>
        <div>${flagLine(f)} Light Manager slowed its changes on that network for a while. Light Manager only counts its own commands, so other things may have kept it busy too. This note goes once the scene has run smoothly for a while.</div></div>` : nothing; })()}
      ${rooms.length ? html`<div class="row tryrow">
        <button class="btn ${this.s._previewRoom ? "primary" : ""}" @click=${() => {
          if (this.s._previewRoom) { stopTry(); return; }
          if (tryRoom) {
            this.s._startPreview(tryRoom);
            void this.s._sendPreview();
          }
        }}><ha-icon icon=${this.s._previewRoom ? "mdi:eye-off-outline" : "mdi:eye-outline"}></ha-icon>${this.s._previewRoom ? "Stop preview" : "Preview in"}</button>
        <select class="grow" aria-label="Room to preview in" ?disabled=${!!this.s._previewRoom} @change=${(e: any) => (this._tryRoom = e.target.value)}>
          ${rooms.map((r) => html`<option value=${r.id} ?selected=${tryRoom === r.id}>${this.s._roomName(r.id)}</option>`)}
        </select>
        ${s.id ? html`<button class="btn" title="Apply to rooms now" @click=${() => (this._applyFor = { scene: s, rooms: [] })}>Apply to…</button>` : nothing}</div>` : nothing}
      ${this._partCard("main", s, s, (p) => this.s._patch(p))}
      ${briOnly ? nothing : this._partCard("main_colour", s, sub(s.main_colour), patchPart("main_colour"))}
      ${this._partCard("accent", s, sub(s.accent), patchPart("accent"))}
      <div class="sect">Icon</div>
      <div class="chips">
        ${[...new Set([icon, ...SCENE_ICONS])].slice(0, 6).map((i) => html`<button class="icchip ${i === icon ? "sel" : ""}" title=${i} aria-label=${i} @click=${() => this.s._patch({ icon: i })}><ha-icon icon=${i}></ha-icon></button>`)}
        <button class="achip plain on-off morechip" @click=${() => (this._moreIcons = !this._moreIcons)}>More…</button>
      </div>
      ${this._moreIcons ? this.s._iconField(s.icon, "mdi:lightbulb", (v) => this.s._patch({ icon: v })) : nothing}
      <div class="glist">
        ${s.id && this.s.scene(s.id) ? html`<button class="rowi" @click=${() => (this._favSheet = s.id)}><div class="txt"><div class="name">Favourite</div><div class="sub">Shown on dashboard cards</div></div>
            <span class="val">${this._favWhere(this.s.scene(s.id)!) || "No"}</span><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`
          : html`<div class="rowi"><div class="txt"><div class="name">Favourite</div><div class="sub">Save the scene first, then choose where it's a favourite</div></div></div>`}
        <div class="rowi"><div class="txt"><div class="name">Used in</div>
          <div class="sub wraps usedin">${plans.length || usedRooms.length ? html`${plans.map((p) => html`<button class="link" @click=${() => this._goFromScene(() => this.s._open("schedules", p))}>${p.name} plan</button>`)}${
            usedRooms.map((id) => html`<button class="link" @click=${() => this._goFromScene(() => { this.s._tab = "rooms"; this.s._roomId = id; })}>${this.s._roomName(id)}</button>`)}` : "Not used yet"}</div></div></div>
      </div>
      ${this._favSheet ? this._renderFavSheet() : nothing}
      <div class="sect">More options</div>
      <div class="glist">
        ${row("daylight", "Daylight adjustment", s.daylight ? `${s.daylight > 0 ? "+" : ""}${s.daylight} points` : "Off", () => html`
          <div class="muted small">Change this scene’s brightness in daylight. The extra points fade out at dusk, before each light’s trim.</div>
          ${this.s._slider("Daylight adjustment", s.daylight ?? 0, -50, 50, (v) => this.s._patch({ daylight: v || undefined }), " points")}`)}
        ${row("trans", "Fade in", `${transition} s`, () => html`<div class="muted small">How quickly the lights change when this scene is picked.</div>
          ${this.s._slider("Fade in", transition, 0, 30, (v) => this.s._patch({ transition: v }), "s")}`)}
        <div class="rowi wrapi"><div class="txt"><div class="name">Brightness only</div><div class="sub">Keeps each light's own colour; only sets brightness</div></div>
          <button class="sw" aria-pressed=${briOnly ? "true" : "false"} aria-label="Brightness only"
            @click=${() => this.s._patch(briOnly ? { color_mode: "color_temp", color_temp_kelvin: s.color_temp_kelvin || 3000 } : { type: "static", color_mode: "brightness", main_colour: undefined })}><span></span></button></div>
        ${row("pic", "Picture", s.photo ? "Photo" : "From scene colours", () => s.id ? html`<div class="row picture">
            <img src=${this.s._config?.pictures?.[s.id] || `/api/light_manager/scene_image/${encodeURIComponent(s.id)}?v=${s.photo || ""}${s.brightness}`} alt="" />
            <div class="grow muted small">Shown on dashboard cards. Made from the scene's colours unless you add a photo.</div></div>
          <div class="row"><label class="btn"><ha-icon icon="mdi:image-plus"></ha-icon>${s.photo ? "Replace photo" : "Add photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden @change=${(e: any) => this._uploadPhoto(s.id, e)} /></label>
            ${s.photo ? html`<button class="btn" @click=${() => this._removePhoto(s.id)}>Remove</button>` : nothing}</div>`
          : html`<div class="muted small">Save the scene first, then you can add a photo.</div>`)}
      </div>
      ${this.s._previewRoom ? html`<div class="trybar" role="status"><span>Previewing in ${this.s._roomName(this.s._previewRoom)}. The lights follow your changes.${
          tryRs && !tryRs.color_capable && colourBits ? html`<br /><small>This room has no colour lights, so only the white shows.</small>` : nothing}</span>
        <button class="btn" @click=${stopTry}>Stop</button></div>` : nothing}
`;
  }

  /** "Used in" links: leave the editor (asking first if there are changes), then go there. */
  async _goFromScene(go: () => void) {
    if (this.s._dirty && !(await this.s._ask({ title: "Discard changes?", text: "Your changes to this scene haven't been saved.", ok: "Discard", cancel: "Keep editing", danger: true }))) return;
    this.s._closeEditor();
    go();
  }

  /** One part's editor card. key: which part; part: its settings as shown; pp: patch that part. */
  _partCard(key: PartKey, s: Scene, part: Scene, pp: (p: Record<string, any>) => void) {
    const on = key === "main" || (key === "main_colour" ? has(s.main_colour) : has(s.accent));
    const dyn = part.type === "dynamic";
    const briOnly = key === "main" && !dyn && part.color_mode === "brightness";
    const title = { main: "Main lights", main_colour: "Colour main lights", accent: "Accent lights" }[key];
    const sub = `${s.name || "Scene"} · ${title.toLowerCase()}`;
    const dot = !on ? "var(--a-offBg)" : dyn && part.palette?.length ? `linear-gradient(135deg, ${part.palette.map((c) => `rgb(${c})`).join(", ")})`
      : part.color_mode === "rgb" ? `rgb(${part.rgb_color || [255, 180, 105]})` : kColour(part.color_temp_kelvin || 2700); // the shared dot colour, as on chips and cards
    const toggle = key === "main" ? nothing : html`<button class="sw" aria-pressed=${on ? "true" : "false"}
      aria-label=${key === "accent" ? "Own settings for accent lights" : "Colour on main lights that can show colour"}
      @click=${() => this.s._patch(key === "accent" ? { accent: on ? undefined : this._seedAccent(s) }
        : { main_colour: on ? undefined : { type: "static", brightness: s.brightness, color_mode: "rgb", rgb_color: [255, 170, 110], color_temp_kelvin: s.color_temp_kelvin } })}><span></span></button>`;
    const hint = key === "main" ? "Ceiling lights and downlights. White-only lights always use this."
      : key === "main_colour" ? (on ? "Main lights that can show colour (like a Hue ceiling light) use these instead of the white." : "")
      : on ? "Lamps, strips and colour bulbs." : "Lamps, strips and colour bulbs look the same as the main lights (with their colour, if Colour main lights is on). Switch on to give them their own look.";
    const colourOnly = key === "main_colour";
    const setMode = (changing: boolean) => pp(changing
      ? { type: "dynamic", palette: part.palette?.length ? part.palette : PALETTES[0].colors, effect: part.effect && part.effect !== "breathe" ? part.effect : "rotate",
          interval: part.type === "dynamic" ? part.interval ?? 60 : 60, step_transition: part.type === "dynamic" ? part.step_transition : 50, color_temp_kelvin: part.color_temp_kelvin || s.color_temp_kelvin || 2700 }
      : { type: "static", color_mode: colourOnly || part.color_mode === "rgb" ? "rgb" : part.color_mode === "brightness" ? "brightness" : "color_temp",
          rgb_color: part.rgb_color || part.palette?.[0] || [255, 170, 110], color_temp_kelvin: part.color_temp_kelvin || 2700 });
    const tint = dyn && part.palette?.length ? `rgb(${part.palette[0]})` : sceneTint(part);
    return html`<section class="psec" id="sec-${key}">
      <div class="sh"><span class="dot" style="background:${dot}"></span>
        <div class="t"><b>${title}</b><small>${this._partSummary(key, s, part, on)}</small></div>${toggle}</div>
      ${hint ? html`<div class="muted small">${hint}</div>` : nothing}
      ${!on ? nothing : html`
        ${briOnly ? html`<div class="muted small">Brightness only: keeps each light's own colour.</div>` : html`
          <div class="seg">${[[false, "One colour"], [true, "Changing colours"]].map(([v, t]) =>
            html`<button class=${dyn === v ? "on" : ""} @click=${() => dyn !== v && setMode(v as boolean)}>${t}</button>`)}</div>
          ${!dyn && !colourOnly ? html`<div class="seg">${[["color_temp", "White"], ["rgb", "Colour"]].map(([id, t]) =>
            html`<button class=${part.color_mode === id ? "on" : ""} @click=${() => pp({ color_mode: id,
              ...(id === "rgb" && !part.rgb_color ? { rgb_color: [255, 140, 60] } : {}),
              ...(id === "color_temp" && !part.color_temp_kelvin ? { color_temp_kelvin: 3000 } : {}) })}>${t}</button>`)}</div>` : nothing}`}
        ${this._bar(`${key}.bri`, "Brightness", tint, part.brightness ?? 70, (v) => `${v}%`, (v) => pp({ brightness: v }))}
        ${key === "main" && has(s.main_colour) && !briOnly ? html`<div class="muted small" data-wo-hint>Only white-only bulbs use this; colour main lights follow the colour part.</div>` : nothing}
        ${!dyn && part.color_mode === "color_temp" && !briOnly ? this._warmth(`${key}.k`, "Warmth", part.color_temp_kelvin || 3000, (k) => pp({ color_temp_kelvin: k })) : nothing}
        ${!dyn && part.color_mode === "rgb" ? html`<div class="swgrid"><button class="bigsw one" style="background:rgb(${part.rgb_color || [255, 180, 105]})"
            aria-label="Colour ${rgbToHex(part.rgb_color).toUpperCase()}. Tap to change" @click=${() => this.v.colour._openColour(part, pp, sub)}></button></div>
          <div class="muted small">Tap the colour to change it.</div>` : nothing}
        ${dyn ? html`${this._swatches(part, pp, sub)}${this._pattern(part, pp)}${this._speedChips(`${key}`, part, pp)}
        ` : nothing}
        ${!colourOnly && (dyn || (part.color_mode === "rgb" && part.color_temp_kelvin))
          ? this._warmth(`${key}.k`, "White-only lights", part.color_temp_kelvin || 2700, (k) => pp({ color_temp_kelvin: k })) : nothing}
        ${key === "main" && !briOnly && hasColour(s) ? this._whiteOnlyRow(s) : nothing}
        ${briOnly ? nothing : html`${this._breathe(key, part, pp)}${this._flicker(key, part, pp)}`}
        ${dyn || part.breathe?.on ? html`<div class="lbl">Across the lights</div>
          <div class="seg">${[["sync", "In sync"], ["turns", "Take turns"]].map(([id, t]) =>
            html`<button class=${(part.timing || "sync") === id ? "on" : ""} @click=${() => pp({ timing: id })}>${t}</button>`)}</div>
          <div class="muted small">${(part.timing || "sync") === "sync" ? "Every light changes and breathes at the same moment." : "The lights change and breathe one after another, so it ripples across the room."}</div>` : nothing}`}
    </section>`;
  }

  /** White-only bulbs in a colour scene: Same / Dim (a level) / Off. Dim only when it can differ from Same: with colour
   * main lights the main part already only reaches white-only bulbs. The Dim level is kept while on Same or Off. */
  _whiteOnlyRow(s: Scene) {
    const mode = s.white_only?.mode || "same";
    const wk = s.id || "new";
    if (s.white_only?.brightness) this._woLevel.set(wk, s.white_only.brightness);
    const set = (p: Partial<NonNullable<Scene["white_only"]>>) => {
      const next = { ...(s.white_only || {}), ...p };
      this.s._patch({ white_only: next.mode === "same" ? undefined : next });
    };
    const pick = (id: string) => {
      if (mode === id) return;
      if (id === "dim") set({ mode: "dim", brightness: s.white_only?.brightness || this._woLevel.get(wk) || Math.max(1, Math.round(s.brightness / 2)) });
      else set({ mode: id as any });
    };
    const modes = has(s.main_colour) && mode !== "dim" ? [["same", "Same"], ["off", "Off"]] : [["same", "Same"], ["dim", "Dim"], ["off", "Off"]];
    return html`<div class="lbl">White-only bulbs</div>
      <div class="seg ${modes.length === 3 ? "three" : ""}" data-wo>${modes.map(([id, t]) => html`<button class=${mode === id ? "on" : ""}
        aria-pressed=${mode === id ? "true" : "false"} @click=${() => pick(id)}>${t}</button>`)}</div>
      ${mode === "dim" ? this._bar("main.wo", "White-only bulbs", "#ffd9a8", s.white_only?.brightness ?? s.brightness, (v) => `${v}%`, (v) => set({ brightness: v })) : nothing}
      <div class="muted small">Bulbs that can't show colour, like plain white downlights. ${mode === "off" ? "They switch off while this scene is on." : mode === "dim" ? "They get their own level, so the colour lights lead." : has(s.main_colour) ? "They use the main lights' white and brightness above." : "They use the main lights' white."}</div>`;
  }

  /** A part's one-line summary under its title. */
  _partSummary(key: PartKey, s: Scene, p: Scene, on: boolean): string {
    if (!on) return key === "accent" ? "Off: accent lights follow the main lights" : "Off: colour main lights show the white";
    const wo = key === "main" ? whiteOnly(s) : undefined;
    const extra = (p.flicker?.on ? " · flickers" : p.breathe?.on ? " · breathes" : "") + (wo === "off" ? " · white-only off" : wo !== undefined ? ` · white-only ${wo}%` : "");
    if (p.type === "dynamic") return `Changing colours · ${p.palette?.length || 0} colours · ${speedOf(p)?.name || "Custom"}${extra}`;
    if (p.color_mode === "brightness") return `Brightness only · ${p.brightness}%`;
    if (p.color_mode === "rgb") return `One colour · ${p.brightness}%${extra}`;
    return `White ${p.color_temp_kelvin || 3000}K · ${p.brightness}%${extra}`;
  }

  /** Accent lights switched on: start from the main lights' look. */
  _seedAccent(s: Scene): Partial<Scene> {
    const m = has(s.main_colour) ? ({ ...s, ...s.main_colour } as Scene) : s;
    return { type: m.type || "static", brightness: m.brightness, color_mode: m.color_mode === "brightness" ? "rgb" : m.color_mode, color_temp_kelvin: m.color_temp_kelvin,
      rgb_color: m.rgb_color || [255, 170, 110], palette: m.palette, effect: m.effect, interval: m.interval, step_transition: m.step_transition };
  }

  /** A drag bar (sideways drag, commit on release; see _bindSceneSliders). */
  _bar(key: string, label: string, tint: string, value: number, text: (v: number) => string, commit: (v: number) => void, toLvl = (v: number) => v, fromLvl = (l: number) => l, cls = "") {
    this._bars.set(key, { label, value: () => toLvl(value), text: (l) => text(fromLvl(l)), commit: (l) => commit(fromLvl(l)), real: fromLvl });
    return html`<div class="slider lightbar drag ${cls}" data-bar=${key} style="--sc:${tint}"><span class="lvl"></span><b>${label}&nbsp;<span data-pct .textContent=${text(value)}></span></b></div>`;
  }

  _warmth(key: string, label: string, kelvin: number, commit: (k: number) => void) {
    const toK = (l: number) => Math.round((2000 + (l / 100) * 4500) / 50) * 50;
    this._bars.set(key, { label, value: () => Math.round((kelvin - 2000) / 45), text: (l) => `${toK(l)}K`, commit: (l) => commit(toK(l)), real: toK });
    return html`<div class="slider warmth drag" data-bar=${key}><span class="knob"></span><b>${label}&nbsp;<span data-pct .textContent=${`${kelvin}K`}></span></b></div>`;
  }

  /** Big numbered swatches (tap to change, hold to remove, drag to reorder, + to add) and the presets. */
  _swatches(part: Scene, pp: (p: Record<string, any>) => void, sub: string) {
    const pal = part.palette || [];
    const remove = (i: number) => {
      if (pal.length <= 2) { this.s._showToast("A changing scene needs at least 2 colours"); return; }
      const before = pal;
      pp({ palette: pal.filter((_, j) => j !== i) });
      this.s._showToast(`Colour ${i + 1} removed`, () => pp({ palette: before }));
    };
    const reorder = (order: string[]) => pp({ palette: order.map((k) => pal[Number(k.slice(1))]) });
    const down = (e: PointerEvent, i: number) => {
      if (e.button) return;
      const el = e.currentTarget as HTMLElement, x0 = e.clientX, y0 = e.clientY;
      let done = false;
      const hold = window.setTimeout(() => { done = true; cleanup(); try { navigator.vibrate?.(12); } catch { /* not supported */ } remove(i); }, 550);
      const move = (ev: PointerEvent) => {
        if (Math.abs(ev.clientY - y0) > 10 && Math.abs(ev.clientY - y0) > Math.abs(ev.clientX - x0)) { done = true; cleanup(); return; } // a scroll
        if (Math.abs(ev.clientX - x0) > 8 || Math.abs(ev.clientY - y0) > 8) { done = true; cleanup(); startSort(ev, { onDrop: reorder }, el); }
      };
      const up = () => { cleanup(); if (!done) this.v.colour._openPalette(part, pp, sub, i); };
      const cleanup = () => { clearTimeout(hold); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cleanup); };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", cleanup);
    };
    const key = (e: KeyboardEvent, i: number) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.v.colour._openPalette(part, pp, sub, i); return; }
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(i); return; }
      const keys = pal.map((_, j) => `c${j}`);
      const next = keyMove(e, keys, `c${i}`, 1);
      if (next) reorder(next);
    };
    const add = () => {
      const last = pal[pal.length - 1] || [255, 140, 60];
      const palette = [...pal, [last[1], last[2], last[0]] as [number, number, number]];
      pp({ palette });
      this.v.colour._openPalette({ ...part, palette }, pp, sub, palette.length - 1);
    };
    const same = (a: number[][], b: number[][]) => JSON.stringify(a) === JSON.stringify(b);
    return html`
      <div class="lbl">Colours</div>
      <div class="muted small">Colour lights cycle through these, in this order.</div>
      <div class="swgrid">${repeat(pal.map((c, i) => ({ c, i })), (x) => `c${x.i}`, ({ c, i }) => html`<button class="bigsw" data-key="c${i}" style="background:rgb(${c})"
          aria-label="Colour ${i + 1}, ${rgbToHex(c).toUpperCase()}. Tap to change" @pointerdown=${(e: PointerEvent) => down(e, i)} @keydown=${(e: KeyboardEvent) => key(e, i)}
          @contextmenu=${(e: Event) => e.preventDefault()}><em>${i + 1}</em></button>`)}
        <button class="bigsw addsw" aria-label="Add a colour" @click=${add}><ha-icon icon="mdi:plus"></ha-icon></button></div>
      <div class="muted small">Tap a colour to change it, hold to remove it.</div>
      <div class="lbl">Presets · tap to use</div>
      <div class="presets">${PALETTES.map((p) => html`<button class="preset ${same(p.colors, pal) ? "on" : ""}" aria-pressed=${same(p.colors, pal) ? "true" : "false"}
          @click=${() => { if (same(p.colors, pal)) return; const before = pal; pp({ palette: p.colors }); this.s._showToast(`${p.name} colours used`, () => pp({ palette: before })); }}>
          <span class="pbar" style="background:linear-gradient(90deg, ${p.colors.map((c) => `rgb(${c})`).join(", ")})"></span><span>${p.name}</span></button>`)}</div>`;
  }

  /** Move along the lights / Random / All together, each with a line saying what it does. */
  _pattern(part: Scene, pp: (p: Record<string, any>) => void) {
    const eff = part.effect === "random" || part.effect === "together" ? part.effect : "rotate";
    return html`<div class="lbl">Pattern</div>
      <div class="pchips">${PATTERNS.map(([id, t]) => html`<button class=${eff === id ? "on" : ""} @click=${() => pp({ effect: id })}>${t}</button>`)}</div>
      <div class="muted small">${EFFECT_HELP[eff]}</div>`;
  }

  /** Speed chips (change every / fade together) plus Custom. */
  _speedChips(key: string, part: Scene, pp: (p: Record<string, any>) => void) {
    const sp = speedOf(part);
    const custom = !sp || this._customSpeed.has(key);
    const iv = part.interval ?? 20, fade = part.step_transition ?? Math.round(iv * 0.8 * 10) / 10;
    return html`<div class="lbl">How fast it changes</div>
      <div class="pchips">${SPEEDS.map((x) => html`<button class=${!custom && sp === x ? "on" : ""}
          @click=${() => { this._customSpeed = new Set([...this._customSpeed].filter((k) => k !== key)); pp({ interval: x.i, step_transition: x.f }); }}>${x.name}</button>`)}
        <button class=${custom ? "on" : ""} @click=${() => (this._customSpeed = new Set([...this._customSpeed, key]))}>Custom</button></div>
      ${custom ? html`<div class="pairrow">
          <label class="field">Change every<div class="row"><input type="number" min=${MIN_INTERVAL} step="0.05" .value=${String(iv)} aria-label="Change every (seconds)"
            @change=${(e: any) => { const v = Math.max(MIN_INTERVAL, Number(e.target.value) || MIN_INTERVAL); e.target.value = String(v); pp({ interval: v, step_transition: Math.min(fade, v) }); }} /><span class="muted small">s</span></div>
            <small class="muted">At least ${MIN_INTERVAL} s</small></label>
          <label class="field">Fade<div class="row"><input type="number" min="0" step="0.5" .value=${String(fade)} aria-label="Fade (seconds)"
            @change=${(e: any) => { const v = Math.min(iv, Math.max(0, Number(e.target.value) || 0)); e.target.value = String(v); pp({ step_transition: v }); }} /><span class="muted small">s</span></div>
            <small class="muted">Up to the change time</small></label></div>`
        : html`<div class="muted small">A new colour every ${fmtS(iv)}, fading over ${fmtS(fade)}.</div>`}
      ${iv <= 3 ? this._fastNote(key, part) : nothing}`;
  }

  /** Breathe, an option on any part: how deep (dims to 5-95%) and how fast (seconds per breath). */
  _breathe(key: string, part: Scene, pp: (p: Record<string, any>) => void) {
    const b = { on: false, to: 45, period_s: 10, ...(part.breathe || {}) };
    const set = (p: Partial<typeof b>) => pp({ breathe: { ...b, ...p }, ...(p.on && part.flicker?.on ? { flicker: { ...part.flicker, on: false } } : {}) });
    const pace = PACES.find((x) => x.s === b.period_s);
    const custom = !pace || this._customPace.has(key);
    return html`<div class="sh"><div class="t"><b class="small">Breathe</b><small>${b.on ? `Dims to ${b.to}% and back, every ${fmtS(b.period_s)}` : "A slow swell in brightness, on top of the colours"}</small></div>
        <button class="sw" aria-pressed=${b.on ? "true" : "false"} aria-label="Breathe" @click=${() => set({ on: !b.on })}><span></span></button></div>
      ${b.on ? html`<div class="lbl">How deep</div>
        ${this._bar(`${key}.depth`, "Dims to", "#ffb469", b.to, (v) => `${v}%`, (v) => set({ to: v }), (v) => v, (l) => Math.max(5, Math.min(95, Math.round(l / 5) * 5)))}
        <div class="muted small">Drag left for a deeper breath, right for a gentler one.</div>
        <div class="lbl">How fast</div>
        <div class="pchips">${PACES.map((x) => html`<button class=${!custom && pace === x ? "on" : ""}
            @click=${() => { this._customPace = new Set([...this._customPace].filter((k) => k !== key)); set({ period_s: x.s }); }}>${x.name} · ${x.s} s</button>`)}
          <button class=${custom ? "on" : ""} @click=${() => (this._customPace = new Set([...this._customPace, key]))}>Custom</button></div>
        ${custom ? html`<label class="field">One breath, down and up<div class="row"><input type="number" min="2" max="120" step="1" .value=${String(b.period_s)} aria-label="Seconds per breath"
            @change=${(e: any) => { const v = Math.max(2, Math.min(120, Math.round(Number(e.target.value) || 10))); e.target.value = String(v); set({ period_s: v }); }} /><span class="muted small">s</span></div></label>` : nothing}
        <div class="muted small">Works with one colour too, for a candle-like glow.</div>
        ${b.period_s <= 6 ? this._fastNote(key, part) : nothing}` : nothing}`;
  }

  /** Flicker, beside Breathe (only one of the two): each light picks its own level in a range at irregular moments. */
  _flicker(key: string, part: Scene, pp: (p: Record<string, any>) => void) {
    const f = { on: false, low: 55, high: 100, speed: "medium" as const, ...(part.flicker || {}) };
    const set = (p: Partial<typeof f>) => pp({ flicker: { ...f, ...p }, ...(p.on && part.breathe?.on ? { breathe: { ...part.breathe, on: false } } : {}) });
    const sp = FLICKERS.find((x) => x.id === f.speed) || FLICKERS[1];
    const text = (lo: number, hi: number) => `${lo}–${hi}%`;
    this._ranges.set(`${key}.flicker`, { label: "Flicker range", lo: f.low, hi: f.high, min: 5, text,
      commit: (lo, hi) => set({ low: Math.max(5, lo), high: Math.max(5, hi) }) });
    return html`<div class="sh"><div class="t"><b class="small">Flicker</b><small>${f.on ? `Flickers between ${f.low} and ${f.high}%, ${sp.name.toLowerCase()}` : "Candle and fire: each light flickers on its own"}</small></div>
        <button class="sw" aria-pressed=${f.on ? "true" : "false"} aria-label="Flicker" @click=${() => set({ on: !f.on })}><span></span></button></div>
      ${f.on ? html`<div class="lbl">Brightness range</div>
        <div class="slider lightbar range drag" data-range="${key}.flicker" style="--sc:#ffb469"><span class="rfill"></span>
          <span class="rknob" data-end="lo" aria-label="Lowest"></span><span class="rknob" data-end="hi" aria-label="Highest"></span>
          <b>Between&nbsp;<span data-pct .textContent=${text(f.low, f.high)}></span></b></div>
        <div class="muted small">Each light picks a level in this range. Drag either end.</div>
        <div class="lbl">How fast</div>
        <div class="pchips">${FLICKERS.map((x) => html`<button class=${f.speed === x.id ? "on" : ""} @click=${() => set({ speed: x.id })}>${x.name}</button>`)}</div>
        <div class="muted small">Each light changes about every ${sp.s} s, never in step. Lights with their own candle or fire effect use it instead.</div>
        ${this._fastNote(key, part)}` : nothing}`;
  }

  /** About how many light commands a second a scene sends in a room: colour lights / interval, plus 2 x lights /
   *  Breathe period (x 2 when lights take turns, as each is sent separately), plus lights / Flicker speed. */
  _cmdRate(roomId: string, s: Scene): number {
    const room = this.s.room(roomId);
    const lights = (this.s._rs(roomId)?.lights || []).filter((e) => e.startsWith("light."));
    const colour = (e: string) => this.s._isColorLight(e);
    const partOf = (e: string): PartKey => {
      const role = room?.roles?.[e] || (colour(e) ? "accent" : "main");
      if (has(s.main_colour) && colour(e) && (role === "main" || !has(s.accent))) return "main_colour";
      return role === "accent" && has(s.accent) ? "accent" : "main";
    };
    let n = 0;
    for (const k of ["main", "main_colour", "accent"] as PartKey[]) {
      const p = (k === "main" ? s : { ...s, ...s[k] }) as Scene;
      const ls = lights.filter((e) => partOf(e) === k && !(k === "main" && !colour(e) && whiteOnly(s) !== undefined));
      if (!ls.length) continue;
      if (p.flicker?.on) { n += ls.length / Math.max(MIN_INTERVAL, FLICKERS.find((x) => x.id === p.flicker!.speed)?.s ?? 1.5); continue; }
      let r = 0;
      if (p.type === "dynamic" && p.palette?.length) r += ls.filter(colour).length / Math.max(MIN_INTERVAL, p.interval ?? 20);
      if (p.breathe?.on) r += ls.length / Math.max(MIN_INTERVAL, Math.max(2, p.breathe.period_s ?? 10) / 2);
      n += p.timing === "turns" ? r * 2 : r;
    }
    return n;
  }

  /** The backend's estimate for a room and the scene being edited: fetched 300 ms after the last change (the result
   *  for the previous version stays meanwhile); null when the backend couldn't say. */
  _sceneLoad(roomId: string, item: Scene): SceneLoad | null | undefined {
    const key = `${roomId}|${JSON.stringify(item)}`;
    if (this._load?.key === key) return this._load.res;
    if (this._loadWant !== key) {
      this._loadWant = key;
      window.clearTimeout(this._loadTimer);
      this._loadTimer = window.setTimeout(async () => {
        let res: SceneLoad | null = null;
        try { res = (await this.hass.callWS({ type: "light_manager/scene_load", room_id: roomId, scene: item })) as SceneLoad; } catch { res = null; }
        if (this._loadWant === key) this._load = { key, res: res && typeof res.rate === "number" ? res : null };
      }, 300);
    }
    return this._load?.key.startsWith(`${roomId}|`) ? this._load.res : undefined;
  }

  /** The fast-change note: lights may lag, about how many commands a second the scene sends in the Preview room and
   *  (for this part) ways to send fewer; the Hue line only when the lights concerned come from the Hue integration. */
  _fastNote(key?: string, part?: Scene) {
    const { picked, rooms } = this._fastCtx;
    const seizure = !!part && fastestStep(part) < PHOTOSENSITIVE_STEP;
    const hueRooms = rooms.filter((id) => this.s._rs(id)?.hue_lights?.length);
    const linkRoom = picked ? (hueRooms.includes(picked) ? picked : undefined) : hueRooms[0];
    const item = this.s._edit?.item as Scene | undefined;
    const load = picked && item ? this._sceneLoad(picked, item) : undefined;
    // the backend's estimate (it knows which lights get one group command); our own rough one if it couldn't say
    const n = load ? load.rate : load === null && picked && item ? this._cmdRate(picked, item) : 0;
    // a part shown in its own section, or (without its own part) in the main lights' section
    const section = (role: string) => role === "main" || (role === "accent" && !has(item?.accent)) || (role === "main_colour" && !has(item?.main_colour)) ? "main" : role;
    const tips = (load?.suggestions || []).filter((t) => !key || section(t.role) === key).map(tipText).filter(Boolean);
    const go = (id: string) => this._goFromScene(() => this.v.rooms._openRoomScenes(id));
    return html`<div class="muted small fastnote" role="note"><ha-icon icon="mdi:information-outline" class="i16"></ha-icon><div>
      ${seizure ? html`<p class="seizure" data-seizure role="alert"><b>Changes faster than 3 times a second can trigger seizures in people with photosensitive epilepsy.</b></p>` : nothing}
      Fast changes send a lot of commands. Lights may lag behind the changes, especially when a room has several of them.${
        n >= 1 ? html` In ${this.s._roomName(picked!)}: about <span data-rate>${perSec(n)}</span> commands a second.` : ""}
      ${tips.length ? html`<ul class="tips" data-tips>${tips.map((t) => html`<li>${t}</li>`)}</ul>` : nothing}
      ${hueRooms.length ? html`<p>Hue bridges handle about 10 light commands a second in total. For fast effects, a Hue dynamic scene runs on the
        bridge itself and is usually smoother. You can add one from ${linkRoom ? html`<button class="link" @click=${() => go(linkRoom)}>the room's scene list</button>` : "the room's scene list"}.</p>` : nothing}</div></div>`;
  }

  /** Upload a photo for a scene (sent base64 over the websocket; the backend stores and serves it). */
  async _uploadPhoto(sceneId: string, e: any) {
    const file: File | undefined = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    try {
      const res = await this.hass.callWS({ type: "light_manager/scene_image", scene_id: sceneId, content_type: file.type, data: btoa(bin) });
      if (this.s._edit?.item?.id === sceneId) this.s._edit = { ...this.s._edit, item: { ...this.s._edit.item, photo: res.photo ? Date.now() / 1000 : undefined } };
      this.s._showToast("Photo saved");
    } catch (err: any) {
      this.s._saveError = errText(err);
    }
  }

  async _removePhoto(sceneId: string) {
    if (!(await this.s._ws({ type: "light_manager/scene_image", scene_id: sceneId }, "Photo not removed"))) return;
    if (this.s._edit?.item?.id === sceneId) { const { photo, ...rest } = this.s._edit.item; this.s._edit = { ...this.s._edit, item: rest }; }
    this.s._showToast("Photo removed");
  }
}

reactive(ScenesView, ["_customSpeed", "_customPace", "_moreIcons", "_tryRoom", "_applyFor", "_favSheet", "_sceneFilter", "_load"]);
