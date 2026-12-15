/**
 * Quick dashboard generator: pick a Light Manager card per room and the order, choose a new
 * dashboard or a new tab in an existing one, check the preview, create. Undo removes the new
 * dashboard, or puts the dashboard's previous config back (only if nobody changed it since).
 */

import { html, svg, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { startSort, keyMove, flipFrom, rectsOf } from "../sortable";
import { sceneTint, errText } from "../util";
import { reactive } from "../store";
import { View } from "./view";
import { CARD_TYPES, roomCard, evenRows, STRATEGY_TYPE, hasSectionStrategies, type CardType } from "../cardtypes";

export { CARD_TYPES, roomCard, type CardType };

/** Bulb silhouette used by the small toggle card and its previews. */
export const BULB_SVG = svg`<svg viewBox="0 0 24 24" aria-hidden="true" style="overflow:visible">
  <path class="rays" d="M12 -2.5v2.2M2.2 1.8l1.6 1.6M21.8 1.8l-1.6 1.6M-1.3 9h2.2M25.3 9h-2.2" fill="none" stroke-width="2" stroke-linecap="round"/>
  <path class="glass" d="M12 2a7 7 0 0 0-4 12.74V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.26A7 7 0 0 0 12 2z"/>
  <path class="base" d="M9 18h6v1.2a1 1 0 0 1-.6.9L13.5 21h-3l-.9-.9a1 1 0 0 1-.6-.9z"/></svg>`;

/** The bare + that opens a card's pop-up (design D, c3), for the previews. */
const PLUS_SVG = svg`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

interface Dash { id?: string; url_path: string | null; title: string; mode?: string; views?: number; auto?: boolean }

export interface GenState {
  step: 1 | 2 | 3 | 4; // 4 = done
  rooms: { id: string; type: CardType }[];
  dest: "new" | "tab";
  name: string;
  sidebar: boolean;
  tab: string;
  existing?: string | null; // url_path of the chosen dashboard ("" = default Overview)
  dashboards?: Dash[];
  takeOver?: boolean; // default dashboard is auto-generated: user agreed to take control
  busy?: boolean;
  error?: string;
  undo?: { kind: "dashboard"; id: string } | { kind: "tab"; url_path: string | null; before: any; after: any };
  open?: string;
  /** Write an automatic section (regenerated on load) instead of fixed cards. */
  automatic?: boolean;
}

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "lights";

export class DashboardView extends View {
  /** Quick dashboard generator state while it is open. */
  declare _gen?: GenState;
  /** Generator step 1: room index whose card-type sheet is open. */
  declare _genSheet?: number;

  _startGen() {
    this._gen = {
      step: 1, dest: "new", name: "Lights", sidebar: true, tab: "Lights",
      rooms: this.s.enabledRooms.filter((r) => this.s._rs(r.id)?.select_entity).map((r) => ({ id: r.id, type: "bri" as CardType })),
    };
    window.scrollTo(0, 0);
  }

  _g(p: Partial<GenState>) { this._gen = { ...this._gen!, ...p }; }

  /** App bar for the generator page. */
  _genBar() {
    const g = this._gen!;
    const titles = { 1: "Rooms and cards", 2: "Where", 3: "Check and create", 4: "Make a dashboard" };
    return html`<button class="ib" title="Back" @click=${() => (g.step > 1 && g.step < 4 ? this._g({ step: (g.step - 1) as 1 | 2, error: undefined }) : (this._gen = undefined))}>
        <ha-icon icon="mdi:arrow-left"></ha-icon></button>
      <div class="t">${titles[g.step]}</div>${g.step < 4 ? html`<span class="muted small">Step ${g.step} of 3</span>` : nothing}`;
  }

  _renderGen() {
    const g = this._gen!;
    if (g.step === 4) return this._genDone();
    const used = g.rooms.filter((r) => r.type !== "none");
    const canNext = g.step === 1 ? used.length > 0
      : g.step === 2 ? (g.dest === "new" ? !!g.name.trim() : g.existing !== undefined && !!g.tab.trim() && (!this._genDash()?.auto || !!g.takeOver)) : !g.busy;
    return html`
      <div class="gsteps">${[1, 2, 3].map((s) => html`<span class=${s <= g.step ? "on" : ""}></span>`)}</div>
      ${g.step === 1 ? this._genRooms() : g.step === 2 ? this._genWhere() : this._genCheck()}
      ${g.error ? html`<div class="hint row"><ha-icon icon="mdi:alert-outline"></ha-icon><span class="grow small">${g.error}</span></div>` : nothing}
      <div class="row" style="margin-top:8px">
        <button class="btn" @click=${() => (g.step === 1 ? (this._gen = undefined) : this._g({ step: (g.step - 1) as 1 | 2, error: undefined }))}>${g.step === 1 ? "Cancel" : "Back"}</button>
        <span class="grow"></span>
        <button class="btn primary" ?disabled=${!canNext} @click=${() => (g.step === 3 ? this._genCreate() : this._genNext())}>${g.step === 3 ? (g.busy ? "Creating…" : "Create") : "Next"}</button>
      </div>
      ${this._genSheet !== undefined ? this._genTypeSheet() : nothing}`;
  }

  async _genNext() {
    const g = this._gen!;
    if (g.step === 1) {
      this._g({ step: 2 });
      if (!g.dashboards) this._loadDashboards();
    } else this._g({ step: 3 });
  }

  /** Storage dashboards plus the default Overview; marks YAML ones and an auto-generated Overview. */
  async _loadDashboards() {
    try {
      const list: any[] = await this.hass.callWS({ type: "lovelace/dashboards/list" });
      const dashes: Dash[] = [{ url_path: null, title: "Overview", mode: "storage" },
        ...list.map((d) => ({ id: d.id, url_path: d.url_path, title: d.title || d.url_path, mode: d.mode }))];
      await Promise.all(dashes.filter((d) => d.mode !== "yaml").map(async (d) => {
        try {
          const cfg = await this.hass.callWS({ type: "lovelace/config", url_path: d.url_path });
          d.views = cfg?.views?.length ?? 0;
        } catch (e: any) {
          if (e?.code === "config_not_found") d.auto = true;
          else d.mode = d.mode || "unknown";
        }
      }));
      this._g({ dashboards: dashes });
    } catch (e: any) {
      this._g({ dashboards: [], error: `Couldn't list dashboards: ${errText(e)}` });
    }
  }

  _genDash(): Dash | undefined {
    const g = this._gen!;
    return g.dashboards?.find((d) => (d.url_path ?? "") === (g.existing ?? "\u0000"));
  }

  /** Step 1: one pill per room with a drag handle and a card type. */
  _genRooms() {
    const g = this._gen!;
    return html`
      <div class="muted small" style="padding:0 4px">Pick a card for each room and drag ☰ to set the order.</div>
      <div class="sect">Set all</div>
      <div class="chips">${CARD_TYPES.filter((t) => t.id !== "none").map((t) => html`<button class="setall"
        @click=${() => this._g({ rooms: this._gen!.rooms.map((r) => ({ ...r, type: t.id })) })}>${this._genThumb(t.id, "#ffb469")}${t.short}</button>`)}</div>
      <div class="sect">Rooms (top to bottom)</div>
      <div class="genlist">${repeat(g.rooms, (r) => r.id, (r, i) => {
        const st = this.s._rs(r.id);
        return html`<div class="roomrow ${r.type === "none" ? "out" : ""}" data-key=${r.id}
          style="--sc:${sceneTint(this.s.scene(st?.current_scene_id))}">
          <button class="handle" aria-label="Move ${this.s._roomName(r.id)} (drag, or arrow keys)"
            @keydown=${(e: KeyboardEvent) => this._genKeyMove(e, r.id)}
            @pointerdown=${(e: PointerEvent) => startSort(e, { onDrop: (order) => this._genOrder(order) })}><ha-icon icon="mdi:drag"></ha-icon></button>
          <div class="txt"><div class="name">${this.s._roomName(r.id)}</div></div>
          <button class="typebtn" aria-label="Card for ${this.s._roomName(r.id)}: ${CARD_TYPES.find((t) => t.id === r.type)!.label}" @click=${() => (this._genSheet = i)}>
            ${this._genThumb(r.type, sceneTint(this.s.scene(st?.current_scene_id)))}<span>${CARD_TYPES.find((t) => t.id === r.type)!.short}</span><ha-icon icon="mdi:chevron-down"></ha-icon></button>
        </div>`;
      })}</div>
      ${!g.rooms.length ? html`<div class="muted small">Set up a room first.</div>` : nothing}
      ${hasSectionStrategies(this.hass.config?.version) ? html`<div class="sect">Cards</div>
        <button class="choice ${!g.automatic ? "on" : ""}" @click=${() => this._g({ automatic: false })}><span class="rdot"></span>
          <span><b>Fixed cards</b><div class="muted small">Edit them one by one in the dashboard editor later</div></span></button>
        <button class="choice ${g.automatic ? "on" : ""}" data-automatic @click=${() => this._g({ automatic: true })}><span class="rdot"></span>
          <span><b>Add as an automatic section</b><div class="muted small">Updates by itself when you add or change rooms; new rooms get a room button</div></span></button>` : nothing}`;
  }

  /** Commit a new room order from a drag or arrow keys. */
  _genOrder(order: string[]) {
    const byId = new Map(this._gen!.rooms.map((r) => [r.id, r]));
    this._g({ rooms: order.map((id) => byId.get(id)!).filter(Boolean) });
  }

  async _genKeyMove(e: KeyboardEvent, id: string) {
    const order = keyMove(e, this._gen!.rooms.map((r) => r.id), id);
    if (!order) return;
    const list = this.s.host.renderRoot.querySelector(".genlist")!;
    const before = rectsOf(list);
    this._genOrder(order);
    await this.s.host.updateComplete;
    flipFrom(list, before);
    list.querySelector<HTMLElement>(`[data-key="${id}"] .handle`)?.focus();
  }

  /** Step 2: new dashboard, or a new tab in an existing one. */
  _genWhere() {
    const g = this._gen!;
    const dash = this._genDash();
    return html`
      <button class="choice ${g.dest === "new" ? "on" : ""}" @click=${() => this._g({ dest: "new", error: undefined })}><span class="rdot"></span>
        <span><b>New dashboard</b><div class="muted small">Gets its own place in the sidebar</div></span></button>
      ${g.dest === "new" ? html`<label class="field">Name<input class="fieldbig" type="text" .value=${g.name} @input=${(e: any) => this._g({ name: e.target.value })} /></label>
        <div class="glist"><div class="rowi"><div class="txt"><div class="name">Show in sidebar</div></div>
          <button class="sw" aria-pressed=${g.sidebar ? "true" : "false"} aria-label="Show in sidebar" @click=${() => this._g({ sidebar: !g.sidebar })}><span></span></button></div></div>` : nothing}
      <button class="choice ${g.dest === "tab" ? "on" : ""}" @click=${() => this._g({ dest: "tab", error: undefined })}><span class="rdot"></span>
        <span><b>New tab in an existing dashboard</b><div class="muted small">Your other tabs stay exactly as they are</div></span></button>
      ${g.dest === "tab" ? html`
        ${!g.dashboards ? html`<div class="muted small">Loading dashboards…</div>` : html`<div class="glist">${g.dashboards.map((d) => {
          const yaml = d.mode === "yaml" || d.mode === "unknown";
          const sel = (d.url_path ?? "") === (g.existing ?? "\u0000");
          return html`<button class="rowi ${sel ? "selrow" : ""}" ?disabled=${yaml} @click=${() => this._g({ existing: d.url_path ?? "", takeOver: false })}>
            <div class="txt"><div class="name">${d.title}</div><div class="sub">${yaml ? (d.mode === "yaml" ? "Edited in YAML, can't add a tab" : "Couldn't read this dashboard")
              : d.auto ? "Made automatically by Home Assistant" : `${d.views ?? 0} tab${d.views === 1 ? "" : "s"}`}</div></div>
            ${sel ? html`<ha-icon icon="mdi:check"></ha-icon>` : nothing}</button>`;
        })}</div>`}
        ${dash?.auto ? html`<div class="confirm"><div class="name" style="white-space:normal">Take control of ${dash.title}?</div>
          <div class="sub">This dashboard is still made automatically. Adding a tab saves it as your own, so new devices are no longer added to it by themselves. Undo puts it back.</div>
          <label class="row small"><input type="checkbox" .checked=${!!g.takeOver} @change=${(e: any) => this._g({ takeOver: e.target.checked })} />Yes, take control</label></div>` : nothing}
        <label class="field">Tab name<input class="fieldbig" type="text" .value=${g.tab} @input=${(e: any) => this._g({ tab: e.target.value })} /></label>` : nothing}`;
  }

  _genDestText(): string {
    const g = this._gen!;
    return g.dest === "new" ? `New dashboard "${g.name.trim()}"` : `"${g.tab.trim()}" tab in ${this._genDash()?.title || "?"}`;
  }

  /** Step 3: summary and a mini preview of the grid. */
  _genCheck() {
    const g = this._gen!;
    const used = g.rooms.filter((r) => r.type !== "none");
    return html`
      <div class="glist">
        <div class="rowi"><div class="txt"><div class="name">Where</div><div class="sub">${this._genDestText()}</div></div></div>
        <div class="rowi"><div class="txt"><div class="name">Cards</div><div class="sub" style="white-space:normal">${used.length} room${used.length === 1 ? "" : "s"}: ${used.map((r) => this.s._roomName(r.id)).join(", ")}</div></div></div>
        <div class="rowi"><div class="txt"><div class="name">Layout</div><div class="sub">${g.automatic ? "Sections view, one automatic section called Lights" : "Sections view, one section called Lights"}</div></div></div>
      </div>
      <div class="sect">Preview</div>
      <div class="dgrid">${used.map((r) => this._genMini(r.id, r.type))}</div>
      <div class="muted small" style="padding:0 4px">Nothing else on your dashboards is changed. You can undo straight after.</div>`;
  }

  /** Small thumbnail: the card's footprint on a 12-column row, tinted with the room colour. */
  _genThumb(type: CardType, colour: string) {
    if (type === "none") return html`<span class="thumb none">—</span>`;
    const n = 12 / CARD_TYPES.find((t) => t.id === type)!.cols;
    return html`<span class="thumb">${Array.from({ length: n }, (_, i) => html`<i style="width:${100 / n}%;background:${i === 0 ? `color-mix(in srgb, ${colour} 70%, var(--a-offBg))` : "var(--a-offBg)"}"></i>`)}</span>`;
  }

  /** Preview of one card type for a room at its real width on a 12-column stage; dashed ghosts mark neighbour slots. */
  _genPreview(type: CardType, roomId: string) {
    const st = this.s._rs(roomId);
    const cur = this.s.scene(st?.current_scene_id);
    const sc = `--sc:${sceneTint(cur)}`;
    const name = this.s._roomName(roomId);
    const ic = this._genIcon(roomId);
    const scene = cur?.name || "Bright";
    const sub = `${scene} · 60%`;
    const favs = (st?.favourites || []).map((id) => this.s.scene(id)).filter(Boolean).slice(0, 3) as any[];
    const chips = (n: number) => html`<i class="sel">Auto</i>${favs.slice(0, n).map((f) => html`<i style="--o:${sceneTint(f)}">${f.name}</i>`)}`;
    const ghosts = (n: number, span: number) => Array.from({ length: n }, () => html`<span class="ghost" style="grid-column:span ${span}"></span>`);
    // design D (c3): the room icon toggles (filled when on), a bare + after a divider opens the pop-up
    const icon = html`<span class="b"><ha-icon icon=${ic}></ha-icon></span>`;
    const plus = html`<span class="pl">${PLUS_SVG}</span>`;
    switch (type) {
      case "bri": return html`<div class="pc bri" style="grid-column:span 12;${sc}"><span class="fill"></span>${icon}<span class="tx"><div class="n">${name}</div><div class="sub">${sub}</div></span>${plus}</div>`;
      case "room": return html`<div class="pc on" style="grid-column:span 6;${sc}">${icon}<span class="tx"><div class="n">${name}</div><div class="sub">${sub}</div></span>${plus}</div>${ghosts(1, 6)}`;
      case "tog": return html`<div class="pc on tog" style="grid-column:span 3;${sc}"><span class="bulbmini">${BULB_SVG}</span><span class="n">${name}</span><span class="st">On</span></div>${ghosts(3, 3)}`;
      case "itog": return html`<div class="pc on tog" style="grid-column:span 3;${sc}" title=${name}><ha-icon class="ri" icon=${ic}></ha-icon></div>${ghosts(3, 3)}`;
      case "hue": return html`<div class="pc on hue" style="grid-column:span 12;${sc}"><div class="r">${icon}<span class="tx"><div class="n">${name}</div><div class="sub">Auto · ${scene}</div></span>${plus}</div>
        <div class="cs">${chips(3)}</div><div class="bar2"><span>Brightness 60%</span></div></div>`;
      case "huec": return html`<div class="pc on" style="grid-column:span 12;${sc}">${icon}<span class="tx" style="flex:none;width:70px"><div class="n">${name}</div><div class="sub">${scene}</div></span><div class="cs" style="flex:1;min-width:0">${chips(2)}</div>${plus}</div>`;
      case "scenes": {
        const btns = [html`<i class="sel"><b class="cal"></b>Auto</i>`, ...favs.slice(0, 5).map((f) => html`<i style="--o:${sceneTint(f)}">${f.name}</i>`)];
        return html`<div class="pc on scenes" style="grid-column:span 12;${sc}">
          <div class="pc bri inner"><span class="fill"></span>${icon}<span class="tx"><div class="n">${name}</div><div class="sub">${sub}</div></span>${plus}</div>
          <div class="sbg">${btns}</div>${favs.length > 5 ? html`<div class="pdots"><i class="on"></i><i></i></div>` : nothing}</div>`;
      }
      default: return html`<div class="leave">Not on the dashboard</div>`;
    }
  }

  /** "Card for <room>" sheet: one option per card type with a preview; picking one closes it. */
  _genTypeSheet() {
    const i = this._genSheet!;
    const r = this._gen!.rooms[i];
    if (!r) return nothing;
    const close = () => (this._genSheet = undefined);
    return html`<lm-dialog heading="Card for ${this.s._roomName(r.id)}" @closed=${close}>
      ${CARD_TYPES.map((t) => html`<button class="opt ${t.id === r.type ? "sel" : ""}" aria-pressed=${t.id === r.type ? "true" : "false"}
          @click=${() => { this._g({ rooms: this._gen!.rooms.map((x, j) => (j === i ? { ...x, type: t.id } : x)) }); close(); }}>
        <span class="top"><span class="radio"></span><b>${t.label}</b><small>${t.size}</small></span>
        <span class="stage">${this._genPreview(t.id, r.id)}</span><span class="why">${t.why}</span></button>`)}
    </lm-dialog>`;
  }

  /** The room's icon, as the cards show it (`room_icon`). */
  _genIcon(id: string) {
    const r = this.s.room(id);
    return r ? this.s._roomIcon(r) : "mdi:sofa-outline";
  }

  _genMini(id: string, type: CardType) {
    const st = this.s._rs(id);
    const cols = CARD_TYPES.find((t) => t.id === type)!.cols;
    const style = `grid-column:span ${cols};--sc:${sceneTint(this.s.scene(st?.current_scene_id))}`;
    const n = html`<span class="n">${this.s._roomName(id)}</span>`;
    switch (type) {
      case "bri": return html`<div class="mc bri" style=${style}><span class="fill"></span><span class="b"></span>${n}<span class="pl">${PLUS_SVG}</span></div>`;
      case "room": return html`<div class="mc on" style=${style}><span class="b"></span>${n}<span class="pl">${PLUS_SVG}</span></div>`;
      case "tog": return html`<div class="mc on tog" style=${style}><span class="bulbmini">${BULB_SVG}</span><span class="n" style="font-size:10px">${this.s._roomName(id)}</span></div>`;
      case "itog": return html`<div class="mc on tog" style=${style} title=${this.s._roomName(id)}><ha-icon class="ri" icon=${this._genIcon(id)}></ha-icon></div>`;
      case "hue": return html`<div class="mc on hue" style=${style}><div class="r"><span class="b"></span>${n}<span class="pl">${PLUS_SVG}</span></div><div class="cs"><i></i><i></i><i></i><i></i></div><div class="bar"></div></div>`;
      case "huec": return html`<div class="mc on" style=${style}><span class="b"></span><span class="n" style="flex:none;width:56px">${this.s._roomName(id)}</span><span class="cs" style="flex:1"><i></i><i></i><i></i></span><span class="pl">${PLUS_SVG}</span></div>`;
      case "scenes": return html`<div class="mc on hue" style=${style}><div class="r"><span class="b"></span>${n}<span class="pl">${PLUS_SVG}</span></div><div class="cs"><i></i><i></i><i></i></div><div class="cs"><i></i><i></i><i></i></div></div>`;
      default: return nothing;
    }
  }

  /** The generated view: one sections view with a "Lights" heading and the cards in order. */
  _genView(title: string, path: string) {
    const g = this._gen!;
    if (g.automatic) {
      // the "Light Manager rooms" automatic section, with the order and card styles picked here
      const strategy = { type: STRATEGY_TYPE, title: "Lights", card: "room", rooms: g.rooms.map((r) => ({ room: r.id, card: r.type })) };
      return { title, path, type: "sections", max_columns: 4, sections: [{ strategy }] };
    }
    const cards = evenRows(g.rooms.filter((r) => r.type !== "none")
      .map((r) => roomCard(this.s._rs(r.id)!.select_entity!, r.type)).filter(Boolean) as Record<string, any>[]);
    return { title, path, type: "sections", max_columns: 4, sections: [{ type: "grid", cards: [{ type: "heading", heading: "Lights" }, ...cards] }] };
  }

  async _genCreate() {
    const g = this._gen!;
    this._g({ busy: true, error: undefined });
    try {
      if (g.dest === "new") {
        const list: any[] = await this.hass.callWS({ type: "lovelace/dashboards/list" });
        const taken = new Set([...list.map((d) => d.url_path), "lovelace", "config", "energy", "map", "logbook", "history"]);
        const base = `lights-${slug(g.name)}`.replace(/^lights-lights$/, "lights-dashboard");
        let url = base;
        for (let i = 2; taken.has(url); i++) url = `${base}-${i}`;
        const created = await this.hass.callWS({
          type: "lovelace/dashboards/create", url_path: url, title: g.name.trim(), icon: "mdi:lightbulb-group",
          show_in_sidebar: g.sidebar, require_admin: false, mode: "storage",
        });
        await this.hass.callWS({ type: "lovelace/config/save", url_path: url, config: { views: [this._genView(g.tab.trim() || "Lights", "lights")] } });
        this._g({ busy: false, step: 4, undo: { kind: "dashboard", id: created.id }, open: `/${url}/lights` });
      } else {
        const url = g.existing || null;
        let before: any = null;
        try { before = await this.hass.callWS({ type: "lovelace/config", url_path: url }); } catch (e: any) { if (e?.code !== "config_not_found") throw e; }
        const views: any[] = before?.views ? [...before.views] : [];
        const paths = new Set(views.map((v) => v.path));
        const base = slug(g.tab);
        let path = base;
        for (let i = 2; paths.has(path); i++) path = `${base}-${i}`;
        const after = { ...(before || {}), views: [...views, this._genView(g.tab.trim(), path)] };
        await this.hass.callWS({ type: "lovelace/config/save", url_path: url, config: after });
        this._g({ busy: false, step: 4, undo: { kind: "tab", url_path: url, before, after }, open: `/${url || "lovelace"}/${path}` });
      }
    } catch (e: any) {
      this._g({ busy: false, error: `Couldn't create it: ${errText(e)}` });
    }
  }

  async _genUndo() {
    const u = this._gen?.undo;
    if (!u) return;
    try {
      if (u.kind === "dashboard") await this.hass.callWS({ type: "lovelace/dashboards/delete", dashboard_id: u.id });
      else {
        const now = await this.hass.callWS({ type: "lovelace/config", url_path: u.url_path });
        if (JSON.stringify(now) !== JSON.stringify(u.after)) {
          this._g({ error: "The dashboard was changed after this, so it wasn't undone. Remove the tab in the dashboard editor instead." });
          return;
        }
        if (u.before) await this.hass.callWS({ type: "lovelace/config/save", url_path: u.url_path, config: u.before });
        else await this.hass.callWS({ type: "lovelace/config/delete", url_path: u.url_path });
      }
      this._gen = undefined;
      this.s._showToast("Dashboard change undone");
    } catch (e: any) {
      this._g({ error: `Undo failed: ${errText(e)}` });
    }
  }

  _genDone() {
    const g = this._gen!;
    const n = g.rooms.filter((r) => r.type !== "none").length;
    return html`<div class="gdone">
      <div class="okbadge"><ha-icon icon="mdi:check"></ha-icon></div>
      <h2>Dashboard ready</h2>
      <div class="muted small">${this._genDestText()} was created with ${n} card${n === 1 ? "" : "s"}.</div>
      ${g.error ? html`<div class="hint row"><span class="grow small">${g.error}</span></div>` : nothing}
      <div class="row"><button class="btn" @click=${() => this._genUndo()}>Undo</button>
        <button class="btn primary" @click=${() => { const to = g.open!; this._gen = undefined;
          history.pushState(null, "", to); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }}>Open it</button></div>
      <button class="linkbtn small" @click=${() => (this._gen = undefined)}>Back to Light Manager</button>
    </div>`;
  }
}

reactive(DashboardView, ["_gen", "_genSheet"]);
