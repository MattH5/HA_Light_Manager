/**
 * Rooms: the home screen (hints, room cards, unmanaged areas), the room page with its inline
 * settings, plan suggestions, devices found in an area, and the room setup guide.
 */

import { html, nothing } from "lit";
import type { Binding, ExternalScene, Period, Room, Scene, Schedule } from "../types";
import { uid, clone, hasMotion, friendly, fmtTime, sceneTint, sceneGradient, sceneDot } from "../util";
import { tintVars } from "../look";
import { bindDrag } from "../drag";
import { adjText } from "./room-editor";
import { repeat } from "lit/directives/repeat.js";
import { startSort, keyMove, flipFrom, rectsOf } from "../sortable";
import { reactive } from "../store";
import { View } from "./view";

export class RoomsView extends View {
  /** Open row in the room page's settings list. */
  declare _roomRow?: string;
  /** The room setup guide while it is open. */
  declare _guide?: { roomId: string; step: number; exclude: string[]; plan: string; picked: number[] };
  /** The Auto sheet's tab (daily plan or default scene) while it's open. */
  declare _autoMode?: "plan" | "scene";
  declare _showUnmanaged?: boolean;
  declare _allHints?: boolean;
  declare _renaming?: boolean;
  /** The "From Hue and Home Assistant" section of a room's scene list. */
  declare _extList?: { room: string; items?: ExternalScene[]; open: boolean; q: string };
  /** Open the "From Hue and Home Assistant" section when this room's scene list next loads. */
  _extOpen?: string;

  /** The guide lists any entity, so every new hass re-renders while it is open. */
  liveHass() { return !!this._guide; }

  _openRoom(id: string) { this.s._roomId = id; this.s._tab = "rooms"; this._roomRow = undefined; window.scrollTo(0, 0); }

  /** Open a room's page with its scene list, the Hue and HA section unfolded (from the scene editor's note). */
  _openRoomScenes(id: string) {
    this._extList = undefined; this._extOpen = id; this._openRoom(id); this.s._sheet = { kind: "scenes", roomId: id };
  }

  _nextChange(roomId: string): string {
    const sched = this.s._schedFor(roomId);
    if (!sched) return "";
    const st = this.s._config!.status.schedules[sched.id];
    if (!st?.next_change) return "";
    const minutes = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
    const nm = minutes(st.next_change);
    const next = sched.periods.find((p) => this.v.plans._periodMinutes(p, sched.id) === nm);
    const name = this.s.scene(next?.scene_id)?.name;
    return name ? `${name} at ${fmtTime(st.next_change)}` : `change at ${fmtTime(st.next_change)}`;
  }

  _stateLine(r: Room): string {
    const st = this.s._rs(r.id);
    const lights = st?.lights || [];
    const on = lights.filter((e) => this.hass.states[e]?.state === "on").length;
    const cur = this.s.scene(st?.current_scene_id);
    if (!this._roomOn(r.id)) {
      const next = this._nextChange(r.id);
      return `Off${next ? ` · next: ${next}` : ""}`;
    }
    return `${cur ? cur.name : "On"}${st.override_scene_id ? ` (${this.s._holdLabel(st)})` : ""} · ${on} of ${lights.length} on`;
  }

  _nowAndNext(r: Room): string {
    const st = this.s._rs(r.id);
    const cur = this.s.scene(st?.current_scene_id);
    const sched = this.s._schedFor(r.id);
    const next = this._nextChange(r.id);
    if (!cur) return sched ? `Nothing scheduled right now${next ? ` · next ${next}` : ""}` : "No daily plan — lights stay as you set them";
    const source = st?.override_scene_id ? this.s._holdLabel(st) : `from ${sched?.name || "plan"}`;
    return `${cur.name} · ${source}${next && !st?.override_scene_id ? ` · next ${next}` : ""}`;
  }

  // ---- hints
  /** Things that need attention (no plan, offline lights, outside changes, missing devices); dismissals are per browser. */
  _hints(): { key: string; icon: string; text: string; action?: [string, () => void] }[] {
    const out: { key: string; icon: string; text: string; action?: [string, () => void] }[] = [];
    for (const r of this.s.enabledRooms) {
      const st = this.s._rs(r.id);
      if (!this.s._schedFor(r.id) && !this.s._defaultFor(r.id)) {
        const sug = this._suggestedPlan(r);
        out.push({ key: `noplan:${r.id}`, icon: "mdi:calendar-alert", text: `${this.s._roomName(r.id)} has no daily plan, so it won't change by itself.`,
          action: sug ? [`Use ${sug.name}`, () => this._joinPlan(r.id, sug.id)] : ["Add plan", () => this._openRoom(r.id)] });
      }
      const offline = (st?.lights || []).filter((e) => this.hass.states[e]?.state === "unavailable");
      if (offline.length) out.push({ key: `offline:${offline.join()}`, icon: "mdi:lan-disconnect", text: `${offline.map((e) => friendly(this.hass, e)).join(", ")} ${offline.length > 1 ? "are" : "is"} offline — check power or Wi-Fi.` });
      if (st?.external.length) {
        const who = st.external.map((e) => friendly(this.hass, e)).join(", ");
        out.push({ key: `ext:${r.id}:${st.external.join()}`, icon: "mdi:hand-back-right-outline",
          text: `${who} in ${this.s._roomName(r.id)} ${st.external.length > 1 ? "were" : "was"} changed outside Light Manager.`,
          action: ["Take back", () => this.s._run([r.id], { type: "auto" })] });
      }
    }
    for (const b of this.s.bindings.filter((x) => x.enabled !== false)) {
      const c = b.config || {};
      const missing = (b.kind === "device" && c.trigger?.device_id && !this.hass.devices?.[c.trigger.device_id])
        || ((b.kind === "event" || b.kind === "state" || b.kind === "media") && c.entity_id && !this.hass.states[c.entity_id])
        || (b.kind === "motion" && (c.entities || []).some((e: string) => !this.hass.states[e]));
      if (missing) out.push({ key: `missing:${b.id}`, icon: "mdi:help-circle-outline", text: `"${b.name}" uses a device that no longer exists.`, action: ["Fix", () => this.s._open("bindings", b)] });
      else if (this.s._bindingLostScene(b)) out.push({ key: `lostscene:${b.id}`, icon: "mdi:help-circle-outline", text: `"${b.name}" uses a scene that no longer exists.`, action: ["Fix", () => this.s._open("bindings", b)] });
    }
    const dismissed = this._dismissed();
    return out.filter((h) => !dismissed.includes(h.key));
  }

  _dismissed(): string[] { try { return JSON.parse(localStorage.getItem("lm-hints") || "[]"); } catch { return []; } }

  _dismiss(key: string) {
    try { localStorage.setItem("lm-hints", JSON.stringify([...this._dismissed(), key].slice(-100))); } catch { /* ignore */ }
    this.requestUpdate();
  }


  /** u1: rooms that are on first, each group in the usual order. */
  _roomsOnFirst(): Room[] {
    const on = this.s.enabledRooms.filter((r) => this._roomOn(r.id));
    return [...on, ...this.s.enabledRooms.filter((r) => !on.includes(r))];
  }

  /** Rooms home: hints, one room button with brightness per room, and "Set up more rooms". */
  _renderRooms() {
    const disabled = this.s.rooms.filter((r) => !this.s._rs(r.id)?.enabled)
      .sort((a, b) => this.s._roomName(a.id).localeCompare(this.s._roomName(b.id)));
    const hints = this._hints();
    const showAll = this._showUnmanaged || !this.s.enabledRooms.length;
    return html`
      ${hints.length ? html`${hints.slice(0, this._allHints ? 20 : 2).map((h) => html`<div class="hint row">
        <ha-icon icon=${h.icon}></ha-icon><span class="grow small">${h.text}</span>
        ${h.action ? html`<button class="btn small" @click=${h.action[1]}>${h.action[0]}</button>` : nothing}
        <button class="icon-btn" title="Dismiss" @click=${() => this._dismiss(h.key)}><ha-icon icon="mdi:close"></ha-icon></button>
      </div>`)}
        ${hints.length > 2 ? html`<button class="linkbtn small" @click=${() => (this._allHints = !this._allHints)}>${this._allHints ? "Show fewer" : `Show ${hints.length - 2} more`}</button>` : nothing}` : nothing}
      ${this.s.enabledRooms.length === 0 ? html`<div class="empty welcome">
          <ha-icon icon="mdi:lightbulb-group-outline"></ha-icon>
          <h2>Let's set up your first room</h2>
          <p>Light Manager uses your Home Assistant areas. Pick a room below and it will be working in about a minute.</p>
          <button class="btn" style="margin-top:12px" @click=${() => this.v.settings._openHelp()}><ha-icon icon="mdi:help-circle-outline"></ha-icon>Getting started</button>
        </div>` : nothing}
      ${this.s.enabledRooms.length ? html`<div class="roomlist">${this._roomsOnFirst().map((r) => this._roomPill(r))}</div>` : nothing}
      ${disabled.length ? html`
        <button class="pill center" @click=${() => (this._showUnmanaged = !this._showUnmanaged)}>
          <ha-icon icon=${showAll ? "mdi:chevron-up" : "mdi:plus"}></ha-icon>
          ${this.s.enabledRooms.length ? `Set up more rooms (${disabled.length})` : `Your areas (${disabled.length})`}</button>
        ${showAll ? html`<div class="glist">${disabled.map((r) => {
          const st = this.s._rs(r.id);
          return html`<div class="rowi">
            <span class="ic"><ha-icon icon=${this.s._roomIcon(r)}></ha-icon></span>
            <div class="txt"><div class="name">${this.s._roomName(r.id)}${r.area_missing ? html` <span class="chip warn">area deleted</span>` : nothing}</div>
              <div class="sub">${st?.lights.length || 0} light${st?.lights.length === 1 ? "" : "s"}</div></div>
            <button class="btn small primary" ?disabled=${!st?.lights.length} @click=${() => this._startGuide(r)}>Set up</button>
          </div>`;
        })}
          <div class="rowi"><span class="ic"><ha-icon icon="mdi:shape-rectangle-plus"></ha-icon></span><div class="txt"><div class="sub">A room that isn't an HA area</div></div>
            <button class="btn small" @click=${() => this.s._open("rooms", { name: "", lights: [], exclude: [], relays: [], enabled: true, adjust_day: 0, adjust_night: 0 }, true)}>Custom room</button></div>
        </div>` : nothing}` : nothing}`;
  }

  /** "Found 1 switch" / "Found 2 switches", counting a multi-gang switch once. */
  _foundSwitches(c: { entity_id: string; device_id?: string }[]): string {
    const n = new Set(c.map((x) => x.device_id || x.entity_id)).size;
    return `Found ${n} switch${n === 1 ? "" : "es"}`;
  }

  /** On, and not on its way off: Off shows as soon as the lights report off or 0% (the status follows a moment later). */
  _roomOn(roomId: string): boolean {
    const st = this.s._rs(roomId);
    if (!st?.on) return false;
    const lights = (st.lights || []).filter((e) => e.startsWith("light."));
    return !lights.length || lights.some((e) => { const s = this.hass.states[e]; return s?.state === "on" && (s.attributes.brightness == null || s.attributes.brightness > 0); });
  }

  _roomLevel(roomId: string): number {
    const on = (this.s._rs(roomId)?.lights || []).filter((e) => e.startsWith("light.")).map((e) => this.hass.states[e]).filter((s) => s?.state === "on");
    if (!on.length) return 0;
    return Math.max(1, Math.round(on.reduce((t, s) => t + (s.attributes.brightness ?? 255), 0) / on.length / 2.55));
  }

  _setRoomLevel(roomId: string, pct: number) {
    this.s._run([roomId], { type: "brightness", level: pct }); // Light Manager's own change, never an "outside" one
  }

  /** Sideways-drag binding for every [data-room-level] element (room pills and the room page bar). */
  _bindLevels() {
    this.s.host.renderRoot.querySelectorAll<HTMLElement>("[data-room-level]").forEach((el) => {
      const id = el.dataset.roomLevel!;
      bindDrag(el, {
        label: `${this.s._roomName(id)} brightness`,
        value: () => this._roomLevel(id) || 60,
        preview: (v) => { const t = el.querySelector("[data-pct]"); if (t) t.textContent = `${v}%`; el.classList.remove("is-off"); },
        reset: () => { const on = this._roomOn(id), t = el.querySelector("[data-pct]"); el.classList.toggle("is-off", !on);
          if (t) t.textContent = on ? `${this._roomLevel(id)}%` : "Off · drag to turn on"; },
        commit: (v) => this._setRoomLevel(id, v),
      });
    });
  }

  updated() {
    this._bindLevels();
    this.v.scenes._bindSceneSliders();
  }

  /** A room's scene list is opening: start loading its Hue and HA scenes (shown when they arrive). */
  willUpdate() {
    const room = this.s._sheet?.kind === "scenes" || this.s._sheet?.kind === "plan" ? this.s._sheet.roomId
      : this._guide?.step === 1 ? this._guide.roomId : undefined;
    if (!room || this._extList?.room === room) return;
    this._extList = { room, open: this._extOpen === room, q: "" };
    this._extOpen = undefined;
    this.hass.callWS({ type: "light_manager/external_scenes", room_id: room })
      .then((items: any) => { if (this._extList?.room === room) this._extList = { ...this._extList, items }; })
      .catch(() => undefined); // the section just stays hidden
  }

  /** "Study & office · next Golden hour 16:50" (or "No daily plan"). */
  _planLine(roomId: string): string {
    const sched = this.s._schedFor(roomId);
    const def = this.s._defaultFor(roomId);
    if (!sched) return def ? `Default scene · ${def.name}` : "No daily plan";
    const next = this._nextChange(roomId).replace(" at ", " ");
    return next ? `${sched.name} · next ${next}` : sched.name;
  }

  /**
   * Room button with brightness (design A): drag sideways to dim; the icon is a plain picture;
   * palette (scenes), cog (room page) and power buttons on the right. A plain tap on the pill opens the room page.
   */
  _roomPill(r: Room) {
    const st = this.s._rs(r.id);
    const cur = this.s.scene(st?.current_scene_id);
    const lvl = this._roomLevel(r.id);
    const on = this._roomOn(r.id);
    const btn = (icon: string, label: string, fn: () => void, cls = "act") => html`<button class=${cls} aria-label=${label} title=${label}
      @click=${(e: Event) => { e.stopPropagation(); fn(); }}><ha-icon icon=${icon}></ha-icon></button>`;
    // u1: the "on" look comes from the scene's dot colour: tinted row, filled icon, solid power button
    return html`<div class="pill tall drag roompill ontint ${on ? "" : "is-off"}" data-room-level=${r.id} style="--sc:${sceneTint(cur)};${tintVars(sceneDot(cur))}" @click=${() => this._openRoom(r.id)}>
      <span class="fill"></span>
      <span class="badge lit"><ha-icon icon=${this.s._roomIcon(r)}></ha-icon></span>
      <div class="txt">
        <div class="name">${this.s._roomName(r.id)}${st?.external.length ? html` <ha-icon icon="mdi:hand-back-right-outline" class="i16"></ha-icon>` : nothing}</div>
        <div class="sub">${on ? html`${cur?.name || "On"} · <span data-pct .textContent=${`${lvl}%`}></span>` : "Off"}</div>
        <div class="sub planline">${this._planLine(r.id)}</div>
      </div>
      ${btn("mdi:palette", "Scenes", () => (this.s._sheet = { kind: "scenes", roomId: r.id }))}
      ${btn("mdi:cog", "Room settings", () => this._openRoom(r.id))}
      ${btn("mdi:power", on ? "Turn off" : "Turn on", () => this.s._run([r.id], { type: "toggle" }), "pwr")}
    </div>`;
  }

  /** App bar title on the room page: tap to rename. */
  _roomTitle(r: Room) {
    if (this._renaming) return html`<input class="rename grow" type="text" .value=${this.s._roomName(r.id)}
      @keydown=${(e: any) => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") this._renaming = false; }}
      @blur=${(e: any) => { this._renaming = false; const v = e.target.value.trim(); const area = this.hass.areas?.[r.area_id || ""]?.name;
        if (v && v !== this.s._roomName(r.id)) this._saveRoomNow(r, { name: v === area ? "" : v }, "Name"); }} />`;
    return html`<div class="t editable" title="Tap to rename" @click=${() => (this._renaming = true)}>${this.s._roomName(r.id)}</div>`;
  }

  /** Open one row of the room settings list and scroll to it. */
  _showRoomRow(id: string) {
    this._roomRow = id;
    if (id === "conflicts" && this.s._roomId && !this.s._conflicts?.[this.s._roomId]) this.v.conflicts._scanConflicts(this.s._roomId);
    this.s.host.updateComplete.then(() => this.s.host.renderRoot.querySelector(`[data-row="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  /** "Auto · Study · Focus", "Auto · Natural light", "Relax · chosen by hand" or "Off". */
  _statusLine(r: Room): string {
    const st = this.s._rs(r.id);
    const cur = this.s.scene(st?.current_scene_id);
    if (!this._roomOn(r.id)) return "Off";
    const f = st.adjust ? ` · brightness ${adjText(st.adjust)}` : "";
    if (st.override_scene_id) return `${cur?.name || "On"} · ${this.s._holdLabel(st)}${f}`;
    const sched = this.s._schedFor(r.id);
    return (sched ? `Auto · ${sched.name}${cur ? ` · ${cur.name}` : ""}` : this.s._defaultFor(r.id) && cur ? `Auto · ${cur.name}` : cur?.name || "On") + f;
  }

  /** Favourite scene ids for the room (the backend's choice, so the panel matches the cards). */
  _favIds(r: Room): string[] {
    const fromStatus = this.s._rs(r.id)?.favourites;
    return fromStatus?.length ? fromStatus : this.s._favourites(r).map((s) => s.id);
  }

  // ---- room page
  /** Room page: full-controls top block, today's plan, controls, and one grouped settings list. */
  _renderRoomPage(r: Room) {
    const st = this.s._rs(r.id);
    const cur = this.s.scene(st?.current_scene_id);
    const on = this._roomOn(r.id);
    const sched = this.s._schedFor(r.id);
    const def = this.s._defaultFor(r.id);
    const linked = this.s.bindings.filter((b) => b.rooms.includes(r.id));
    const lvl = this._roomLevel(r.id);
    const lights = st?.lights || [];
    const relays = r.relays || [];
    const conflicts = this.s._conflicts?.[r.id];
    const sugg = this._suggestions(r);
    const rows: [string, string, string, string, () => unknown][] = [
      ["favs", "mdi:star-outline", "Favourite scenes", st?.favourites_suggested ? "Suggested" : `${st?.favourites?.length || 0}`, () => html`
        <div class="muted small">The scenes on this room's dashboard cards and pop-up, in this order. Star scenes for this room and drag them into order in its scene list.</div>
        <div class="chips wrap">${this.s._favourites(r).map((x) => html`<span class="achip small" style="--sc:${sceneTint(x)}"><span class="orb"></span>${x.name}</span>`)}</div>
        <div><button class="btn" @click=${() => (this.s._sheet = { kind: "scenes", roomId: r.id })}><ha-icon icon="mdi:star-outline"></ha-icon>Edit favourites</button></div>`],
      ["lights", "mdi:lightbulb-group-outline", "Lights", `${lights.length} light${lights.length === 1 ? "" : "s"}`, () => this._inlineLights(r)],
      ["relays", "mdi:power-socket", "Wall switch power", relays.length ? (relays.some((x) => x.mode === "keep_on") ? "Keep on" : "Turn on first") : (st?.relay_candidates?.length ? this._foundSwitches(st.relay_candidates) : "None"),
        () => this.v.roomEditor._relayEditor(r, (p) => this._saveRoomNow(r, p, "Wall switch power"))],
      ["conflicts", "mdi:shield-outline", "Possible conflicts", !conflicts ? "Check" : conflicts.loading ? "Checking…" : this.v.conflicts._conflictCount(r.id) ? `${this.v.conflicts._conflictCount(r.id)} found` : "None found",
        () => this.v.conflicts._renderConflicts(r.id)],
      ["dash", "mdi:view-dashboard-outline", "Add to a dashboard", "", () => this.v.conflicts._renderDashboardTip(r.id, true)],
      ["fine", "mdi:tune-variant", "Additional room settings", "", () => html`
        ${this.v.roomEditor._dayNight(r, (p) => this._saveRoomNow(r, p, "Brightness adjustment"))}
        ${def?.ext ? html`<div class="muted small">Auto shows ${def.name}, a ${def.ext.source === "hue" ? "Hue" : "Home Assistant"} scene: it sets its own brightness, so these adjustments don't apply to it.</div>` : nothing}
        <div class="row between">
          <div><b>Light Manager controls this room</b><div class="muted small">Turn off to hand the whole room back to Home Assistant.</div></div>
          <label class="switch"><input type="checkbox" .checked=${r.enabled !== false} @change=${(e: any) => {
            if (!e.target.checked) this.s._roomId = undefined;
            this._saveRoomNow(r, { enabled: e.target.checked }, e.target.checked ? "Room enabled" : "Room handed back"); }} /><span></span></label>
        </div>
        ${r.area_id ? nothing : html`<div style="max-width:280px">${this.s._iconField(r.icon, "mdi:sofa", (v) => this._saveRoomNow(r, { icon: v }, "Icon"))}</div>`}
        ${this.v.roomEditor._roomAdvanced(r, (p) => this._saveRoomNow(r, p, "Room settings"), false)}`],
    ];
    return html`
      <div class="big ontint ${on ? "tinted" : "offstate"}" style="--sc:${sceneTint(cur)};${tintVars(sceneDot(cur))}">
        <div class="row" style="gap:12px">
          <button class="badge ${on ? "lit" : ""}" title="All scenes" @click=${() => (this.s._sheet = { kind: "scenes", roomId: r.id })}><ha-icon icon=${this.s._roomIcon(r)}></ha-icon></button>
          <div class="txt"><div class="name">${this.s._roomName(r.id)}</div><div class="sub">${this._statusLine(r)}</div></div>
          <button class="sw" aria-pressed=${on ? "true" : "false"} aria-label="${this.s._roomName(r.id)} light" @click=${() => this.s._run([r.id], { type: "toggle" })}><span></span></button>
        </div>
        <div class="chips">
          <button class="achip plain scenechip ${!st?.override_scene_id ? "sel" : ""}" style="--sc:${sceneTint(this.s.scene(st?.scheduled_scene_id) || cur)}" title="Auto: the daily plan or default scene" @click=${() => this.s._run([r.id], { type: "auto" })}>Auto</button>
          ${this._favIds(r).map((id) => this.s.scene(id)).filter(Boolean).map((s) => html`<button class="achip scenechip ${st?.override_scene_id === s!.id ? "sel" : ""}" style="--sc:${sceneTint(s)}"
            @click=${() => this.s._run([r.id], { type: "scene", scene_id: s!.id })}><span class="orb"></span>${s!.name}</button>`)}
          <button class="achip plain" @click=${() => (this.s._sheet = { kind: "scenes", roomId: r.id })}>All scenes…</button>
        </div>
        <div class="bri drag ${on ? "" : "is-off"}" data-room-level=${r.id}><span class="lvl"></span><b><span class="bl">Brightness&nbsp;</span><span data-pct .textContent=${on ? `${lvl}%` : "Off · drag to turn on"}></span></b></div>
      </div>
      ${st?.external.length ? html`<div class="row extbar">
        <ha-icon icon="mdi:hand-back-right-outline" class="i16"></ha-icon>
        <span class="grow small">${st.external.map((e) => friendly(this.hass, e)).join(", ")} changed outside Light Manager${Object.values(st.external_causes || {}).length ? html` by <b>${[...new Set(Object.values(st.external_causes || {}))].join(", ")}</b>` : ""}; left alone until off</span>
        <button class="btn small" @click=${() => this.s._run([r.id], { type: "auto" })}>Take back</button></div>` : nothing}

      <div class="sect"><span class="grow">${sched ? `Today · ${sched.name}` : def ? "Default scene" : "Daily plan"}</span>
        <button class="add plain" @click=${() => (this.s._sheet = { kind: "plan", roomId: r.id })}>${sched || def ? "Change" : "Pick a plan or scene"}</button></div>
      ${sched ? html`${this.v.plans._timeline(sched)}${this.v.plans._stepChips(sched)}
          ${sched.rooms.length > 1 ? html`<div class="muted small" style="padding:0 4px">Changes to this plan also apply to ${sched.rooms.filter((x) => x !== r.id).map((x) => this.s._roomName(x)).join(", ")}.</div>` : nothing}`
        : def ? html`<div class="chips defscene"><button class="achip scenechip" style="--sc:${sceneTint(def)}" @click=${() => this.s._run([r.id], { type: "auto" })}><span class="orb"></span>${def.name}</button>
            <span class="muted small">${def.ext?.smart ? "A Hue smart scene: Hue changes it through the day." : "Shown whenever the room comes on in Auto."}</span></div>`
        : html`<div class="hint row"><span class="grow small">No daily plan: this room only changes when you or a switch tell it to.</span>
            ${this._suggestedPlan(r) || this._starterPeriods().length ? html`<button class="btn small primary" @click=${() => this._joinPlan(r.id, this._suggestedPlan(r)?.id)}>Use ${this._suggestedPlan(r)?.name || "Everyday"}</button>` : nothing}</div>`}

      <div class="sect"><span class="grow">Controls</span>
        <button class="add" @click=${() => this.v.controls._newBinding([r.id])}><ha-icon icon="mdi:plus"></ha-icon>Add</button></div>
      ${linked.map((b) => this.v.controls._bindingPill(b, false))}
      ${!linked.length && !sugg.length ? html`<div class="muted small" style="padding:0 4px">Nothing linked yet.</div>` : nothing}
      ${sugg.length ? html`<div class="chips wrap">${sugg.map((sg) => html`<button class="achip plain on-off" @click=${() => sg.use()}>
            <ha-icon icon=${sg.icon}></ha-icon>${sg.label}<ha-icon icon="mdi:plus"></ha-icon></button>`)}</div>` : nothing}

      <div class="sect">Room settings</div>
      <div class="glist">${rows.map(([id, icon, label, val, body]) => html`<div data-row=${id}>
        <button class="rowi ${this._roomRow === id ? "open" : ""}" @click=${() => (this._roomRow === id ? (this._roomRow = undefined) : this._showRoomRow(id))}>
          <span class="ic"><ha-icon icon=${icon}></ha-icon></span>
          <div class="txt"><div class="name">${label}</div></div>
          ${val ? html`<span class="val">${val}</span>` : nothing}<ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>
        </button>
        ${this._roomRow === id ? html`<div class="rowbody">${body()}</div>` : nothing}
      </div>`)}</div>`;
  }

  /** Bottom sheets: every scene for a room (tap applies, star = favourite), or pick the room's plan. */
  _renderSheet() {
    const { kind, roomId } = this.s._sheet!;
    const r = this.s.room(roomId);
    if (!r) return nothing;
    const close = () => {
      const back = this.s._sheet?.back;
      this.s._sheet = undefined;
      if (back) history.back(); // opened from a dashboard card's "All scenes": go back there
    };
    if (kind === "plan") return this._autoSheet(r, close);
    return this._roomSceneList(r, close);
  }

  /** Default scene choices for a room: Hue smart scenes first (they change through the day, like a plan), then other
   *  Hue scenes, then Light Manager scenes, then HA scenes. Hue/HA ones are those the room offers (starred or not). */
  _defaultChoices(roomId: string): [string, Scene[]][] {
    const ex = this._extList?.room === roomId && this._extList.items ? this._extList.items : Object.values(this.s._rs(roomId)?.external_favs || {});
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    // Hue/HA ones as stand-in scenes, so their captured colours (if any) give the row's dot
    const ext = (f: (x: import("../types").ExternalScene) => boolean) => ex.filter((x) => x.available !== false && f(x)).sort(byName).map((x) => this.s._extScene(x));
    return ([
      ["Hue smart scenes", ext((x) => x.source === "hue" && !!x.smart)],
      ["Hue scenes", ext((x) => x.source === "hue" && !x.smart)],
      ["Light Manager scenes", this.s._roomScenes(roomId)],
      ["Home Assistant scenes", ext((x) => x.source !== "hue")],
    ] as [string, Scene[]][]).filter(([, l]) => l.length);
  }

  /** What Auto uses in a room: a daily plan or a default scene (one or the other). */
  _autoSheet(r: Room, close: () => void) {
    const roomId = r.id;
    const cur = this.s._schedFor(roomId);
    const def = r.default_scene && !cur ? r.default_scene : undefined;
    const mode = this._autoMode ?? (def ? "scene" : "plan");
    const done = () => { this._autoMode = undefined; close(); };
    const pickPlan = async (id: string) => {
      done();
      if (id === "none") {
        if (cur) await this.v.plans._saveSchedule({ ...cur, rooms: cur.rooms.filter((x) => x !== roomId) });
        if (r.default_scene) await this._saveRoomNow(r, { default_scene: null }, "Auto");
      } else if (id !== cur?.id) await this._joinPlan(roomId, id); // the backend drops the default scene
    };
    const pickScene = async (id: string) => {
      done();
      if (id !== def) await this._saveRoomNow(r, { default_scene: id }, "Default scene"); // leaves the plan; stars a Hue/HA scene
    };
    const isExt = (id?: string | null) => !!id && id.startsWith("entity:");
    const tick = html`<ha-icon icon="mdi:check"></ha-icon>`;
    return html`<lm-dialog heading="Auto for ${this.s._roomName(roomId)}" @closed=${done}>
      <div class="seg" data-automode>${[["plan", "Daily plan"], ["scene", "Default scene"]].map(([id, t]) => html`<button class=${mode === id ? "on" : ""}
        aria-pressed=${mode === id ? "true" : "false"} @click=${() => (this._autoMode = id as "plan" | "scene")}>${t}</button>`)}</div>
      <div class="muted small autonote">This is what Auto uses: on dashboard cards, switches and other controls.</div>
      ${mode === "plan" ? html`<div class="glist">${this.s.schedules.map((s) => html`<button class="rowi" @click=${() => pickPlan(s.id)}>
          <div class="txt"><div class="name">${s.name}${s.id === this._suggestedPlan(r)?.id ? html` <span class="chip tiny">suggested</span>` : nothing}</div>
            <div class="sub">${this.v.plans._sortedPeriods(s).map((p) => this.s.scene(p.scene_id)?.name).filter(Boolean).join(" · ")}</div></div>
          ${s.id === cur?.id ? tick : nothing}</button>`)}
          <button class="rowi" @click=${() => pickPlan("none")}><div class="txt"><div class="name">Nothing</div><div class="sub">Lights only change when you or a switch tell them to.</div></div>
            ${!cur && !def ? tick : nothing}</button></div>`
        : html`<div class="muted small">The room shows this scene whenever it comes on in Auto, with no timed changes.${this.s._rs(roomId)?.hue_lights?.length ? " Hue smart scenes change through the day by themselves." : ""}</div>
          ${this._defaultChoices(roomId).map(([group, list]) => html`<div class="sect">${group}</div>
            <div class="glist">${list.map((x) => html`<button class="rowi" data-default=${x.id} @click=${() => pickScene(x.id)}>
              <span class="dot defdot" style="background:${sceneGradient(x) || sceneTint(x)}"></span><div class="txt"><div class="name">${x.name}</div></div>${x.id === def ? tick : nothing}</button>`)}</div>`)}
          ${isExt(def) ? html`<div class="muted small">Hue and Home Assistant scenes set their own brightness, so this room's Day and Night brightness adjustment doesn't apply to them.</div>` : nothing}`}
      <div slot="footer" class="row grow">${cur && mode === "plan" ? html`<button class="btn" @click=${() => { done(); this.s._open("schedules", cur); }}><ha-icon icon="mdi:pencil"></ha-icon>Edit ${cur.name}</button>` : nothing}
        <span class="grow"></span><button class="btn primary" @click=${done}>Done</button></div>
    </lm-dialog>`;
  }

  /** A room's scene list: Auto, its favourites (drag to order), suggestions when it has none, other scenes. */
  _roomSceneList(r: Room, close: () => void) {
    const roomId = r.id;
    const st = this.s._rs(roomId);
    const suggested = !!st?.favourites_suggested;
    const favs = this.s._favourites(r);
    const favIds = favs.map((x) => x.id);
    const others = this.s._roomScenes(roomId).filter((x) => !favIds.includes(x.id));
    const hiddenHere = (x: Scene) => !!x.favourite && !!r.favorites_hide?.includes(x.id);
    const use = (x?: Scene) => { close(); this.s._run([roomId], x ? { type: "scene", scene_id: x.id } : { type: "auto" }); };
    const plan = this.s.scene(st?.scheduled_scene_id);
    const saveOrder = (order: string[]) =>
      this.s._ws({ type: "light_manager/save", collection: "rooms", item: { ...this.s.room(roomId), favorites_order: order } }, "Couldn't save the order");
    const keyMoveFav = async (e: KeyboardEvent, id: string) => {
      const order = keyMove(e, favIds, id, 2);
      if (!order) return;
      const grid = this.s.host.renderRoot.querySelector("lm-dialog .favgrid");
      const before = grid ? rectsOf(grid) : new Map();
      await saveOrder(order);
      await this.s.host.updateComplete;
      if (grid) flipFrom(grid, before);
      this.s.host.renderRoot.querySelector<HTMLElement>(`lm-dialog .favgrid [data-key="${id}"] .grip`)?.focus();
    };
    const tile = (x: Scene, mode: "fav" | "sug" | "other") => {
      const on = mode === "fav";
      const label = on ? this.v.scenes._roomFavLabel(x, roomId) : hiddenHere(x) ? "Hidden here" : "";
      const star = html`<button class="star" aria-label=${on ? `Remove ${x.name} from ${this.s._roomName(roomId)}` : `Make ${x.name} a favourite in ${this.s._roomName(roomId)}`}
        @click=${(e: Event) => { e.stopPropagation(); this.v.scenes._favRoom(x, roomId, !on); }}><ha-icon icon=${on ? "mdi:star" : "mdi:star-outline"}></ha-icon></button>`;
      const extra = html`${label || mode === "sug" ? html`<span class="favtag ${mode === "sug" ? "sug" : ""}">${mode === "sug" ? "Suggested" : label}</span>` : nothing}
        ${on ? html`<button class="grip" aria-label="Move ${x.name} (drag, or arrow keys)" @click=${(e: Event) => e.stopPropagation()}
          @pointerdown=${(e: PointerEvent) => { e.stopPropagation(); startSort(e, { onDrop: saveOrder }); }} @keydown=${(e: KeyboardEvent) => { e.stopPropagation(); keyMoveFav(e, x.id); }}>
          <ha-icon icon="mdi:drag"></ha-icon></button>` : nothing}`;
      return html`<div class="tilewrap" data-key=${x.id}>${this.v.scenes._tileShell(x, star, extra, () => use(x), `${st?.override_scene_id === x.id ? "cur" : ""} ${on ? "hasgrip" : ""}`, !!st?.color_capable)}</div>`;
    };
    return html`<lm-dialog heading="Scenes · ${this.s._roomName(roomId)}" @closed=${close}>
      <div class="muted small">Favourite scenes for this room. Drag to set their order; it's the order on dashboard cards. If you want a scene to be a favourite in all rooms, you can do this on the <b>Scenes</b> page.</div>
      <button class="autorow ${!st?.override_scene_id ? "cur" : ""}" @click=${() => use()}>
        <span class="badge"><ha-icon icon="mdi:calendar-clock"></ha-icon></span><div class="txt"><div class="name">Auto</div><div class="sub">${this.s._schedFor(roomId) ? `Daily plan${plan ? ` · ${plan.name} now` : ""}` : plan ? `Default scene · ${plan.name}` : "No daily plan or default scene"}</div></div></button>
      ${suggested ? html`<div class="sect">Suggested · no favourites yet</div>
          <div class="grid2">${favs.map((x) => tile(x, "sug"))}</div>`
        : html`<div class="sect">Favourite scenes</div>
          <div class="grid2 favgrid">${repeat(favs, (x) => x.id, (x) => tile(x, "fav"))}</div>`}
      ${others.length ? html`<div class="sect">Other scenes</div>
        <div class="grid2">${others.filter((x) => !suggested || !favIds.includes(x.id)).map((x) => tile(x, "other"))}</div>` : nothing}
      ${this._extSection(r)}
      <div slot="footer" class="row grow"><span class="grow"></span><button class="btn primary" @click=${close}>Done</button></div>
    </lm-dialog>`;
  }

  /** "From Hue and Home Assistant": the room's Hue and HA scenes not starred yet. Tap or star = add to the room. */
  _extSection(r: Room) {
    const ex = this._extList?.room === r.id ? this._extList : undefined; // loaded in willUpdate
    if (!ex) return nothing;
    const all = (ex.items || []).filter((x) => !x.starred);
    if (!all.length) return nothing;
    const q = ex.q.trim().toLowerCase();
    const list = q ? all.filter((x) => x.name.toLowerCase().includes(q)) : all;
    const add = (x: import("../types").ExternalScene) => this.v.scenes._favRoom(this.s._extScene(x), r.id, true);
    return html`<button class="sect extsect" aria-expanded=${ex.open ? "true" : "false"} @click=${() => (this._extList = { ...ex, open: !ex.open })}>
        <span class="grow">From Hue and Home Assistant</span><span class="sectval">${all.length} scene${all.length === 1 ? "" : "s"}</span>
        <ha-icon icon=${ex.open ? "mdi:chevron-up" : "mdi:chevron-down"}></ha-icon></button>
      ${ex.open ? html`<div class="muted small">Star a scene to add it to this room. Then you can use it from the room, its cards and automations.</div>
        ${all.length > 12 ? html`<input type="text" placeholder="Search ${all.length} scenes…" aria-label="Search Hue and HA scenes" .value=${ex.q}
          @input=${(e: any) => (this._extList = { ...ex, q: e.target.value })} />` : nothing}
        <div class="grid2">${list.map((x) => { const sc = this.s._extScene(x); return html`<div class="tilewrap">${this.v.scenes._tileShell(sc,
          html`<button class="star" aria-label="Add ${x.name} to ${this.s._roomName(r.id)}" @click=${(e: Event) => { e.stopPropagation(); add(x); }}><ha-icon icon="mdi:star-outline"></ha-icon></button>`,
          html`<span class="favtag src">${x.source === "hue" ? "Hue" : "HA"}</span>${x.outside ? html`<span class="favtag warn">Also changes ${x.outside} light${x.outside > 1 ? "s" : ""} outside ${this.s._roomName(r.id)}</span>` : nothing}`,
          () => add(x), "ext")}</div>`; })}</div>
        ${!list.length ? html`<div class="muted small">No scenes match.</div>` : nothing}` : nothing}`;
  }

  /** Room page light list: include tick box and Main/Accent, saved straight away. */
  _inlineLights(r: Room) {
    const st = this.s._rs(r.id);
    const area = st?.area_lights || [];
    const exclude = r.exclude || [];
    const extras = (r.lights || []).filter((e) => !area.includes(e));
    const roleOf = (e: string) => r.roles?.[e] || (this.s._isColorLight(e) ? "accent" : "main");
    const row = (e: string, extra: boolean) => {
      const s = this.hass.states[e];
      const included = extra || !exclude.includes(e);
      return html`<div class="row listrow ${included ? "" : "off"}">
        ${extra ? html`<ha-icon icon="mdi:link-variant" class="muted" title="Added from another area"></ha-icon>`
          : html`<input type="checkbox" .checked=${included} title="Light Manager controls this light"
              @change=${(ev: any) => this._saveRoomNow(r, { exclude: ev.target.checked ? exclude.filter((x) => x !== e) : [...exclude, e] }, friendly(this.hass, e))} />`}
        <ha-state-icon .hass=${this.hass} .stateObj=${s}></ha-state-icon>
        <span class="grow lname"><span class="n" title=${friendly(this.hass, e)}>${friendly(this.hass, e)}</span>
          <small class="muted" data-lstate>${s?.state === "on" && s.attributes.brightness ? `${Math.round(s.attributes.brightness / 2.55)}%` : s?.state || "?"}</small>
          ${s?.state === "unavailable" ? html`<span class="chip warn">offline — check power or Wi-Fi</span>` : nothing}
          ${st?.external.includes(e) ? html`<span class="chip warn">changed by hand</span>` : nothing}</span>
        ${included && e.startsWith("light.") ? html`<div class="seg mini">${["main", "accent"].map((role) => html`<button class=${roleOf(e) === role ? "on" : ""}
          @click=${() => roleOf(e) !== role && this._saveRoomNow(r, { roles: { ...(r.roles || {}), [e]: role as any } }, `${friendly(this.hass, e)} role`)}>${role === "main" ? "Main" : "Accent"}</button>`)}</div>
          ${this.v.roomEditor._trimChip(e, r)}` : nothing}
      </div>${included ? this.v.roomEditor._trimBar(e, r, (p) => this._saveRoomNow(r, p, `${friendly(this.hass, e)} trim`)) : nothing}`;
    };
    return html`<div class="card list">${area.map((e) => row(e, false))}${extras.map((e) => row(e, true))}
      ${!area.length && !extras.length ? html`<div class="muted small pad">No lights yet — add some below under "Add lights from other areas".</div>` : nothing}</div>`;
  }

  /** Switch the room to another plan (or none) in one step. */
  _planPicker(r: Room, current: Schedule) {
    return html`<select class="planpick" title="Change plan" @change=${async (e: any) => {
      const id = e.target.value;
      if (id === current.id) return;
      if (id === "none") await this.v.plans._saveSchedule({ ...current, rooms: current.rooms.filter((x) => x !== r.id) });
      else await this._joinPlan(r.id, id); // _saveSchedule removes the room from its old plan
    }}>
      ${this.s.schedules.map((s) => html`<option value=${s.id} ?selected=${s.id === current.id}>${s.name}</option>`)}
      <option value="none">No plan</option>
    </select>`;
  }

  _planOptions(r: Room) {
    const others = this.s.schedules.filter((s) => s.enabled !== false);
    return html`
      ${this._suggestedPlan(r) || this._starterPeriods().length ? html`<button class="btn small primary" @click=${() => this._joinPlan(r.id, this._suggestedPlan(r)?.id)}><ha-icon icon="mdi:weather-sunset"></ha-icon>Use the ${this._suggestedPlan(r)?.name || "Everyday"} plan</button>` : nothing}
      ${others.length ? html`<select @change=${(e: any) => { const s = this.s._config!.schedules[e.target.value]; if (s) this.v.plans._saveSchedule({ ...s, rooms: [...s.rooms, r.id] }); }}>
        <option value="">Join another plan…</option>${others.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select>` : nothing}`;
  }

  /** Prefer the original preset identity. Imported plans may have only a name. */
  _planFor(name: string): Schedule | undefined {
    const plans = this.s.schedules.filter((s) => s.enabled !== false);
    return plans.find((s) => s.default === name)
      || plans.find((s) => !s.default && s.name.toLowerCase() === name.toLowerCase());
  }

  _suggestedPlan(r: Room): Schedule | undefined {
    const n = this.s._roomName(r.id).toLowerCase();
    const pick = /bath|en[ -]?suite|toilet|\bwc\b|powder|shower/.test(n) ? "Bathroom"
      : /kitchen|pantry/.test(n) ? "Kitchen"
      : /study|office|desk|work/.test(n) ? "Study"
      : /kid|child|nursery|playroom/.test(n) ? "Kids' room"
      : /bed|guest/.test(n) ? "Bedroom"
      : /lounge|living|family|dining|media|tv|theatre|rumpus/.test(n) ? "Living areas" : "Everyday";
    const legacy = pick === "Bathroom" || pick === "Kitchen" ? "Kitchen & bathroom" : pick === "Study" ? "Study & office" : "";
    return this._planFor(pick) || (legacy && this._planFor(legacy)) || this._planFor("Everyday");
  }

  /** Save a room straight away (room page), with Undo in the toast. */
  async _saveRoomNow(r: Room, patch: Partial<Room>, what: string) {
    const before = clone(r);
    if (!(await this.s._ws({ type: "light_manager/save", collection: "rooms", item: { ...r, ...patch } }, `${what} not saved`))) return;
    this.s._showToast(`${what} saved`,
      async () => (await this.s._ws({ type: "light_manager/save", collection: "rooms", item: before }, "Couldn't undo")) !== undefined);
  }

  async _joinPlan(roomId: string, planId?: string) {
    const s = planId ? this.s._config!.schedules[planId] : undefined;
    if (!s) return this._addStarterPlan(roomId);
    await this.v.plans._saveSchedule({ ...s, enabled: true, rooms: [...new Set([...s.rooms, roomId])] });
  }

  /** When Everyday was deleted, offer a simple replacement only with a complete set of steady scenes. */
  _starterPeriods(): Period[] {
    if (this.s.schedules.some((s) => s.default === "Everyday" || s.name.toLowerCase() === "everyday")) return [];
    const pick = (name: string) => this.s.scenes.find((s) => s.default === name && !s.edited);
    const day = pick("Bright"), evening = pick("Evening"), night = pick("Night");
    if (!day || !evening || !night) return [];
    // Older or imported copies may have a very dim accent, even in an all-colour room.
    for (const scene of [day, evening, night]) {
      if (this.s._isColor(scene) || hasMotion(scene) || scene.main_colour || scene.white_only) return [];
      const max = scene === night ? 35 : 100;
      const levels = [scene.brightness, ...(scene.accent ? [scene.accent.brightness] : [])];
      if (!levels.every((b) => b != null && b >= 25 && b <= max)) return [];
    }
    return [
      { id: "day", trigger: "time", time: "07:00", scene_id: day.id },
      { id: "evening", trigger: "sunset", offset: -30, scene_id: evening.id },
      { id: "night", trigger: "time", time: "22:30", scene_id: night.id },
    ];
  }

  async _addStarterPlan(roomId: string) {
    const periods = this._starterPeriods();
    if (!periods.length) return this.s._showToast("Choose a plan in the Plans tab");
    await this.v.plans._saveSchedule({
      id: "", name: "Everyday", enabled: true, rooms: [roomId], transition: 60,
      periods: periods.map((p) => ({ ...p, id: uid() })),
    });
  }

  /** Buttons, motion/door sensors and media players in the room's area that aren't linked yet. */
  _suggestions(r: Room): { icon: string; label: string; use: () => void }[] {
    if (!r.area_id) return [];
    const used = new Set(this.s.bindings.flatMap((b) => [b.config?.trigger?.device_id, b.config?.entity_id, ...(b.config?.entities || [])].filter(Boolean)));
    const out: { icon: string; label: string; use: () => void }[] = [];
    const area = r.area_id;
    const byDevice = this.v.controls._deviceEntities();
    for (const dev of Object.values(this.hass.devices || {}) as any[]) {
      const inArea = dev.area_id === area || (byDevice.get(dev.id) || []).some((e) => e.area_id === area);
      if (!inArea || used.has(dev.id) || !this.v.controls._isButtonDevice(dev.id)) continue;
      out.push({ icon: "mdi:light-switch", label: dev.name_by_user || dev.name, use: () => this.v.controls._newBinding([r.id], { kind: "device", name: dev.name_by_user || dev.name, config: { _device_id: dev.id } }) });
    }
    for (const e of Object.keys(this.hass.states)) {
      if (!e.startsWith("binary_sensor.") && !e.startsWith("media_player.")) continue;
      if (used.has(e) || this.v.controls._areaOf(e) !== area) continue;
      const s = this.hass.states[e];
      const dc = s.attributes.device_class;
      if (e.startsWith("binary_sensor.") && ["motion", "occupancy", "presence", "door", "opening", "garage_door"].includes(dc)) {
        const isDoor = ["door", "opening", "garage_door"].includes(dc);
        out.push({ icon: isDoor ? "mdi:door-open" : "mdi:motion-sensor", label: friendly(this.hass, e), use: () => this._quickAdd(r.id, {
          name: friendly(this.hass, e), kind: "motion", config: { entities: [e], off_delay: isDoor ? 60 : 120 }, action: { type: "on" } }) });
      } else if (e.startsWith("media_player.")) {
        out.push({ icon: "mdi:television", label: friendly(this.hass, e), use: () => this.v.controls._newBinding([r.id], {
          kind: "media", name: friendly(this.hass, e), config: { entity_id: e, only_if_on: true, return_after: 5, states: { playing: { type: "none" }, paused: { type: "none" }, idle: { type: "auto" }, off: { type: "auto" } } } }) });
      }
    }
    return out.slice(0, 8);
  }

  async _quickAdd(roomId: string, b: Partial<Binding>) {
    const item = { enabled: true, rooms: [roomId], action: { type: "toggle" }, ...b };
    if (!(await this.s._ws({ type: "light_manager/save", collection: "bindings", item }, `${b.name} not linked`))) return;
    this.s._showToast(`${b.name} linked to ${this.s._roomName(roomId)}`);
  }

  // ---- setup guide
  _startGuide(r: Room) {
    // what the room has now (its plan or default scene); the suggestion only for a room with neither
    const cur = this.s._schedFor(r.id)?.id || (r.default_scene ? `scene:${r.default_scene}` : undefined);
    this._guide = { roomId: r.id, step: 0, exclude: [...(r.exclude || [])], plan: cur || this._suggestedPlan(r)?.id || (this._starterPeriods().length ? "everyday" : "none"), picked: [] };
  }

  /** Setup guide shown on 'Set up': lights → daily plan → controls → conflicts. */
  _renderGuide() {
    const g = this._guide!;
    const r = this.s.room(g.roomId)!;
    const st = this.s._rs(g.roomId);
    const lights = st?.area_lights?.length ? st.area_lights : st?.lights || [];
    const sugg = this._suggestions(r);
    const steps = ["Lights", "Daily plan", "Controls", "Conflicts"];
    const finish = async () => {
      const def = g.plan.startsWith("scene:") ? g.plan.slice(6) : undefined;
      const ok = await this.s._ws({ type: "light_manager/save", collection: "rooms", item: { ...r, enabled: true, exclude: g.exclude, ...(def ? { default_scene: def } : {}) } }, "Room not set up");
      if (!ok) return;
      if (g.plan === "everyday") await this._addStarterPlan(r.id);
      else if (!def && g.plan && g.plan !== "none") await this._joinPlan(r.id, g.plan); // a default scene was saved with the room
      for (const i of g.picked) sugg[i]?.use();
      this._guide = undefined;
      this._openRoom(r.id);
      this.s._showToast(`${this.s._roomName(r.id)} is set up`);
    };
    return html`<lm-dialog heading="Set up ${this.s._roomName(r.id)}" @closed=${() => (this._guide = undefined)}>
      <div class="stepper">${steps.map((s, i) => html`<span class="step ${i === g.step ? "on" : i < g.step ? "done" : ""}">${i + 1}. ${s}</span>`)}</div>
      ${g.step === 0 ? html`
        <div class="muted small">These lights are in the ${this.s._roomName(r.id)} area. Untick any Light Manager shouldn't control. New lights added to the area later are included automatically.</div>
        <div class="lightlist">${lights.map((e) => html`<label class="row lightrow ${g.exclude.includes(e) ? "off" : ""}">
          <input type="checkbox" .checked=${!g.exclude.includes(e)} @change=${(ev: any) => (this._guide = { ...g, exclude: ev.target.checked ? g.exclude.filter((x) => x !== e) : [...g.exclude, e] })} />
          <ha-state-icon .hass=${this.hass} .stateObj=${this.hass.states[e]}></ha-state-icon>
          <span class="grow">${friendly(this.hass, e)}</span>
          ${this.hass.states[e]?.state === "unavailable" ? html`<small class="muted">offline</small>` : nothing}</label>`)}</div>` : nothing}
      ${g.step === 1 ? html`
        <div class="muted small">A daily plan changes the scene through the day. Lights that are on fade to the new scene; switches turn lights on in the current one. Or pick one default scene${st?.hue_lights?.length ? " (Hue smart scenes change by themselves)" : ""}. This is what Auto uses: on dashboard cards, switches and other controls.</div>
        <div class="choices">
          ${!this._starterPeriods().length ? nothing : html`<label class="choice ${g.plan === "everyday" ? "on" : ""}"><input type="radio" name="plan" .checked=${g.plan === "everyday"} @change=${() => (this._guide = { ...g, plan: "everyday" })} />
            <div><b>Everyday</b><div class="muted small">${this._starterPeriods().map((p) => `${this.v.plans._periodLabel(p)} ${this.s.scene(p.scene_id)?.name}`).join(" · ")}</div></div></label>`}
          ${this.s.schedules.map((s) => html`<label class="choice ${g.plan === s.id ? "on" : ""}">
            <input type="radio" name="plan" .checked=${g.plan === s.id} @change=${() => (this._guide = { ...g, plan: s.id })} />
            <div><b>${s.name}</b>${s.id === this._suggestedPlan(r)?.id ? html` <span class="chip tiny">suggested</span>` : nothing}${s.rooms.length ? html` <span class="muted small" data-usedby>used by ${s.rooms.length} room${s.rooms.length > 1 ? "s" : ""}</span>` : nothing}<div class="muted small">${this.v.plans._sortedPeriods(s).map((p) => `${this.v.plans._periodLabel(p)} ${this.s.scene(p.scene_id)?.name || ""}`).join(" · ")}</div></div></label>`)}
          ${(() => { const choices = this._defaultChoices(r.id); const first = choices[0]?.[1][0]?.id; const on = g.plan.startsWith("scene:");
            return first ? html`<label class="choice ${on ? "on" : ""}"><input type="radio" name="plan" .checked=${on} @change=${() => (this._guide = { ...g, plan: `scene:${first}` })} />
              <div class="grow"><b>Default scene</b><div class="muted small">One scene whenever the room comes on in Auto, no timed changes.</div>
                ${on ? html`<select aria-label="Default scene" @change=${(e: any) => (this._guide = { ...this._guide!, plan: `scene:${e.target.value}` })}>
                  ${choices.map(([group, list]) => html`<optgroup label=${group}>${list.map((x) => html`<option value=${x.id} ?selected=${g.plan === `scene:${x.id}`}>${x.name}</option>`)}</optgroup>`)}</select>` : nothing}</div></label>` : nothing; })()}
          <label class="choice ${g.plan === "none" ? "on" : ""}"><input type="radio" name="plan" .checked=${g.plan === "none"} @change=${() => (this._guide = { ...g, plan: "none" })} />
            <div><b>No plan</b><div class="muted small">Lights only change when you or a switch tell them to.</div></div></label>
        </div>` : nothing}
      ${g.step === 2 ? html`
        ${sugg.length ? html`<div class="muted small">Found in this area. Tick the ones to use; you can fine-tune them later.</div>
          <div class="lightlist">${sugg.map((sg, i) => html`<label class="row lightrow">
            <input type="checkbox" .checked=${g.picked.includes(i)} @change=${(ev: any) => (this._guide = { ...g, picked: ev.target.checked ? [...g.picked, i] : g.picked.filter((x) => x !== i) })} />
            <ha-icon icon=${sg.icon}></ha-icon><span class="grow">${sg.label}</span></label>`)}</div>
          <div class="muted small">Buttons and TVs open a short form after setup so you can pick the press or behaviour.</div>`
          : html`<div class="muted small">No switches or sensors found in this area. You can link any device later from the room page.</div>`}` : nothing}
      ${g.step === 3 ? html`<div class="muted small">These may still switch this room's lights. Light Manager backs off when something else changes a light, so disable or update any that now overlap. Nothing is changed unless you press Disable.</div>
        ${this.v.conflicts._renderConflicts(r.id, true)}` : nothing}
      <div slot="footer" class="row grow">
        ${g.step > 0 ? html`<button class="btn" @click=${() => (this._guide = { ...g, step: g.step - 1 })}>Back</button>` : nothing}
        <span class="grow"></span>
        ${g.step < 3 ? html`<button class="btn primary" @click=${() => { this._guide = { ...g, step: g.step + 1 }; if (g.step + 1 === 3 && !this.s._conflicts?.[r.id]) this.v.conflicts._scanConflicts(r.id); }}>Next</button>`
          : html`<button class="btn primary" @click=${finish}><ha-icon icon="mdi:check"></ha-icon>Done</button>`}
      </div>
    </lm-dialog>`;
  }
}

reactive(RoomsView, ["_roomRow", "_guide", "_autoMode", "_showUnmanaged", "_allHints", "_renaming", "_extList"]);
