/**
 * Daily plans (schedules): the 24-hour timeline, plan cards and the plan editor.
 */

import { html, nothing } from "lit";
import type { Period, Scene, Schedule } from "../types";
import { uid, hasMotion, sceneTint, sceneGradient, humanize, fmtTime } from "../util";
import { reactive } from "../store";
import { View } from "./view";

export const PERIOD_TRIGGERS = [
  { id: "time", label: "Time" },
  { id: "sunrise", label: "Sunrise" },
  { id: "sunset", label: "Sunset" },
  { id: "dawn", label: "Dawn" },
  { id: "dusk", label: "Dusk" },
];

function samePeriod(a: Period, b?: Period): boolean {
  return !!b && a.id === b.id && a.scene_id === b.scene_id && a.trigger === b.trigger
    && a.time === b.time && (a.offset || 0) === (b.offset || 0);
}

export class PlansView extends View {
  /** Plan editor: the period being edited in its sheet (index -1 = new), as a draft. */
  declare _period?: { index: number; draft: Period };

  editorOpened() { this._period = undefined; }

  /** Minute of the day a period starts: the backend's computed time when known, else estimated (sun.sun). */
  _periodMinutes(p: Period, sid?: string): number | null {
    const iso = sid ? this.s._config!.status.schedules[sid]?.period_starts?.[p.id] : undefined;
    if (iso === null) return null; // Skipped today. Never substitute tomorrow’s sunset.
    if (iso) { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); }
    let base: number | null = null;
    if (p.trigger === "time") {
      const [h, m] = (p.time || "00:00").split(":").map(Number);
      return h * 60 + m;
    }
    const sun = this.hass.states["sun.sun"]?.attributes || {};
    const key = { sunrise: "next_rising", sunset: "next_setting", dawn: "next_dawn", dusk: "next_dusk" }[p.trigger];
    if (key && sun[key]) { const d = new Date(sun[key]); base = d.getHours() * 60 + d.getMinutes(); }
    return base === null ? null : (base + (p.offset || 0) + 1440) % 1440;
  }

  /** Periods in time-of-day order. */
  _sortedPeriods(s: Schedule): Period[] {
    return s.periods.filter((p) => !this._skippedToday(p, s.id)).sort((a, b) => (this._periodMinutes(a, s.id) ?? 0) - (this._periodMinutes(b, s.id) ?? 0));
  }

  /** 40px day bar: one segment per step in its scene colour, plus a now marker (design A). */
  _timeline(sched: Schedule, editable = false) {
    const pts = sched.periods
      .map((p) => ({ p, m: this._periodMinutes(p, editable ? undefined : sched.id) }))
      .filter((x) => x.m !== null && x.p.scene_id)
      .sort((a, b) => a.m! - b.m!) as { p: Period; m: number }[];
    if (!pts.length) return html`<div class="tl empty">Add steps to build the day</div>`;
    const now = new Date();
    const nowM = now.getHours() * 60 + now.getMinutes();
    const last = pts[pts.length - 1];
    const segs: [number, number, Period][] = [];
    if (pts[0].m > 0) segs.push([0, pts[0].m, last.p]);
    pts.forEach((x, i) => segs.push([x.m, i + 1 < pts.length ? pts[i + 1].m : 1440, x.p]));
    return html`<div class="tl">
      ${segs.map(([from, to, p]) => { const sc = this.s.scene(p.scene_id);
        return html`<span style="width:${((to - from) / 1440) * 100}%;background:${sc ? sceneGradient(sc) || sceneTint(sc) : "var(--a-offBg)"}" title="${this._periodLabel(p)} ${sc?.name || "?"}"></span>`; })}
      <i class="now" style="left:${(nowM / 1440) * 100}%"></i>
    </div>
    <div class="tticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`;
  }

  /** Step chips ("09:00 Focus"); tap opens the plan editor. The current step is selected. */
  _stepChips(s: Schedule) {
    const st = this.s._config!.status.schedules[s.id];
    // wrapped, so the current step is never cut off at phone width
    return html`<div class="chips wrap stepchips">${this._sortedPeriods(s).map((p) => {
      const sc = this.s.scene(p.scene_id);
      return html`<button class="achip small ${s.enabled !== false && st?.active_period_id === p.id ? "sel" : ""}" style="--sc:${sceneTint(sc)}"
        @click=${() => this.s._open("schedules", s)}><span class="orb"></span>${this._periodLabel(p, true)} ${sc?.name || "?"}</button>`;
    })}</div>`;
  }

  _periodLabel(p: Period, short = false) {
    if (p.trigger === "time") return p.time || "00:00";
    const o = p.offset || 0;
    if (short) return `${humanize(p.trigger)}${o ? ` ${o < 0 ? "−" : "+"}${Math.abs(o)}m` : ""}`;
    return o ? `${Math.abs(o)} min ${o < 0 ? "before" : "after"} ${p.trigger}` : humanize(p.trigger);
  }

  _renderSchedules() {
    return html`
      <div class="sect"><span class="grow">Daily plans</span>
        <button class="add" @click=${() => this.s._open("schedules", {
          name: this.s.schedules.some((x) => x.name === "Everyday") ? "" : "Everyday", enabled: true, rooms: [], transition: 60,
          periods: [
            { id: uid(), trigger: "time", time: "07:00", scene_id: this.s.scenes[0]?.id || "" },
            { id: uid(), trigger: "sunset", offset: -30, scene_id: this.s.scenes[2]?.id || "" },
            { id: uid(), trigger: "time", time: "22:30", scene_id: this.s.scenes[3]?.id || "" },
          ],
        }, true)}><ha-icon icon="mdi:plus"></ha-icon>New plan</button></div>
      ${this.s.schedules.length === 0 ? this.s._empty("mdi:clock-outline", "No daily plans yet. A plan picks the scene rooms use at each time of day.") : nothing}
      ${this.s.schedules.map((s) => this._scheduleCard(s))}`;
  }

  /** One block per plan: name, next change, switch, day bar, step chips and room chips. */
  _scheduleCard(s: Schedule) {
    const st = this.s._config!.status.schedules[s.id];
    const off = s.enabled === false;
    return html`<div class="glist planblock">
      <div class="row" style="gap:10px">
        <button class="txt" style="text-align:left" @click=${() => this.s._open("schedules", s)}><div class="name">${s.name}</div>
          <div class="sub muted">${off ? "Off" : `Next change ${fmtTime(st?.next_change)}`}</div></button>
        <button class="sw" aria-pressed=${off ? "false" : "true"} aria-label=${s.name} @click=${() => this.s._save("schedules", { ...s, enabled: off })}><span></span></button>
      </div>
      <div style=${off ? "opacity:.5" : ""}>${this._timeline(s)}</div>
      ${this._stepChips(s)}
      <div class="chips wrap">${s.rooms.length ? s.rooms.map((id) => html`<button class="achip small plain on-off" @click=${() => { this.s._tab = "rooms"; this.v.rooms._openRoom(id); }}>${this.s._roomName(id)}</button>`)
        : html`<button class="achip small plain on-off" @click=${() => this.s._open("schedules", s)}><ha-icon icon="mdi:plus"></ha-icon>Add rooms</button>`}</div>
    </div>`;
  }

  /** "6:30 am" / "18:30" in the browser's locale. */
  _clock(m: number): string {
    m = ((m % 1440) + 1440) % 1440;
    return new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  /** "6:30 am", or "Sunset −30 min" / "Sunrise +15 min". */
  _whenText(p: Period): string {
    if (p.trigger === "time") { const [h, m] = (p.time || "00:00").split(":").map(Number); return this._clock(h * 60 + m); }
    const o = p.offset || 0;
    return `${humanize(p.trigger)}${o ? ` ${o < 0 ? "−" : "+"}${Math.abs(o)} min` : ""}`;
  }

  /** Scenes a plan can use: colour scenes only if one of its rooms has colour lights (or it has no rooms yet). */
  _planScenes(s: Schedule): Scene[] {
    const colour = !s.rooms.length || s.rooms.some((r) => this.s._rs(r)?.color_capable);
    return this.s.scenes.filter((sc) => colour || !this.s._isColor(sc));
  }

  /** Use the server’s times until a draft changes the saved sequence. */
  _savedPlanId(s: Schedule): string | undefined {
    const saved = this.s._config!.schedules[s.id];
    if (!saved || saved.periods.length !== s.periods.length) return undefined;
    return s.periods.every((p, i) => samePeriod(p, saved.periods[i])) ? s.id : undefined;
  }

  _skippedToday(p: Period, sid?: string): boolean {
    return !!sid && this.s._config!.status.schedules[sid]?.period_starts?.[p.id] === null;
  }

  /** Other periods that start at the same minute today as period `m`. */
  _sameTime(s: Schedule, m: number | null, skip: number, sid?: string): Period[] {
    if (m === null) return [];
    return s.periods.filter((p, j) => j !== skip && this._periodMinutes(p, sid) === m);
  }

  _sameTimeText(others: Period[]): string {
    const names = others.map((p) => this.s.scene(p.scene_id)?.name || "another period");
    return `Same time as ${names.join(" and ")} today, only one will run`;
  }

  /** Plan editor page: name, today's day bar, period rows, settings group. Periods edit in a sheet. */
  _scheduleEditor(s: Schedule) {
    const sid = this._savedPlanId(s);
    const pts = s.periods.map((p, i) => ({ p, i, m: this._periodMinutes(p, sid) }))
      .sort((a, b) => (a.m ?? 1440) - (b.m ?? 1440));
    const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes();
    const valid = pts.filter((x) => x.m !== null && x.p.scene_id);
    const cur = valid.length ? ([...valid].reverse().find((x) => x.m! <= nowM) || valid[valid.length - 1]).i : -1;
    const sun = this.hass.states["sun.sun"]?.attributes || {};
    const sunTime = (k: string) => sun[k] ? this._clock(new Date(sun[k]).getHours() * 60 + new Date(sun[k]).getMinutes()) : "";
    const usesRise = s.periods.some((p) => p.trigger === "sunrise" || p.trigger === "dawn");
    const sunLabel = s.periods.some((p) => p.trigger === "sunset" || p.trigger === "dusk") ? (sunTime("next_setting") ? `Sunset ${sunTime("next_setting")}` : "")
      : usesRise && sunTime("next_rising") ? `Sunrise ${sunTime("next_rising")}` : "";
    const taken = (rid: string) => this.s.schedules.find((o) => o.id !== s.id && o.rooms.includes(rid));
    const off = s.enabled === false;
    // day bar bands: tapping one opens its period
    const bands: { i: number; w: number; sc?: Scene }[] = [];
    if (valid.length) {
      const last = valid[valid.length - 1];
      if (valid[0].m! > 0) bands.push({ i: last.i, w: valid[0].m!, sc: this.s.scene(last.p.scene_id) });
      valid.forEach((x, j) => bands.push({ i: x.i, w: (j + 1 < valid.length ? valid[j + 1].m! : 1440) - x.m!, sc: this.s.scene(x.p.scene_id) }));
    }
    return html`
      <input class="fieldbig" type="text" aria-label="Plan name" placeholder="Plan name" .value=${s.name} @input=${(e: any) => this.s._patch({ name: e.target.value })} />
      <div class="sect"><span class="grow">Today</span>${sunLabel ? html`<span class="sectval">${sunLabel}</span>` : nothing}</div>
      ${bands.length ? html`<div class="tl">${bands.map((g) => html`<span role="button" tabindex="0" aria-label="Edit ${g.sc?.name || "period"}" style="width:${(g.w / 1440) * 100}%;background:${g.sc ? sceneGradient(g.sc) || sceneTint(g.sc) : "var(--a-offBg)"};cursor:pointer"
          @click=${() => this._openPeriod(g.i)} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && this._openPeriod(g.i)}></span>`)}
          <i class="now" style="left:${(nowM / 1440) * 100}%"></i></div>
        <div class="tticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`
        : html`<div class="tl empty">Add periods to build the day</div>`}
      <div class="sect">Periods</div>
      <div class="glist">
        ${pts.map(({ p, i, m }) => { const sc = this.s.scene(p.scene_id); const dup = this._sameTime(s, m, i, sid); return html`<button class="period" @click=${() => this._openPeriod(i)}>
          <span class="orb big" style="--sc:${sceneTint(sc)}"></span>
          <span class="txt"><span class="when">${this._whenText(p)}${this._skippedToday(p, sid) ? html`<small>Skipped today</small>` : p.trigger !== "time" && m !== null ? html`<small>≈ ${this._clock(m)} today</small>` : nothing}${i === cur && !off ? html`<span class="nowtag">Now</span>` : nothing}</span>
            <span class="scn"><b>${sc?.name || "Pick a scene"}</b>${sc ? ` · ${hasMotion(sc) ? "Dynamic" : this.s._isColor(sc) ? "Colour" : sc.color_mode === "color_temp" ? `${sc.color_temp_kelvin}K` : `${sc.brightness}%`}` : ""}</span>${dup.length ? html`<span class="dupwarn"><ha-icon icon="mdi:alert-outline"></ha-icon>${this._sameTimeText(dup)}</span>` : nothing}</span>
          <ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`; })}
        <button class="period addrow" @click=${() => this._openPeriod(-1)}><ha-icon icon="mdi:plus"></ha-icon>Add period</button>
      </div>
      <div class="sect">Settings</div>
      <div class="glist">
        <div class="rowi"><div class="txt"><div class="name">Plan on</div><div class="sub">Off: its rooms stay as they are until you change them</div></div>
          <button class="sw" aria-pressed=${off ? "false" : "true"} aria-label="Plan on" @click=${() => this.s._patch({ enabled: off })}><span></span></button></div>
        <div class="rowi"><div class="txt"><div class="name">Fade at each change</div><div class="sub">Lights that are on fade to the new scene</div></div>
          <input class="rowin" type="number" min="0" step="1" aria-label="Fade seconds" .value=${String(s.transition ?? 60)}
            @change=${(e: any) => { const v = Math.max(0, Number(e.target.value) || 0); e.target.value = String(v); this.s._patch({ transition: v }); }} /><span class="val">s</span></div>
        <div class="rowi" style="flex-wrap:wrap"><div class="txt" style="flex-basis:100%"><div class="name">Rooms on this plan</div><div class="sub">A room runs one plan or a default scene; picking it here moves it</div></div>
          <div class="chips wrap" style="padding:4px 0 2px">${this.s.enabledRooms.map((r) => {
            const other = taken(r.id); const sel = s.rooms.includes(r.id);
            const def = !other && r.default_scene ? this.s.scene(r.default_scene) : undefined;
            const now = other?.name || (def ? `Default ${def.name}` : "");
            return html`<button class="achip plain ${sel ? "sel" : "on-off"}" aria-pressed=${sel ? "true" : "false"} title=${now ? `Uses "${now}" now` : ""}
              @click=${() => this.s._patch({ rooms: sel ? s.rooms.filter((x) => x !== r.id) : [...s.rooms, r.id] })}>${this.s._roomName(r.id)}${now && !sel ? html`<small class="muted">&nbsp;· ${now}</small>` : nothing}</button>`;
          })}${this.s.enabledRooms.length === 0 ? html`<span class="muted small">Set up a room first</span>` : nothing}</div></div>
      </div>`;
  }

  /** Open the period sheet on a draft copy (-1 = new period). Nothing is stored until the page's Save. */
  _openPeriod(index: number) {
    const s = this.s._edit!.item as Schedule;
    const pool = this._planScenes(s);
    this._period = { index, draft: index < 0 ? { id: uid(), trigger: "time", time: "12:00", scene_id: pool[0]?.id || "" } : { ...s.periods[index] } };
  }

  _renderPeriodSheet() {
    const { index, draft: d } = this._period!;
    const s = this.s._edit!.item as Schedule;
    const set = (p: Partial<Period>) => (this._period = { index, draft: { ...d, ...p } });
    const close = () => (this._period = undefined);
    const toM = (t?: string) => { const [h, m] = (t || "00:00").split(":").map(Number); return h * 60 + m; };
    const toT = (m: number) => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    const kinds = ["time", "sunrise", "sunset", ...(["dawn", "dusk"].includes(d.trigger) ? [d.trigger] : [])];
    const o = d.offset || 0, sign = Math.sign(o), mag = Math.abs(o);
    const sid = samePeriod(d, s.periods[index]) ? this._savedPlanId(s) : undefined;
    const est = this._periodMinutes(d, sid);
    const dup = this._sameTime(s, est, index, sid);
    // A plan that mixes colour and white-only rooms groups its colour scenes
    const pool = this._planScenes(s);
    const whiteRooms = s.rooms.filter((r) => !this.s._rs(r)?.color_capable);
    const colour = pool.filter((sc) => this.s._isColor(sc)), plain = pool.filter((sc) => !this.s._isColor(sc));
    const mixed = whiteRooms.length > 0 && whiteRooms.length < s.rooms.length && colour.length > 0;
    const opt = (sc: Scene) => html`<button class="sopt ${sc.id === d.scene_id ? "sel" : ""}" aria-pressed=${sc.id === d.scene_id ? "true" : "false"}
      style="--sc:${sceneTint(sc)}" @click=${() => set({ scene_id: sc.id })}><span class="orb"></span><span class="nm">${sc.name}</span></button>`;
    return html`<lm-dialog heading=${index < 0 ? "New period" : "Edit period"} @closed=${close}>
      <div class="sect" style="margin-top:0">When</div>
      <div class="segc">${kinds.map((k) => html`<button class=${d.trigger === k ? "sel" : ""} @click=${() => d.trigger !== k && set(k === "time"
        ? { trigger: "time", time: est !== null ? toT(Math.round(est / 15) * 15) : "12:00", offset: 0 } : { trigger: k as Period["trigger"], offset: d.trigger === "time" ? 0 : o })}>${humanize(k)}</button>`)}</div>
      ${d.trigger === "time" ? html`
        <div class="timebox"><button aria-label="15 minutes earlier" @click=${() => set({ time: toT(toM(d.time) - 15) })}>−</button>
          <input type="time" aria-label="Time" .value=${d.time || "12:00"} @change=${(e: any) => e.target.value && set({ time: e.target.value })} />
          <button aria-label="15 minutes later" @click=${() => set({ time: toT(toM(d.time) + 15) })}>+</button></div>
        <div class="muted small" style="text-align:center">Steps of 15 minutes; tap the time to type it</div>`
      : html`
        <div class="stepper"><button aria-label="15 minutes less" @click=${() => set({ offset: (sign || -1) * Math.max(0, mag - 15) })}>−</button>
          <div class="v">${mag} min</div>
          <button aria-label="15 minutes more" @click=${() => set({ offset: (sign || -1) * (mag + 15) })}>+</button></div>
        <div class="segc">${[[-1, "Before"], [0, "At"], [1, "After"]].map(([v, l]) => html`<button class=${sign === v ? "sel" : ""}
          @click=${() => set({ offset: (v as number) * (v ? mag || 30 : 0) })}>${l}</button>`)}</div>
        ${est !== null ? html`<div class="muted small" style="text-align:center">Today that's ${this._clock(est)}</div>` : this._skippedToday(d, sid) ? html`<div class="muted small">Skipped today</div>` : nothing}`}
      ${dup.length ? html`<div class="dupbox"><ha-icon icon="mdi:alert-outline"></ha-icon><span class="grow">${this._sameTimeText(dup)}.</span>
        <button class="btn small" @click=${() => d.trigger === "time" ? set({ time: toT(toM(d.time) + 15) }) : set({ offset: o + 15 })}>15 min later</button></div>` : nothing}
      <div class="sect">Scene</div>
      ${mixed ? html`<div class="slist">${plain.map(opt)}</div>
        <div class="sect">Colour rooms only</div>
        <div class="muted small" style="padding:0 4px;margin-top:-6px">White-only rooms (${whiteRooms.map((r) => this.s._roomName(r)).join(", ")}) get the scene's white instead.</div>
        <div class="slist">${colour.map(opt)}</div>`
      : html`<div class="slist">${pool.map(opt)}</div>`}
      <div slot="footer" class="row grow">
        ${index >= 0 ? html`<button class="btn danger" @click=${() => { this.s._patch({ periods: s.periods.filter((_, j) => j !== index) }); close(); }}>Remove</button>` : nothing}
        <span class="grow"></span>
        <button class="btn" @click=${close}>Cancel</button>
        <button class="btn primary" ?disabled=${!d.scene_id} @click=${() => {
          const periods = [...s.periods]; if (index < 0) periods.push(d); else periods[index] = d;
          this.s._patch({ periods }); close(); }}>Done</button>
      </div>
    </lm-dialog>`;
  }

  /** Save a plan; a room can follow only one plan, so it is removed from any other first. */
  async _saveSchedule(s: Schedule) {
    // A room can only follow one schedule: remove it from others.
    for (const o of this.s.schedules) {
      if (o.id === s.id) continue;
      const rooms = o.rooms.filter((r) => !s.rooms.includes(r));
      if (rooms.length !== o.rooms.length) await this.hass.callWS({ type: "light_manager/save", collection: "schedules", item: { ...o, rooms } });
    }
    await this.s._save("schedules", s);
  }
}

reactive(PlansView, ["_period"]);
