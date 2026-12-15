/**
 * Light Manager sidebar panel — entry point (bundled to custom_components/light_manager/frontend/).
 *
 * The page shell in design A: app bar, the four tabs (Rooms, Scenes, Plans, Controls), the
 * settings page behind the cog, and routing of the edit dialog to the right view's editor.
 *
 * Composition: the element owns one PanelStore (src/store.ts: shared state, websocket, editor, toasts) and one
 * instance of each view (src/views/*), which render into this element's single shadow root. HA sets `hass` and
 * `narrow` here; the store reads them from the element. This file also keeps the Lit lifecycle: the hass-change
 * gating (shouldUpdate), the slider touch guard and fill, and forwarding willUpdate / updated to the views.
 */
import { LitElement, html, nothing, PropertyValues, TemplateResult } from "lit";
import { shared } from "./styles";
import type { Hass } from "./types";
import { PanelStore, type Coll, type Tab, type Views } from "./store";
import { ColourView } from "./views/colour";
import { ScenesView } from "./views/scenes";
import { PlansView } from "./views/plans";
import { ControlsView } from "./views/controls";
import { RoomEditorView } from "./views/room-editor";
import { ConflictsView } from "./views/conflicts";
import { RoomsView } from "./views/rooms";
import { DashboardView } from "./views/dashboard";
import { SettingsView } from "./views/settings";
import { panelStyles } from "./views/panel-styles";
import "./components";

const TABS: { id: Tab; label: string }[] = [
  { id: "rooms", label: "Rooms" },
  { id: "scenes", label: "Scenes" },
  { id: "plans", label: "Plans" },
  { id: "switches", label: "Controls" }, // id kept so a saved tab still opens
];

/** One line under each tab heading; Controls has a second, muted line. */
const LEDES: Record<Tab, [string, string?]> = {
  rooms: ["Set up each room, choose its scenes and daily plan."],
  scenes: ["Lighting styles you can use in any room."],
  plans: ["Change scenes automatically through the day."],
  switches: ["Wall switches, remotes, sensors and TVs that run your rooms."],
};

/** What each collection's item is called in titles and buttons. */
const NOUN: Record<Coll, string> = { scenes: "scene", bindings: "control", schedules: "plan", rooms: "room" };

class LightManagerPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    narrow: { type: Boolean },
    _rev: { state: true },
  };

  declare hass: Hass;

  declare narrow: boolean;

  /** Bumped by the store whenever store or view state changes, so the panel re-renders. */
  declare _rev: number;

  readonly store: PanelStore;

  readonly views: Views;

  constructor() {
    super();
    this._rev = 0;
    this.store = new PanelStore(this);
    const s = this.store, v = {} as Views;
    Object.assign(v, {
      colour: new ColourView(s, v), scenes: new ScenesView(s, v), plans: new PlansView(s, v), controls: new ControlsView(s, v),
      roomEditor: new RoomEditorView(s, v), conflicts: new ConflictsView(s, v), rooms: new RoomsView(s, v),
      dashboard: new DashboardView(s, v), settings: new SettingsView(s, v),
    });
    this.views = v;
    s.setViews(v);
  }

  /**
   * HA hands the panel a new `hass` on every state change in the house; the store decides whether this one
   * changes anything the panel shows (see PanelStore.needsRender).
   */
  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size !== 1 || !changed.has("hass")) return true;
    return this.store.needsRender(changed.get("hass") as Hass | undefined);
  }

  protected willUpdate() {
    this.store.willUpdate();
  }

  /** Filled-track percentage for a slider (used by the --p CSS variable). */
  private _fill(el: HTMLInputElement) {
    const min = Number(el.min || 0), max = Number(el.max || 100);
    el.style.setProperty("--p", `${((Number(el.value) - min) / (max - min || 1)) * 100}%`);
  }

  /**
   * Touch guard for sliders: on a phone, a swipe that starts on a slider should scroll the page,
   * not change the value. A slider only takes a touch once the finger has moved sideways more
   * than it has moved up/down; until then (and for a plain tap) its value is put back.
   */
  protected firstUpdated() {
    let touch: { el: HTMLInputElement; x: number; y: number; value: string; sideways?: boolean } | undefined;
    const rangeOf = (e: Event) => {
      const el = e.composedPath()[0] as HTMLInputElement;
      return el?.tagName === "INPUT" && el.type === "range" ? el : undefined;
    };
    const root = this.renderRoot;
    root.addEventListener("touchstart", (e) => {
      const el = rangeOf(e);
      const t = (e as TouchEvent).touches[0];
      touch = el && t ? { el, x: t.clientX, y: t.clientY, value: el.value } : undefined;
    }, { capture: true, passive: true });
    root.addEventListener("touchmove", (e) => {
      const t = (e as TouchEvent).touches[0];
      if (!touch || touch.sideways !== undefined || !t) return;
      const dx = Math.abs(t.clientX - touch.x), dy = Math.abs(t.clientY - touch.y);
      if (dx > 6 || dy > 6) touch.sideways = dx > dy;
    }, { capture: true, passive: true });
    const guard = (e: Event) => {
      const el = rangeOf(e);
      if (!touch || el !== touch.el || touch.sideways) return;
      el.value = touch.value; // not a sideways drag: undo the jump and swallow the event
      e.stopImmediatePropagation();
    };
    root.addEventListener("input", guard, { capture: true });
    // Keep each slider's filled part (--p) in step with its value while dragging.
    root.addEventListener("input", (e) => { const el = rangeOf(e); if (el) this._fill(el); }, { capture: true });
    root.addEventListener("change", guard, { capture: true });
    root.addEventListener("touchend", () => setTimeout(() => (touch = undefined), 0), { capture: true, passive: true });
    root.addEventListener("touchcancel", () => (touch = undefined), { capture: true, passive: true });
  }

  protected updated() {
    this.classList.toggle("dark", !!this.hass?.themes?.darkMode);
    // Slider fill (--p) follows values that change from the backend or a re-render.
    this.renderRoot.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((el) => this._fill(el));
    this.store.updated();
  }

  render() {
    const s = this.store, v = this.views;
    const room = s._tab === "rooms" && s._roomId ? s.room(s._roomId) : undefined;
    const menu = this.narrow ? html`<button class="ib" title="Menu" aria-label="Menu" @click=${() => this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }))}>
      <ha-icon icon="mdi:menu"></ha-icon></button>` : nothing;
    const back = (fn: () => void) => html`<button class="ib" title="Back" aria-label="Back" @click=${fn}><ha-icon icon="mdi:arrow-left"></ha-icon></button>`;
    const page = s._edit && s._edit.coll !== "rooms" ? s._edit : undefined;
    let bar: TemplateResult;
    if (page) {
      const err = this._editError();
      // Save is greyed out until something changed (a new item can always be saved), with the state under the title
      const dirty = s._dirty, idle = !page.isNew && !dirty;
      bar = html`<button class="ib" title="Back" aria-label="Back" @click=${() => this._leaveEditor()}><ha-icon icon="mdi:arrow-left"></ha-icon></button>
        <div class="t">${page.isNew ? "New" : "Edit"} ${page.coll === "schedules" ? "daily plan" : NOUN[page.coll]}${!page.isNew
          ? html`<small class="savestate ${dirty ? "dirty" : ""}">${dirty ? "Unsaved changes" : "No changes"}</small>` : nothing}</div>
        <button class="btn primary savebtn" ?disabled=${!!err || idle} title=${err || (idle ? "No changes to save" : "Save")} aria-label=${err ? `Save (${err})` : "Save"} @click=${() => this._saveEditor()}>Save</button>`;
    } else if (v.dashboard._gen) bar = v.dashboard._genBar();
    else if (s._settingsOpen) bar = html`${back(() => (s._settingsOpen = false))}<div class="t">Settings</div>`;
    else if (room) bar = html`${back(() => (s._roomId = undefined))}${v.rooms._roomTitle(room)}
      <button class="ib" title="Room settings" aria-label="Room settings" @click=${() => v.rooms._showRoomRow("fine")}><ha-icon icon="mdi:cog-outline"></ha-icon></button>`;
    else bar = html`${menu}<div class="t">Light Manager</div>
      <button class="ib" title="Light Manager settings" aria-label="Light Manager settings" @click=${() => { s._settingsOpen = true; window.scrollTo(0, 0); }}><ha-icon icon="mdi:cog-outline"></ha-icon></button>`;
    return html`
      <div class="appbar ${page ? "fixed" : ""}">${bar}</div>
      ${s._settingsOpen || room || v.dashboard._gen || page ? nothing : html`<nav class="navtabs">
        ${TABS.map((t) => html`<button class=${s._tab === t.id ? "sel" : ""}
            @click=${() => { s._tab = t.id; s._roomId = undefined; localStorage.setItem("lm-tab", t.id); }}>${t.label}</button>`)}
      </nav>`}
      <main class=${page ? "editpage" : ""}>
        ${s._error ? html`<div class="card error">${s._error}</div>` : nothing}
        ${!s._config ? html`<div class="muted">Loading…</div>` : page ? this._renderEditPage() : v.dashboard._gen ? v.dashboard._renderGen() : s._settingsOpen ? v.settings._renderSettings() : this._renderTab()}
      </main>
      ${s._edit && !page ? this._renderEditor() : nothing}
      ${v.scenes._applyFor ? v.scenes._renderApply() : nothing}
      ${s._sheet && s._config ? v.rooms._renderSheet() : nothing}
      ${v.rooms._guide && s._config ? v.rooms._renderGuide() : nothing}
      ${v.settings._helpOpen && s._config ? v.settings._renderHelp() : nothing}
      ${s._ask_ ? this._renderAsk() : nothing}
      ${s._toast ? html`<div class="toast"><span class="grow">${s._toast.text}</span>
        ${s._toast.undo ? html`<button class="btn small" @click=${() => this._undoToast()}>Undo</button>` : nothing}
        <button class="icon-btn" aria-label="Dismiss" title="Dismiss" @click=${() => (s._toast = undefined)}>
          <ha-icon icon="mdi:close"></ha-icon></button></div>` : nothing}
    `;
  }

  /** The toast's Undo: its own callback (false = it failed and said so), or the backend's snapshot undo. */
  async _undoToast() {
    const s = this.store;
    const u = s._toast?.undo;
    s._toast = undefined;
    const ok = typeof u === "function" ? await u() : !!(await s._ws({ type: "light_manager/undo" }, "Couldn't undo"))?.undone;
    if (ok !== false) s._showToast("Undone");
  }

  _renderTab() {
    const s = this.store;
    const [lede, more] = LEDES[s._tab];
    const head = s._tab === "rooms" && s._roomId ? nothing
      : html`<div class="lede">${lede}${more ? html`<div class="more">${more}</div>` : nothing}</div>`;
    return html`${head}${this._renderTabBody()}`;
  }

  _renderTabBody() {
    const s = this.store, v = this.views;
    switch (s._tab) {
      case "scenes": return v.scenes._renderScenes();
      case "plans": return v.plans._renderSchedules();
      case "switches": return v.controls._renderControls();
      default: {
        const r = s._roomId ? s.room(s._roomId) : undefined;
        return r ? v.rooms._renderRoomPage(r) : html`${v.rooms._renderRooms()}
          ${s.enabledRooms.length ? html`<button class="pill center" @click=${() => v.dashboard._startGen()}><ha-icon icon="mdi:view-dashboard-outline"></ha-icon>Make a dashboard</button>` : nothing}`;
      }
    }
  }

  /** Why the item being edited can't be saved yet (null when it can). */
  _editError(): string | null {
    const s = this.store, v = this.views;
    const { coll, item } = s._edit!;
    if (coll === "bindings") return v.controls._validBinding(item);
    if (coll === "schedules") return (item.name || "").trim() ? null : "Name is required";
    if (coll === "scenes") {
      const n = (item.name || "").trim().toLowerCase();
      if (!n) return "Name is required";
      if (n === "auto") return '"Auto" is reserved';
      if (s.scenes.some((sc) => sc.id !== item.id && sc.name.trim().toLowerCase() === n)) return `A scene called "${item.name.trim()}" already exists`;
    }
    return null;
  }

  _saveEditor() {
    const s = this.store, v = this.views;
    const { coll, item } = s._edit!;
    if (this._editError()) return;
    if (coll === "schedules") return v.plans._saveSchedule(item);
    if (coll === "bindings") {
      const { _device_id, ...config } = item.config || {};
      return s._save(coll, { ...item, config, name: v.controls._autoName(item) });
    }
    return s._save(coll, item);
  }

  /** Back on an editor page: ask before dropping unsaved changes; a running "Preview in" puts the room back. */
  async _leaveEditor() {
    const s = this.store;
    if (s._dirty && !(await s._ask({ title: "Discard changes?", text: `Your changes to this ${NOUN[s._edit!.coll]} haven't been saved.`, ok: "Discard", cancel: "Keep editing", danger: true }))) return;
    s._closeEditor();
  }

  /** Scene and control editors as a page: one scroll, Delete at the bottom. */
  _renderEditPage() {
    const s = this.store, v = this.views;
    const { coll, item, isNew } = s._edit!;
    const err = this._editError();
    return html`
      ${coll === "scenes" ? v.scenes._sceneEditor(item) : coll === "schedules" ? v.plans._scheduleEditor(item) : v.controls._bindingEditor(item)}
      ${s._saveError || (err && coll === "scenes" && item.name) ? html`<div class="small err" style="text-align:left">${s._saveError || err}</div>` : nothing}
      ${coll === "bindings" && !isNew && !["motion", "media"].includes(item.kind) ? html`<button class="btn" style="align-self:flex-start" title="Run the action now" @click=${() => s._run(item.rooms, item.action)}><ha-icon icon="mdi:play"></ha-icon>Run now</button>` : nothing}
      ${isNew ? nothing : html`<button class="delbtn" @click=${() => s._delete(coll, item.id, item.name)}><ha-icon icon="mdi:delete-outline"></ha-icon>Delete ${NOUN[coll]}</button>`}
      ${v.plans._period ? v.plans._renderPeriodSheet() : nothing}
      ${v.colour._colour ? v.colour._renderColourSheet() : nothing}`;
  }

  _renderEditor() {
    const s = this.store, v = this.views;
    const { coll, item, isNew } = s._edit!;
    // only rooms open as a dialog; the other editors are pages
    const body = s._editAdvanced ? v.roomEditor._roomAdvanced(item) : v.roomEditor._roomEditor(item);
    const error: string | null = item.name || (coll === "rooms" && item.area_id) ? null : "Name is required";
    const heading = s._editAdvanced ? `Advanced settings · ${s._roomName(item.id)}` : `${isNew ? "New" : "Edit"} ${NOUN[coll]}`;
    return html`<lm-dialog heading=${heading} @closed=${() => { s._editAdvanced = false; s._closeEditor(); }}>
      ${body}
      <div slot="footer" class="row grow">
        ${!isNew && !(coll === "rooms" && item.area_id) ? html`<button class="btn danger" @click=${() => s._delete(coll, item.id, item.name)}><ha-icon icon="mdi:delete-outline"></ha-icon>Delete</button>` : nothing}
        <span class="grow muted small err">${error || s._saveError || ""}</span>
        <button class="btn" @click=${() => { s._editAdvanced = false; s._closeEditor(); }}>Cancel</button>
        <button class="btn primary" ?disabled=${!!error} @click=${() => s._save(coll, item)}>Save</button>
      </div>
    </lm-dialog>`;
  }

  _renderAsk() {
    const a = this.store._ask_!;
    return html`<lm-dialog heading=${a.title} @closed=${() => a.done(false)}>
      ${a.text ? html`<div class="muted small">${a.text}</div>` : ""}
      <div slot="footer" class="row grow"><span class="grow"></span>
        <button class="btn" @click=${() => a.done(false)}>${a.cancel}</button>
        <button class="btn primary ${a.danger ? "dangerfill" : ""}" @click=${() => a.done(true)}>${a.ok}</button></div>
    </lm-dialog>`;
  }

  static styles = [shared, panelStyles];
}

if (!customElements.get("light-manager-panel")) customElements.define("light-manager-panel", LightManagerPanel);
