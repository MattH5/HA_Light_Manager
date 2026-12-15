/**
 * Light Manager panel — shared store.
 *
 * One PanelStore is owned by the panel element (src/panel.ts). It holds the state more than one screen needs:
 * the pushed config (`_config`), navigation (tab, room page, bottom sheet, settings page), the editor
 * (`_edit` and its dirty check, save/close, live preview), toasts and the confirm sheet, plus the data helpers
 * and small form widgets the views share. Websocket calls go through `_ws`, which shows errors as a toast.
 *
 * Views (src/views/*) are plain classes built on View (views/view.ts); each gets the store (`this.s`) and the
 * other views (`this.v`) and keeps its own screen state. The store tells views about editor open/close through
 * the hooks in ViewHooks; the panel element forwards its Lit lifecycle to the store and the views.
 *
 * State marked reactive (see `reactive` below) re-renders the panel when it is set to a new value, the same as
 * a Lit `state: true` property.
 */

import type { ReactiveController, ReactiveControllerHost } from "lit";
import { html } from "lit";
import type { Binding, Config, ExternalScene, Hass, Room, Scene, Schedule } from "./types";
import { clone, errText } from "./util";
import { roomIcon } from "./look";
import type { ColourView } from "./views/colour";
import type { ScenesView } from "./views/scenes";
import type { PlansView } from "./views/plans";
import type { ControlsView } from "./views/controls";
import type { RoomEditorView } from "./views/room-editor";
import type { ConflictsView } from "./views/conflicts";
import type { RoomsView } from "./views/rooms";
import type { DashboardView } from "./views/dashboard";
import type { SettingsView } from "./views/settings";

export type Tab = "rooms" | "scenes" | "plans" | "switches";
export type Coll = "rooms" | "scenes" | "schedules" | "bindings";
/** The item being edited; `orig` is its JSON when opened, so Back can ask before discarding changes. */
export interface Edit { coll: Coll; item: any; isNew: boolean; orig: string }

/** The panel element as the store sees it. `_rev` is a Lit state property bumped on every store change. */
export interface PanelHost extends ReactiveControllerHost, HTMLElement {
  hass: Hass;
  narrow: boolean;
  _rev: number;
  readonly renderRoot: HTMLElement | DocumentFragment;
}

/** All views, by name; built by the panel element and handed to every view as `this.v`. */
export interface Views {
  colour: ColourView;
  scenes: ScenesView;
  plans: PlansView;
  controls: ControlsView;
  roomEditor: RoomEditorView;
  conflicts: ConflictsView;
  rooms: RoomsView;
  dashboard: DashboardView;
  settings: SettingsView;
}

/** Optional hooks a view implements; the store (editor events) and the panel element (Lit lifecycle) call them. */
export interface ViewHooks {
  /** An editor is opening on an item: reset this view's per-editor state. */
  editorOpened?(coll: Coll, item: any): void;
  /** The editor is closing (Cancel, Back, save of a room). */
  editorClosed?(): void;
  /** This view shows something that lists any entity, so every new `hass` must re-render. */
  liveHass?(): boolean;
  willUpdate?(): void;
  updated?(): void;
  disconnected?(): void;
}

/**
 * Make these instance fields reactive: setting one to a different value calls `requestUpdate()` on the
 * instance (the store, or a view, which forwards to the store). Use with `declare` fields.
 */
export function reactive(cls: { prototype: object }, keys: string[]) {
  for (const k of keys) {
    Object.defineProperty(cls.prototype, k, {
      configurable: true,
      get(this: any) { return this.__r?.[k]; },
      set(this: any, v: unknown) {
        const r = (this.__r ??= {}), old = r[k];
        if (old === v || (old !== old && v !== v)) return; // same as Lit's notEqual
        r[k] = v;
        this.requestUpdate();
      },
    });
  }
}

export class PanelStore implements ReactiveController {
  /** Set by the panel element right after it builds the views. */
  views!: Views;
  private _viewList: ViewHooks[] = [];

  constructor(readonly host: PanelHost) {
    host.addController(this);
    let saved = localStorage.getItem("lm-tab") || "rooms";
    if (saved === "library") saved = ({ schedules: "plans", controls: "switches" } as Record<string, string>)[localStorage.getItem("lm-lib") || ""] || "scenes";
    this._tab = (["rooms", "scenes", "plans", "switches"].includes(saved) ? saved : "rooms") as Tab;
  }

  setViews(views: Views) {
    this.views = views;
    this._viewList = Object.values(views);
  }

  /** Re-render the panel (store and views call this when their state changes). */
  requestUpdate() { this.host._rev = (this.host._rev || 0) + 1; }

  get hass(): Hass { return this.host.hass; }

  get narrow(): boolean { return this.host.narrow; }

  declare _config?: Config;

  declare _tab: Tab;

  /** The room page that is open on the Rooms tab. */
  declare _roomId?: string;

  declare _edit?: Edit;

  declare _error?: string;

  declare _toast?: { text: string; undo?: boolean | (() => unknown) };

  declare _settingsOpen?: boolean;

  declare _saveError?: string;

  /** Scene / control editor: which "More options" row is open (one at a time). */
  declare _scenePart?: string;

  /** Small bottom sheets: all scenes of a room, change plan. */
  declare _sheet?: { kind: "scenes" | "plan"; roomId: string; back?: boolean };

  /** Room a scene is being tried in ("Preview in", live preview), while it runs. */
  declare _previewRoom?: string;
  /** The last room a scene was previewed in, the next editor's "Preview in" default: localStorage (`lm-preview`,
   *  shared by this browser's panels and kept across reloads) is read each time; this copy is only the fallback where
   *  storage is unavailable. */
  _lastPreview?: string;
  lastPreview(): string | undefined {
    try { return localStorage.getItem("lm-preview") || this._lastPreview; } catch { return this._lastPreview; }
  }

  /** Start "Preview in" for the scene being edited, remembering the room. */
  _startPreview(roomId: string) {
    ++this._previewSession;
    clearTimeout(this._pvTimer);
    this._pvTimer = undefined;
    this._previewRoom = roomId;
    this._lastPreview = roomId;
    try { localStorage.setItem("lm-preview", roomId); } catch { /* private mode */ }
  }

  declare _editAdvanced?: boolean;

  /** Outside things that also switch a room's lights, per room (views/conflicts.ts scans them). */
  declare _conflicts?: Record<string, { loading: boolean; items: { entity: string; group: "turns" | "control" | "mentions"; note?: string }[] }>;

  /** Entity registry id → entity id, loaded once when a view needs it. */
  declare _regIds?: Record<string, string>;

  /** In-page confirm sheet (instead of the browser's confirm(), which blocks the page and some app views hide). */
  declare _ask_?: { title: string; text?: string; ok: string; cancel: string; danger?: boolean; done: (v: boolean) => void };

  private _pvTimer?: number;
  private _previewSession = 0;

  private _toastTimer?: number;

  private _unsub?: Promise<() => void>;

  private _onLocation = () => this._deepLink();

  hostConnected() {
    if (this.hass && !this._unsub) this._subscribe();
    window.addEventListener("location-changed", this._onLocation);
    this._deepLink();
  }

  hostDisconnected() {
    window.removeEventListener("location-changed", this._onLocation);
    clearTimeout(this._toastTimer);
    clearTimeout(this._pvTimer);
    this._pvTimer = undefined;
    for (const v of this._viewList) v.disconnected?.();
    if (this._previewRoom) { // leaving the panel mid "Preview in": put the room back
      this._previewRoom = undefined;
      this.hass?.callWS({ type: "light_manager/preview_end", restore: true }).catch(() => undefined);
    }
    this._unsub?.then((u) => u()).catch(() => undefined);
    this._unsub = undefined;
  }

  /** The panel element's willUpdate / updated: subscribe once hass is there, then the views' hooks. */
  willUpdate() { for (const v of this._viewList) v.willUpdate?.(); }

  updated() {
    if (this.hass && !this._unsub) this._subscribe();
    for (const v of this._viewList) v.updated?.();
  }

  /**
   * HA hands the panel a new `hass` on every state change in the house. Only re-render for one when something
   * the panel shows changed: registries, theme, or the state of an entity it reads (room lights, relays,
   * controls' sources, conflicts, the sun). Editors and the setup guide list any entity, so they always re-render.
   */
  needsRender(old: Hass | undefined): boolean {
    const h = this.hass;
    if (!old || !h || !this._config || this._edit || this._viewList.some((v) => v.liveHass?.())) return true;
    if (old.themes !== h.themes || old.areas !== h.areas || old.devices !== h.devices || old.entities !== h.entities
      || old.connection !== h.connection || (old as any).locale !== (h as any).locale) return true;
    return this._watched().some((e) => old.states[e] !== h.states[e]);
  }

  private _watchKey?: [unknown, unknown];
  private _watchList: string[] = [];

  /** Entities whose state the panel shows outside the editors (rebuilt when the config or conflicts change). */
  _watched(): string[] {
    if (this._watchKey?.[0] === this._config && this._watchKey?.[1] === this._conflicts) return this._watchList;
    const ids = new Set<string>(["sun.sun"]);
    for (const st of Object.values(this._config?.status.rooms || {}) as any[]) {
      for (const k of ["lights", "area_lights", "external"]) (st[k] || []).forEach((e: string) => ids.add(e));
      (st.relay_candidates || []).forEach((c: any) => { ids.add(c.entity_id); if (c.detach_entity) ids.add(c.detach_entity); });
    }
    for (const r of this.rooms) (r.relays || []).forEach((x) => { ids.add(x.entity_id); if (x.detach_entity) ids.add(x.detach_entity); });
    for (const b of this.bindings) {
      const c = b.config || {};
      [c.entity_id, c.lux_entity, ...(c.entities || [])].forEach((e) => e && ids.add(e));
    }
    for (const c of Object.values(this._conflicts || {})) c.items.forEach((it) => ids.add(it.entity));
    this._watchKey = [this._config, this._conflicts];
    this._watchList = [...ids];
    return this._watchList;
  }

  /**
   * callWS that never throws: resolves to the result (true when the backend sends nothing back), or to
   * undefined after showing the error in a toast.
   */
  async _ws<T = any>(msg: Record<string, unknown> & { type: string }, failText?: string): Promise<T | undefined> {
    try {
      return ((await this.hass.callWS(msg)) ?? true) as T;
    } catch (e) {
      this._showToast(failText ? `${failText}: ${errText(e)}` : errText(e));
      return undefined;
    }
  }

  /** /light-manager?scenes=<room>&back=1 (from a dashboard card) opens that room's scene list. */
  _deepLink() {
    const q = new URLSearchParams(location.search);
    const room = q.get("scenes");
    if (!room || !this._config?.rooms[room]) return;
    this._tab = "rooms";
    this._sheet = { kind: "scenes", roomId: room, back: q.get("back") === "1" };
    history.replaceState(history.state, "", location.pathname); // don't reopen on refresh
  }

  /** Subscribe with a full snapshot on connect/reconnect. Runtime messages replace all live fields. */
  private _subscribe(compact = true) {
    const subscription = this.hass.connection.subscribeMessage(
      (message: Config | Pick<Config, "status" | "button_devices">) => {
        if ("rooms" in message) {
          const first = !this._config;
          this._config = message;
          if (first) this._deepLink();
        } else if (this._config) {
          this._config = { ...this._config, status: message.status, button_devices: message.button_devices };
        }
      },
      { type: "light_manager/subscribe", ...(compact ? { compact: true } : {}) }
    );
    this._unsub = subscription;
    subscription.catch((e: any) => {
      if (this._unsub !== subscription) return;
      // A cached panel may reconnect after a backend rollback.
      if (compact && e?.code === "invalid_format") this._subscribe(false);
      else this._error = errText(e);
    });
  }

  get scenes(): Scene[] { return Object.values(this._config?.scenes || {}); }

  get rooms(): Room[] { return Object.values(this._config?.rooms || {}); }

  get schedules(): Schedule[] { return Object.values(this._config?.schedules || {}); }

  get bindings(): Binding[] { return Object.values(this._config?.bindings || {}); }

  /** A colour scene (colour collection, or a colour main part). White scenes with a colour accent are not. */
  _isColor(s: Scene) { return s.kind === "colour" || s.type === "dynamic" || s.color_mode === "rgb"; }

  /** Scenes usable in a room: colour scenes only where there are colour lights. */
  _roomScenes(roomId: string): Scene[] {
    const color = this._rs(roomId)?.color_capable;
    return this.scenes.filter((s) => color || !this._isColor(s));
  }

  /** A Light Manager scene, or a stand-in for a starred Hue/HA scene ("entity:scene.x"). */
  scene(id?: string | null): Scene | undefined {
    if (!id) return undefined;
    if (!id.startsWith("entity:")) return this._config?.scenes[id];
    const info = Object.values(this._config?.status.rooms || {}).map((r) => r.external_favs?.[id]).find(Boolean);
    return info ? this._extScene(info) : undefined;
  }

  /** Stand-in Scene for a Hue/HA scene: its captured (or configured) colours when known, else a neutral tile; its
   *  brightness from the look or from Hue. Several colours drift like a changing scene. */
  _extScene(info: ExternalScene): Scene {
    const cols = (info.look?.colours || []) as [number, number, number][];
    const bri = info.look?.brightness ?? info.brightness ?? 0;
    const look = cols.length > 1 ? { type: "dynamic", palette: cols, effect: "rotate", interval: info.dynamic || info.smart ? 20 : 60 }
      : { color_mode: "rgb", rgb_color: cols[0] || [217, 214, 207] };
    return { id: info.ref, name: info.name, icon: info.source === "hue" ? "mdi:lightbulb-group" : "mdi:palette-outline",
      brightness: bri, color_mode: "rgb", ...look, ext: info } as Scene;
  }

  room(id: string) { return this._config?.rooms[id]; }

  /** Save an item via the websocket; on success closes the editor (and ends a scene live preview, keeping it). */
  async _save(coll: Coll, item: any): Promise<any> {
    // Favourites save straight away from their own sheet; don't let an open editor overwrite them
    if (coll === "scenes" && item.id && this._config?.scenes[item.id]) item = { ...item, favourite: this._config.scenes[item.id].favourite };
    try {
      const saved = await this.hass.callWS({ type: "light_manager/save", collection: coll, item });
      if (coll === "scenes" && this._previewRoom) {
        const room = this._previewRoom;
        this._previewRoom = undefined;
        await this.hass.callWS({ type: "light_manager/preview_end", restore: false });
        await this._run([room], { type: "scene", scene_id: saved.id });
      }
      this._edit = undefined;
      return saved;
    } catch (e: any) {
      this._saveError = errText(e);
      return undefined;
    }
  }

  /** Close the editor; a running live preview puts the room back how it was. */
  _closeEditor() {
    for (const v of this._viewList) v.editorClosed?.();
    if (this._previewRoom) {
      this._previewRoom = undefined;
      this._ws({ type: "light_manager/preview_end", restore: true });
    }
    this._edit = undefined;
  }

  async _sendPreview(update = false) {
    const session = this._previewSession, room = this._previewRoom;
    if (!room || this._edit?.coll !== "scenes") return;
    try {
      await this.hass.callWS({ type: "light_manager/preview", room_id: room, scene: this._edit.item, update });
    } catch (e) {
      // A late rejection must not dismiss a newer preview, even in the same room.
      if (session !== this._previewSession || room !== this._previewRoom) return;
      this._previewRoom = undefined;
      this._showToast(`Couldn't try the scene: ${errText(e)}`);
    }
  }

  _queuePreview() {
    if (!this._previewRoom || this._pvTimer) return;
    this._pvTimer = window.setTimeout(() => {
      this._pvTimer = undefined;
      void this._sendPreview(true);
    }, 250); // at most 4 updates a second
  }

  _ask(o: { title: string; text?: string; ok: string; cancel: string; danger?: boolean }): Promise<boolean> {
    this._ask_?.done(false);
    return new Promise((resolve) => (this._ask_ = { ...o, done: (v) => { this._ask_ = undefined; resolve(v); } }));
  }

  async _delete(coll: Coll, id: string, name: string) {
    if (!(await this._ask({ title: `Delete "${name}"?`, ok: "Delete", cancel: "Cancel", danger: true }))) return;
    if (await this._ws({ type: "light_manager/delete", collection: coll, item_id: id }, "Couldn't delete")) this._edit = undefined;
  }

  /** Run an action (toggle, scene, auto, …) on rooms, exactly as a switch press would. */
  _run(rooms: string[], action: Binding["action"]) {
    return this._ws({ type: "light_manager/run", rooms, action });
  }

  /** Open the editor on a copy of an item; `isNew` hides Delete. Scenes and controls open as a page. */
  _open(coll: Coll, item: any, isNew = false) {
    if (coll !== "rooms") this._editAdvanced = false;
    this._saveError = undefined; this._scenePart = undefined;
    for (const v of this._viewList) v.editorOpened?.(coll, item);
    this._edit = { coll, item: clone(item), isNew, orig: JSON.stringify(item) };
    if (coll !== "rooms") window.scrollTo(0, 0);
  }

  private _dirtyFor?: Edit;
  private _dirtyVal = false;

  /** True when the item being edited differs from how it was opened (cached per edit object). */
  get _dirty(): boolean {
    if (!this._edit) return false;
    if (this._dirtyFor === this._edit) return this._dirtyVal;
    // photos save straight away; empty values and key order don't count as changes
    const norm = (v: any): any => Array.isArray(v) ? v.map(norm) : v && typeof v === "object"
      ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined && v[k] !== null).map((k) => [k, norm(v[k])])) : v;
    const strip = (o: any) => { const { photo, ...rest } = o || {}; return JSON.stringify(norm(rest)); };
    this._dirtyFor = this._edit;
    this._dirtyVal = strip(this._edit.item) !== strip(JSON.parse(this._edit.orig));
    return this._dirtyVal;
  }

  /** Merge a change into the item being edited (and refresh a running scene preview). */
  _patch(p: Record<string, any>) {
    this._saveError = undefined;
    if (this._edit) this._edit = { ...this._edit, item: { ...this._edit.item, ...p } };
    if (this._edit?.coll === "scenes") this._queuePreview();
  }

  _empty(icon: string, text: string) {
    return html`<div class="empty"><ha-icon icon=${icon}></ha-icon><p>${text}</p></div>`;
  }

  /** Live status for a room (lights, on/off, current scene, outside changes, entity ids). */
  _rs(id: string) { return this._config!.status.rooms[id]; }

  _roomName(id: string) { return this._rs(id)?.name || this.room(id)?.name || id; }

  get enabledRooms(): Room[] { return this.rooms.filter((r) => this._rs(r.id)?.enabled); }

  /** HA rooms use their area's icon; only custom rooms have their own. */
  /** The room's icon (its own, or its area's), else one picked from its name (look.roomIcon, as the cards do). */
  _roomIcon(r: Room) { return roomIcon(r.area_id ? this.hass.areas?.[r.area_id]?.icon : r.icon, this._roomName(r.id)); }

  _schedFor(roomId: string) { return this.schedules.find((s) => s.enabled !== false && s.rooms.includes(roomId)); }

  /** The room's default scene (what Auto shows when it has no daily plan). */
  _defaultFor(roomId: string): Scene | undefined {
    const id = this.room(roomId)?.default_scene;
    return id && !this._schedFor(roomId) ? this.scene(id) : undefined;
  }

  /** A room's favourites in order (or the suggestions when it has none), from the backend status. */
  _favourites(r: Room): Scene[] {
    return (this._rs(r.id)?.favourites || []).map((id) => this.scene(id)).filter(Boolean) as Scene[];
  }

  _holdLabel(st: any): string {
    switch (st.hold) {
      case "until_next_period": return "held until next plan change";
      case "duration": return st.hold_until ? `held until ${new Date(st.hold_until * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "held";
      case "until_released": return "held until handed back";
      default: return "chosen by hand";
    }
  }

  /**
   * Show a toast (30 s when it offers Undo, else 8 s). `undo` is a callback (it may resolve to false when it
   * failed) or true for the backend snapshot undo.
   */
  _showToast(text: string, undo: boolean | (() => unknown) = false) {
    this._toast = { text, undo };
    clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => (this._toast = undefined), undo ? 30000 : 8000);
  }

  _optNumber(label: string, value: number | undefined | null, onChange: (v: number | undefined) => void, placeholder: string, unit = "seconds") {
    return html`<label class="field">${label}
      <div class="row"><input type="number" style="width:120px" min="0" step="0.5" placeholder=${placeholder} .value=${value == null ? "" : String(value)}
        @change=${(e: any) => onChange(e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)))} />
        <span class="muted small">${unit}</span></div>
    </label>`;
  }

  /** Number input (min/step), committed on change. */
  _number(label: string, value: number, onChange: (v: number) => void, unit = "", min = 0, step = 1) {
    return html`<label class="field">${label}
      <div class="row"><input type="number" style="width:140px" min=${min} step=${step} .value=${String(value)}
        @change=${(e: any) => { const v = Math.max(min, Number(e.target.value) || 0); e.target.value = String(v); onChange(v); }} />
        <span class="muted small">${unit}</span></div>
    </label>`;
  }

  /** Labelled range slider with the current value shown on the right. */
  _slider(label: string, value: number, min: number, max: number, onInput: (v: number) => void, unit = "", step = 1) {
    return html`<div class="field">
      <div class="row between"><span>${label}</span><span class="val">${value}${unit}</span></div>
      <input type="range" min=${min} max=${max} step=${step} .value=${String(value)} @input=${(e: any) => onInput(Number(e.target.value))} />
    </div>`;
  }

  _iconField(value: string | undefined, placeholder: string, onChange: (v: string) => void) {
    if (customElements.get("ha-icon-picker")) {
      return html`<ha-icon-picker .hass=${this.hass} .value=${value || ""} .placeholder=${placeholder} label="Icon"
        @value-changed=${(e: any) => onChange(e.detail.value)}></ha-icon-picker>`;
    }
    return html`<label class="field">Icon<input type="text" placeholder=${placeholder} .value=${value || ""} @input=${(e: any) => onChange(e.target.value)} /></label>`;
  }

  _isColorLight(e: string) {
    return (this.hass.states[e]?.attributes?.supported_color_modes || []).some((m: string) => ["hs", "xy", "rgb", "rgbw", "rgbww"].includes(m));
  }

  _sceneByName(name: string) { return this.scenes.find((s) => s.name.toLowerCase() === name.toLowerCase()); }

  /** Starred Hue/HA scenes that every one of these rooms can show: Hue smart scenes first, then Hue, then HA. */
  _extForRooms(roomIds: string[]): ExternalScene[] {
    if (!roomIds.length || !this._config) return [];
    const lists = roomIds.map((r) => this._config!.status.rooms[r]?.external_favs || {});
    const rank = (x: ExternalScene) => (x.source === "hue" ? (x.smart ? 0 : 1) : 2);
    return Object.values(lists[0]).filter((x) => lists.every((l) => l[x.ref]))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }

  /** "Amber bloom (smart)". */
  _extLabel(x: ExternalScene) { return `${x.name}${x.smart ? " (smart)" : ""}`; }

  /** Option groups for the Hue and HA scenes in a scene picker (value = the scene's ref, or prefix + ref). */
  _extOptions(ext: ExternalScene[], selected: string | null | undefined, prefix = "") {
    const hue = ext.filter((x) => x.source === "hue"), ha = ext.filter((x) => x.source !== "hue");
    const opt = (x: ExternalScene) => html`<option value=${prefix + x.ref} ?selected=${prefix + x.ref === selected}>${this._extLabel(x)}</option>`;
    return html`${hue.length ? html`<optgroup label="Hue scenes">${hue.map(opt)}</optgroup>` : ""}
      ${ha.length ? html`<optgroup label="Home Assistant scenes">${ha.map(opt)}</optgroup>` : ""}`;
  }

  /** A scene picker: Light Manager scenes, plus the starred Hue/HA scenes all of `roomIds` can show. */
  _sceneSelect(value: string | null | undefined, onChange: (v: string | null) => void, emptyLabel: string, roomIds: string[] = []) {
    const ext = this._extForRooms(roomIds);
    const lost = !!value && !this._config?.scenes[value] && !ext.some((x) => x.ref === value);
    const own = this.scenes.map((s) => html`<option value=${s.id} ?selected=${s.id === value}>${s.name}</option>`);
    return html`<select @change=${(e: any) => onChange(e.target.value || null)}>
      <option value="">${emptyLabel}</option>
      ${lost ? html`<option value=${value} selected>${this.scene(value)?.name || "A scene"} (no longer available)</option>` : ""}
      ${ext.length ? html`<optgroup label="Light Manager scenes">${own}</optgroup>${this._extOptions(ext, value)}` : own}
    </select>`;
  }

  /** True if a control uses a scene that's gone (deleted, or a Hue/HA scene no longer starred in all its rooms). */
  _bindingLostScene(b: Binding): boolean {
    const ids = [b.action?.scene_id, ...(b.action?.scenes || []),
      ...Object.values((b.config?.states || {}) as Record<string, any>).map((a) => a?.scene_id)].filter(Boolean) as string[];
    const ext = this._extForRooms(b.rooms);
    return ids.some((id) => !this._config?.scenes[id] && !ext.some((x) => x.ref === id));
  }
}

reactive(PanelStore, ["_config", "_tab", "_roomId", "_edit", "_error", "_toast", "_settingsOpen", "_saveError", "_scenePart",
  "_sheet", "_previewRoom", "_editAdvanced", "_conflicts", "_regIds", "_ask_"]);
