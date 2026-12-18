/**
 * Controls (bindings; shown to users as "Controls"): the list, the editor for each source type (button/remote with
 * press-to-detect, motion/door, TV/media, entity state, advanced) and its action settings.
 */

import { html, nothing } from "lit";
import type { ActionType, Binding, BindingKind } from "../types";
import { sceneColor, friendly, entityArea, areaName, humanize, errText } from "../util";
import { reactive, type Coll } from "../store";
import { View } from "./view";

export const ACTIONS: { id: ActionType; label: string; icon: string; hint: string }[] = [
  { id: "toggle", label: "Toggle", icon: "mdi:toggle-switch-outline", hint: "On with the current scene, or off" },
  { id: "on", label: "On", icon: "mdi:lightbulb-on-outline", hint: "On with current scene (or a fixed one)" },
  { id: "off", label: "Off", icon: "mdi:lightbulb-off-outline", hint: "Turn rooms off" },
  { id: "scene", label: "Set scene", icon: "mdi:palette", hint: "Apply a scene (stays until lights go off)" },
  { id: "cycle", label: "Cycle scenes", icon: "mdi:sync", hint: "Step through a list of scenes" },
  { id: "dim_up", label: "Brighter", icon: "mdi:brightness-7", hint: "Step brightness up" },
  { id: "dim_down", label: "Dimmer", icon: "mdi:brightness-5", hint: "Step brightness down" },
  { id: "auto", label: "Auto", icon: "mdi:calendar-clock", hint: "Go back to Auto: the room's daily plan or default scene" },
];

export const KINDS: { id: BindingKind; label: string; icon: string; hint: string }[] = [
  { id: "device", label: "Button / remote", icon: "mdi:remote", hint: "Any device trigger HA knows (Hue, ZHA, Z2M, Z-Wave…)" },
  { id: "event", label: "Event entity", icon: "mdi:gesture-double-tap", hint: "event.* entities, filtered by press type" },
  { id: "state", label: "Switch / entity", icon: "mdi:light-switch", hint: "React when an entity changes state" },
  { id: "motion", label: "Motion / door", icon: "mdi:motion-sensor", hint: "On when motion/presence/door opens, off after a delay" },
  { id: "media", label: "TV / media player", icon: "mdi:television-play", hint: "Change scenes when playing, paused or idle" },
  { id: "trigger", label: "Advanced", icon: "mdi:code-json", hint: "Raw Home Assistant triggers (JSON)" },
];

export const MEDIA_STATES: { id: string; label: string; icon: string }[] = [
  { id: "playing", label: "Playing", icon: "mdi:play" },
  { id: "paused", label: "Paused", icon: "mdi:pause" },
  { id: "idle", label: "Idle / stopped", icon: "mdi:stop" },
  { id: "off", label: "Off / standby", icon: "mdi:power" },
];

/** Devices whose main entities are one of these are that thing, not a button (matches buttons.py). */
const NOT_BUTTONS = ["light", "media_player", "cover", "climate", "lock", "fan", "vacuum", "valve", "water_heater", "camera",
  "alarm_control_panel", "humidifier", "lawn_mower", "siren"];

export class ControlsView extends View {
  /** Device triggers per device id, loaded when a device is picked. */
  declare _devTriggers: Record<string, any[]>;
  /** Device search text in the control editor. */
  declare _devQuery: string;
  /** "Press a button" detection while it listens (until 0 = stopped). */
  declare _detect?: { until: number; found?: string };
  /** Control editor: the advanced source kinds (event, trigger) are shown. */
  declare _advKinds?: boolean;
  /** Control editor: show "Device offline" and entity-state triggers too. */
  declare _moreTrig?: boolean;
  /** Control editor: the name last filled in from a device, so a device change can replace it. */
  _autoNameVal?: string;
  _detectUnsub?: () => void;
  _hiddenCat = new Set<string>();

  constructor(...a: ConstructorParameters<typeof View>) {
    super(...a);
    this._devTriggers = {};
    this._devQuery = "";
  }

  editorOpened(_coll: Coll, item: any) {
    this._stopDetect(); this._detect = undefined; this._advKinds = ["event", "trigger"].includes(item?.kind);
    this._moreTrig = false; this._autoNameVal = undefined;
  }

  editorClosed() { this._stopDetect(); }

  disconnected() { this._stopDetect(); }

  _stopDetect() {
    this._detectUnsub?.();
    this._detectUnsub = undefined;
    if (this._detect) this._detect = { ...this._detect, until: 0 };
  }

  _renderControls() {
    return html`
      <div class="sect"><span class="grow">Controls</span>
        <button class="add" @click=${() => this._newBinding([])}><ha-icon icon="mdi:plus"></ha-icon>Add control</button></div>
      ${this.s.bindings.length === 0 ? this.s._empty("mdi:gesture-tap-button", "No controls yet. Add a wall switch, remote, motion or door sensor, or TV.") : nothing}
      ${this.s.bindings.map((b) => this._bindingPill(b))}`;
  }

  /** One control as a pill: icon, name, "source → action → room", on/off switch. Tap edits. */
  _bindingPill(b: Binding, showRooms = true) {
    const kind = KINDS.find((k) => k.id === b.kind);
    const isDoor = b.kind === "motion" && (b.config?.entities || []).some((e: string) => ["door", "opening", "garage_door"].includes(this.hass.states[e]?.attributes?.device_class));
    const icon = b.kind === "motion" ? (isDoor ? "mdi:door-open" : "mdi:motion-sensor") : b.kind === "media" ? "mdi:television" : kind?.icon || "mdi:remote";
    const off = b.enabled === false;
    const src = b.kind === "device" ? this._triggerLabel(b.config?.trigger || {}) : this._sourceLabel(b);
    return html`<div class="pill tall bindrow ${off ? "off" : ""}" style="padding-right:12px">
      <span class="badge"><ha-icon icon=${icon}></ha-icon></span>
      <button class="txt" style="text-align:left" @click=${() => this.s._open("bindings", b)}>
        <div class="name">${b.name || "Untitled"}</div>
        <div class="flowl"><span>${src}</span>→<span class="step">${this._actionLabel(b)}</span>${showRooms ? html`→<span class="step">${b.rooms.length ? b.rooms.map((r) => this.s._roomName(r)).join(", ") : "No rooms"}</span>` : nothing}</div>
      </button>
      <button class="sw lite" aria-pressed=${off ? "false" : "true"} aria-label=${b.name || "Switch"} @click=${() => this.s._save("bindings", { ...b, enabled: off })}><span></span></button>
    </div>`;
  }

  _sourceLabel(b: Binding): string {
    const c = b.config || {};
    switch (b.kind) {
      case "device": {
        const t = c.trigger || {};
        const dev = this.hass.devices?.[t.device_id];
        return `${dev?.name_by_user || dev?.name || "Device"} · ${this._triggerLabel(t)}`;
      }
      case "event": return `${friendly(this.hass, c.entity_id)}${c.event_types?.length ? ` · ${c.event_types.map(humanize).join(", ")}` : ""}`;
      case "state": return `${friendly(this.hass, c.entity_id)}${c.to ? ` → ${c.to}` : " changes"}`;
      case "motion": return `${(c.entities || []).map((e: string) => friendly(this.hass, e)).join(", ") || "Sensor"} · off after ${c.off_delay ?? 120}s`;
      case "media": return friendly(this.hass, c.entity_id || "") || "Media player";
      default: return `${(c.triggers || []).length} trigger(s)`;
    }
  }

  _actionLabel(b: Binding): string {
    if (b.kind === "media") {
      const st = b.config?.states || {};
      const parts = MEDIA_STATES.filter((m) => st[m.id] && st[m.id].type !== "none").map((m) => `${m.label.split(" ")[0]} → ${this._mediaActLabel(st[m.id])}`);
      return parts.join(", ") || "No actions";
    }
    if (b.kind === "motion") return `On${b.action.scene_id ? ` · ${this.s.scene(b.action.scene_id)?.name}` : " · current scene"}`;
    const a = ACTIONS.find((x) => x.id === b.action.type)?.label || b.action.type;
    if ((b.action.type === "scene" || b.action.type === "on") && b.action.scene_id) return `${a} · ${this.s.scene(b.action.scene_id)?.name || "?"}`;
    if (b.action.type === "cycle") return `${a} (${b.action.scenes?.length || this.s.scenes.length})`;
    return a;
  }

  _mediaActLabel(a: any): string {
    if (!a || a.type === "none") return "nothing";
    if (a.type === "scene") return this.s.scene(a.scene_id)?.name || "?";
    if (a.type === "auto") return "Auto";
    return humanize(a.type);
  }

  _triggerLabel(t: any): string {
    if (!t) return "";
    const parts = [humanize(t.type)];
    if (t.subtype != null && t.subtype !== "" && t.subtype !== t.type) {
      // Hue (and some others) use numeric subtypes for the button number.
      parts.push(typeof t.subtype === "number" || /^\d+$/.test(String(t.subtype)) ? `Button ${t.subtype}` : humanize(t.subtype));
    }
    if (t.entity_id) {
      // Newer HA references entities by registry id in device triggers.
      const eid = this.hass.states[t.entity_id] ? t.entity_id : this.s._regIds?.[t.entity_id];
      if (eid) parts.push(friendly(this.hass, eid));
    }
    return parts.filter(Boolean).join(" · ");
  }

  _sameTrigger(a: any, b: any) {
    if (!a || !b) return false;
    return ["device_id", "domain", "type", "subtype", "entity_id", "discovery_id"].every((k) => (a[k] ?? null) === (b[k] ?? null));
  }

  /** Load a device's trigger list (cached), plus the entity registry so entity triggers can be named. */
  async _loadTriggers(deviceId: string) {
    if (this._devTriggers[deviceId]) return;
    this._devTriggers = { ...this._devTriggers, [deviceId]: [] };
    if (!this.s._regIds) {
      try {
        const reg = await this.hass.callWS({ type: "config/entity_registry/list" });
        this.s._regIds = Object.fromEntries(reg.map((e: any) => [e.id, e.entity_id]));
        this._hiddenCat = new Set(reg.filter((e: any) => e.entity_category).flatMap((e: any) => [e.id, e.entity_id]));
      } catch { this.s._regIds = {}; }
    }
    try {
      const res = await this.hass.callWS({ type: "device_automation/trigger/list", device_id: deviceId });
      this._devTriggers = { ...this._devTriggers, [deviceId]: Array.isArray(res) ? res : [] };
      this._autoPress(deviceId);
    } catch {
      this._devTriggers = { ...this._devTriggers, [deviceId]: [] };
    }
  }

  /** Summary parts for the editor's summary line: [text, missing?, scroll target]. */
  _summaryParts(b: Binding): [string, boolean, string][] {
    const c = b.config || {};
    let src: [string, boolean, string];
    if (b.kind === "device") {
      const dev = this.hass.devices?.[c.trigger?.device_id || c._device_id];
      src = !dev ? ["Pick a button", true, "source"] : !c.trigger ? ["Pick which press", true, "press"]
        : [`${dev.name_by_user || dev.name} · ${this._triggerLabel(c.trigger)}`, false, "source"];
    } else if (b.kind === "motion") {
      src = (c.entities || []).length ? [this._sourceLabel(b), false, "source"] : ["Pick a sensor", true, "source"];
    } else if (b.kind === "trigger") {
      src = [this._sourceLabel(b), false, "source"];
    } else {
      src = c.entity_id ? [this._sourceLabel(b), false, "source"] : ["Pick an entity", true, "source"];
    }
    const needScene = b.action.type === "scene" && !b.action.scene_id && b.kind !== "motion" && b.kind !== "media";
    const act: [string, boolean, string] = needScene ? ["Pick a scene", true, "action"] : [this._actionLabel(b), false, "action"];
    const rooms: [string, boolean, string] = b.rooms.length ? [b.rooms.map((r) => this.s._roomName(r)).join(", "), false, "rooms"] : ["Pick a room", true, "rooms"];
    return [src, act, rooms];
  }

  _scrollToStep(step: string) {
    this.s.host.renderRoot.querySelector(`[data-step="${step}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** Control editor page: name, summary line, 1 source, 2 action/behaviour, 3 rooms. */
  _bindingEditor(b: Binding) {
    const setCfg = (p: Record<string, any>) => this.s._patch({ config: { ...b.config, ...p } });
    const setAct = (p: Record<string, any>) => this.s._patch({ action: { ...b.action, ...p } });
    const parts = this._summaryParts(b);
    const kinds = KINDS.filter((k) => this._advKinds || ["device", "motion", "media", "state"].includes(k.id) || b.kind === k.id);
    const freshConfig = (kind: BindingKind) => kind === "motion" ? { entities: [], off_delay: 120 }
      : kind === "media" ? this._mediaDefaults() : {};
    return html`
      <input class="fieldbig" type="text" aria-label="Name" placeholder=${this.s._edit?.isNew ? "Name (filled in from the device)" : "Name"} .value=${b.name}
        @input=${(e: any) => this.s._patch({ name: e.target.value })} />
      <div class="summary">${parts.map(([t, miss, step], i) => html`${i ? html`<span class="ar">→</span>` : nothing}<button class="sc ${miss ? "miss" : ""}"
        @click=${() => this._scrollToStep(step)}>${t}</button>`)}</div>
      <div class="stephead" data-step="source">1 · Source</div>
      <div class="kinds">${kinds.map((k) => html`<button class="kind ${b.kind === k.id ? "on" : ""}"
          @click=${() => b.kind !== k.id && this.s._patch({ kind: k.id, config: freshConfig(k.id) })}>
        <ha-icon icon=${k.icon}></ha-icon><b>${k.label}</b><small>${k.hint}</small></button>`)}</div>
      ${!this._advKinds && !["event", "trigger"].includes(b.kind) ? html`<button class="linkbtn small" @click=${() => (this._advKinds = true)}>Advanced sources (event entities, raw triggers)…</button>` : nothing}
      ${this._sourceEditor(b, setCfg)}
      <div class="stephead" data-step="action">2 · ${b.kind === "motion" || b.kind === "media" ? "Behaviour" : "Action"}</div>
      ${b.kind === "motion" ? this._motionEditor(b, setCfg, setAct) : b.kind === "media" ? this._mediaEditor(b, setCfg) : this._actionEditor(b, setAct)}
      <div class="stephead" data-step="rooms">3 · Rooms</div>
      <div class="chips wrap">${this.s.enabledRooms.map((r) => {
        const sel = b.rooms.includes(r.id);
        return html`<button class="achip plain ${sel ? "sel" : "on-off"}" aria-pressed=${sel ? "true" : "false"} @click=${() => this.s._patch({ rooms: sel ? b.rooms.filter((x) => x !== r.id) : [...b.rooms, r.id] })}>${this.s._roomName(r.id)}</button>`;
      })}${this.s.enabledRooms.length === 0 ? html`<span class="muted small">Create a room first</span>` : nothing}</div>`;
  }

  /** Source settings per kind; buttons/remotes offer press-to-detect and a filtered device list. */
  _sourceEditor(b: Binding, setCfg: (p: any) => void) {
    const c = b.config || {};
    switch (b.kind) {
      case "device": {
        const devId = c.trigger?.device_id || c._device_id;
        const dev = devId ? this.hass.devices?.[devId] : undefined; // its triggers load in willUpdate
        const roomAreas = new Set(b.rooms.map((r) => this.s.room(r)?.area_id).filter(Boolean));
        const q = this._devQuery.toLowerCase();
        const devs = (Object.values(this.hass.devices || {}) as any[])
          .filter((d) => this._isButtonDevice(d.id))
          .map((d) => ({ id: d.id, name: d.name_by_user || d.name || d.id, area: areaName(this.hass, d.area_id), near: roomAreas.has(d.area_id) }))
          .filter((d) => !q || `${d.name} ${d.area}`.toLowerCase().includes(q))
          .sort((a, b2) => Number(b2.near) - Number(a.near) || a.name.localeCompare(b2.name));
        const detecting = !!this._detect && Date.now() < this._detect.until;
        return html`
          ${dev ? html`<div class="glist"><div class="rowi"><span class="ic"><ha-icon icon="mdi:remote"></ha-icon></span>
              <div class="txt"><div class="name">${dev.name_by_user || dev.name}</div><div class="sub">${areaName(this.hass, dev.area_id)}</div></div>
              <button class="btn small" @click=${() => { if (b.name && b.name === (dev.name_by_user || dev.name)) this._autoNameVal = b.name; setCfg({ trigger: undefined, _device_id: undefined }); }}>Change</button></div></div>`
            : html`
              <button class="btn primary detect ${detecting ? "pulse" : ""}" @click=${() => (detecting ? this._stopDetect() : this._startDetect())}>
                <ha-icon icon=${detecting ? "mdi:radar" : "mdi:gesture-tap"}></ha-icon>${detecting ? "Press the button now… (tap to stop)" : "Press-to-detect: press the button you want to use"}</button>
              <div class="muted small">…or pick it from the list${roomAreas.size ? " (devices in this room first)" : ""}:</div>
              <input type="text" placeholder="Search buttons and remotes…" .value=${this._devQuery} @input=${(e: any) => (this._devQuery = e.target.value)} />
              <div class="devlist">${devs.slice(0, 60).map((d) => html`<button class="item" @click=${() => this._pickDevice(b, d.id)}>
                <span class="grow">${d.name}${d.near ? html` <span class="chip tiny">this room</span>` : nothing}</span><small class="muted">${d.area}</small></button>`)}
                ${devs.length === 0 ? html`<div class="muted small pad">No buttons or remotes found. Use "Advanced sources" for other devices.</div>` : nothing}</div>`}
          ${devId ? this._pressPicker(devId, c, setCfg) : nothing}`;
      }
      case "event": {
        const types: string[] = this.hass.states[c.entity_id]?.attributes?.event_types || [];
        const sel: string[] = c.event_types || [];
        return html`<lm-entity-picker .hass=${this.hass} .domains=${["event"]} .value=${c.entity_id}
            @value-changed=${(e: any) => setCfg({ entity_id: e.detail.value, event_types: [] })}></lm-entity-picker>
          ${types.length ? html`<div class="muted small">Press types (none selected = any)</div>
            <div class="row wrap">${types.map((t) => html`<button class="chip click ${sel.includes(t) ? "sel" : ""}"
              @click=${() => setCfg({ event_types: sel.includes(t) ? sel.filter((x) => x !== t) : [...sel, t] })}>${humanize(t)}</button>`)}</div>` : nothing}`;
      }
      case "state":
        return html`<lm-entity-picker .hass=${this.hass} .domains=${["switch", "input_boolean", "binary_sensor", "input_button", "button", "sensor", "input_select", "select", "media_player", "person", "device_tracker"]}
            .value=${c.entity_id} @value-changed=${(e: any) => setCfg({ entity_id: e.detail.value })}></lm-entity-picker>
          <div class="glist"><div class="rowi"><div class="txt"><div class="name">When it changes to</div><div class="sub">Blank = any change</div></div>
            <input class="rowin wide" type="text" placeholder="on / off / home…" aria-label="When it changes to" .value=${c.to || ""} @input=${(e: any) => setCfg({ to: e.target.value || undefined })} /></div></div>`;
      case "media":
        return html`<lm-entity-picker .hass=${this.hass} .domains=${["media_player"]} .value=${c.entity_id}
          @value-changed=${(e: any) => setCfg({ entity_id: e.detail.value })}></lm-entity-picker>`;
      case "motion":
        return html`<lm-entity-picker multiple .hass=${this.hass} .domains=${["binary_sensor"]}
            .filter=${(e: string) => ["motion", "occupancy", "presence", "moving", "door", "opening", "garage_door", "window", undefined].includes(this.hass.states[e]?.attributes?.device_class) || (c.entities || []).includes(e)}
            .value=${c.entities || []} @value-changed=${(e: any) => setCfg({ entities: e.detail.value })}></lm-entity-picker>`;
      default:
        return html`<label class="field">Triggers (JSON list, same format as automation triggers)
          <textarea .value=${JSON.stringify(c.triggers || [{ trigger: "state", entity_id: "", to: "on" }], null, 2)}
            @change=${(e: any) => { try { setCfg({ triggers: JSON.parse(e.target.value) }); } catch { this.s._saveError = "Triggers: invalid JSON"; } }}></textarea></label>`;
    }
  }

  /**
   * A device's triggers split into real button presses (no entity, not "device offline") and the rest
   * ("Device offline" and entity-state triggers), which sit behind "More triggers…". Hidden-category entities are left out.
   */
  _pressGroups(devId: string): { presses: any[]; more: any[] } {
    const all = (this._devTriggers[devId] || []).filter((t) => !t.entity_id || !this._hiddenCat.has(t.entity_id));
    const isMore = (t: any) => !!t.entity_id || /offline|unavailable/i.test(`${t.type ?? ""} ${t.subtype ?? ""}`);
    return { presses: all.filter((t) => !isMore(t)), more: all.filter(isMore) };
  }

  /** When a device is picked without a press, pre-select its most likely one (the first real button press). */
  _autoPress(devId: string) {
    const cur = this.s._edit?.coll === "bindings" ? (this.s._edit.item as Binding) : undefined;
    if (!cur || cur.kind !== "device" || cur.config?.trigger || cur.config?._device_id !== devId) return;
    const t = this._bestPress(this._pressGroups(devId).presses);
    if (t) this.s._patch({ config: { ...cur.config, trigger: t } });
  }

  /** Most likely press: short press/release first (not "initial" or long), then the lowest button number. */
  _bestPress(presses: any[]): any {
    const score = (t: any) => {
      const txt = `${t.type ?? ""} ${t.subtype ?? ""}`.toLowerCase();
      const short = /short|single|click|press_release|remote_button_short/.test(txt) && !/long|hold|double|triple|initial/.test(txt) ? 0 : 1;
      const num = Number((String(t.subtype ?? "").match(/\d+/) || [])[0] ?? 99);
      return short * 1000 + (Number.isFinite(num) ? num : 99);
    };
    return [...presses].sort((a, b) => score(a) - score(b))[0];
  }

  /** "Which press?": a clear sub-step with a hint and an outlined chip row until a press is chosen. */
  _pressPicker(devId: string, c: Record<string, any>, setCfg: (p: any) => void) {
    const { presses, more } = this._pressGroups(devId);
    const chosen = !!c.trigger;
    const showMore = this._moreTrig || more.some((t) => this._sameTrigger(t, c.trigger));
    const chip = (t: any) => html`<button class="chip click ${this._sameTrigger(t, c.trigger) ? "sel" : ""}" aria-pressed=${this._sameTrigger(t, c.trigger) ? "true" : "false"}
      @click=${() => setCfg({ trigger: t, _device_id: devId })}>${this._triggerLabel(t)}</button>`;
    const loaded = this._devTriggers[devId];
    return html`<div class="presspick ${chosen ? "" : "pending"}" data-press>
      <div class="presshead">${this._detect?.found ? html`<b class="found">Detected!</b> ` : nothing}Which press?</div>
      ${chosen ? nothing : html`<div class="muted small">Pick the button press that should control the lights</div>`}
      <div class="row wrap presschips">${presses.map(chip)}
        ${showMore ? more.map(chip) : nothing}
        ${loaded?.length === 0 ? html`<span class="muted small">This device has no triggers.</span>` : nothing}</div>
      ${more.length && !showMore ? html`<button class="linkbtn small" @click=${() => (this._moreTrig = true)}>More triggers…</button>` : nothing}
    </div>`;
  }

  /** Choosing a device fills in the name and room from its area if they're empty. */
  _pickDevice(b: Binding, devId: string, trigger?: any) {
    const dev = this.hass.devices?.[devId];
    const areaRoom = this.s.enabledRooms.find((r) => r.area_id && r.area_id === dev?.area_id);
    const devName = dev?.name_by_user || dev?.name || "";
    const autoName = !b.name || b.name === this._autoNameVal; // user hasn't typed their own name
    if (autoName) this._autoNameVal = devName;
    this._devQuery = "";
    this.s._patch({
      config: { ...b.config, _device_id: devId, ...(trigger ? { trigger } : {}) },
      ...(autoName ? { name: devName } : {}),
      ...(b.rooms.length || !areaRoom ? {} : { rooms: [areaRoom.id] }),
    });
    if (!trigger) this._loadTriggers(devId).then(() => this._autoPress(devId));
  }

  /** The control editor shows a device: load its triggers (once) before it renders the press picker. */
  willUpdate() {
    const b = this.s._edit?.coll === "bindings" ? (this.s._edit.item as Binding) : undefined;
    const devId = b?.kind === "device" ? b.config?.trigger?.device_id || b.config?._device_id : undefined;
    if (devId && !this._devTriggers[devId]) this._loadTriggers(devId);
  }

  /** Listen to HA events for 30 s and pick the first button press seen. */
  async _startDetect() {
    this._stopDetect();
    this._detect = { until: Date.now() + 30000 };
    let cancelled = false; // stopped (or the editor closed) before the subscription was ready
    const timer = window.setTimeout(() => this._stopDetect(), 30000);
    this._detectUnsub = () => { cancelled = true; clearTimeout(timer); };
    let unsub: (() => void) | undefined;
    try {
      unsub = await this.hass.connection.subscribeEvents((ev: any) => {
        if (cancelled) return;
        const d = ev.data || {};
        let devId: string | undefined;
        let eventEntity: string | undefined;
        let eventType: string | undefined;
        if (ev.event_type === "state_changed") {
          const id: string = d.entity_id || "";
          if (id.startsWith("event.") && d.old_state && d.old_state.state !== "unavailable" && d.new_state?.state !== "unavailable") {
            eventEntity = id;
            eventType = d.new_state?.attributes?.event_type;
          } else if (id.startsWith("sensor.") && /action|click/.test(id) && d.new_state?.state && d.new_state.state !== d.old_state?.state) {
            devId = this.hass.entities?.[id]?.device_id;
          } else return;
        } else if (d.device_id && /_event$|value_notification|button/.test(ev.event_type)) {
          devId = d.device_id;
        } else return;
        if (!devId && !eventEntity) return;
        this._stopDetect();
        const cur = this.s._edit?.coll === "bindings" ? (this.s._edit.item as Binding) : undefined;
        if (!cur) return;
        if (eventEntity) {
          const areaRoom = this.s.enabledRooms.find((r) => r.area_id && r.area_id === entityArea(this.hass, eventEntity!));
          this.s._patch({ kind: "event", config: { entity_id: eventEntity, event_types: eventType ? [eventType] : [] },
            ...(cur.name ? {} : { name: friendly(this.hass, eventEntity) }), ...(cur.rooms.length || !areaRoom ? {} : { rooms: [areaRoom.id] }) });
          this._advKinds = true;
          this._detect = { until: 0, found: eventEntity };
          return;
        }
        this._loadTriggers(devId!).then(() => {
          if (this.s._edit?.coll !== "bindings") return; // the editor was closed meanwhile
          const triggers = this._devTriggers[devId!] || [];
          const match = triggers.find((t) => !t.entity_id && (t.type === d.type || t.type === d.command)
            && (t.subtype == null || String(t.subtype) === String(d.subtype ?? "")));
          this._pickDevice(this.s._edit.item, devId!, match);
          this._detect = { until: 0, found: devId };
        });
      });
    } catch (e) {
      clearTimeout(timer);
      if (!cancelled) { this._detectUnsub = undefined; this._detect = undefined; this.s._showToast(`Press-to-detect didn't start: ${errText(e)}`); }
      return;
    }
    const off = unsub!;
    if (cancelled) { off(); return; }
    this._detectUnsub = () => { cancelled = true; clearTimeout(timer); off(); };
  }

  _actionEditor(b: Binding, setAct: (p: any) => void) {
    const a = b.action;
    const fadeRow = ["toggle", "on", "off", "scene", "cycle"].includes(a.type) ? html`<div class="rowi"><div class="txt"><div class="name">Fade</div><div class="sub">Overrides the room and the default</div></div>
      <input class="rowin" type="number" min="0" step="0.5" placeholder="Default" aria-label="Fade seconds" .value=${a.fade == null ? "" : String(a.fade)}
        @change=${(e: any) => setAct({ fade: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })} /><span class="val">s</span></div>` : nothing;
    return html`
      <div class="actions">${ACTIONS.map((x) => html`<button class="kind small ${a.type === x.id ? "on" : ""}" title=${x.hint} @click=${() => setAct({ type: x.id })}>
        <ha-icon icon=${x.icon}></ha-icon><b>${x.label}</b></button>`)}</div>
      <div class="muted small">${ACTIONS.find((x) => x.id === a.type)?.hint}</div>
      ${a.type === "cycle" ? html`<div class="muted small">Scenes to cycle (none = all, in order)</div>
        <div class="row wrap" data-cycle>${[...this.s.scenes, ...this.s._extForRooms(b.rooms).map((x) => this.s._extScene(x))].map((s) => {
          const list = a.scenes || []; const sel = list.includes(s.id);
          return html`<button class="chip click ${sel ? "sel" : ""}" @click=${() => setAct({ scenes: sel ? list.filter((x) => x !== s.id) : [...list, s.id] })}>
            <span class="dot" style="background:${sceneColor(s)}"></span>${sel ? `${list.indexOf(s.id) + 1}. ` : ""}${s.ext ? this.s._extLabel(s.ext) : s.name}</button>`;
        })}</div>` : nothing}
      ${a.type === "dim_up" || a.type === "dim_down" ? this.s._slider("Step", a.step ?? 20, 5, 50, (v) => setAct({ step: v }), "%") : nothing}
      ${["on", "toggle", "scene"].includes(a.type) || fadeRow !== nothing ? html`<div class="glist">
        ${a.type === "on" || a.type === "toggle" ? html`<div class="rowi"><div class="txt"><div class="name">Scene</div></div>
          <div class="rowsel">${this.s._sceneSelect(a.scene_id, (v) => setAct({ scene_id: v }), "Auto", b.rooms)}</div></div>` : nothing}
        ${a.type === "scene" ? html`<div class="rowi"><div class="txt"><div class="name">Scene</div></div>
          <div class="rowsel">${this.s._sceneSelect(a.scene_id, (v) => setAct({ scene_id: v }), "Choose…", b.rooms)}</div></div>
          <div class="rowi"><div class="txt"><div class="name">Keep this scene</div></div><div class="rowsel">
            <select aria-label="Keep this scene" @change=${(e: any) => setAct({ hold: e.target.value })}>
              ${[["until_off", "Until the lights go off"], ["until_next_period", "Until the next plan change"], ["until_released", "Until handed back"]].map(
                ([v, l]) => html`<option value=${v} ?selected=${(a.hold || "until_off") === v}>${l}</option>`)}
            </select></div></div>` : nothing}
        ${fadeRow}
      </div>` : nothing}
      ${["on", "toggle", "scene", "cycle"].includes(a.type) ? this._extNote(b) : nothing}`;
  }

  /** Under a scene picker: where the Hue and HA scenes come from. */
  _extNote(b: Binding) {
    return html`<div class="muted small">${b.rooms.length > 1
      ? "Hue and Home Assistant scenes are listed when they're starred in every room of this control."
      : "Hue and Home Assistant scenes are listed once they're starred in the room's scene list."}</div>`;
  }

  _mediaDefaults() {
    return {
      only_if_on: true, priority: "tv",
      delays: { playing: 0, paused: 1, idle: 3, off: 3 },
      states: { playing: { type: "none" }, paused: { type: "none" }, idle: { type: "auto" }, off: { type: "auto" } },
    };
  }

  _mediaEditor(b: Binding, setCfg: (p: any) => void) {
    const c = b.config;
    const states = c.states || {};
    const inputs = this.hass.states[c.entity_id]?.attributes?.source_list;
    const setState = (id: string, v: string) => {
      const a = v.startsWith("scene:") ? { type: "scene", scene_id: v.slice(6) } : { type: v };
      setCfg({ states: { ...states, [id]: a } });
    };
    const val = (a: any) => (!a ? "none" : a.type === "scene" ? `scene:${a.scene_id}` : a.type);
    return html`<div class="glist">
      <div class="rowi"><div class="txt"><div class="name">Player priority</div>
        <div class="sub">TV takes over from music. Manual changes come first.</div></div>
        <div class="rowsel"><select aria-label="Player priority" @change=${(e: any) => setCfg({ priority: e.target.value })}>
          <option value="tv" ?selected=${c.priority === "tv"}>TV</option>
          <option value="music" ?selected=${c.priority !== "tv"}>Music</option>
        </select></div></div>
      <div class="rowbody">
        <label class="small">Only on these inputs
          <input type="text" class="field" placeholder="Any input" .value=${(c.sources || []).join(", ")}
            @change=${(e: any) => setCfg({ sources: e.target.value.split(",").map((v: string) => v.trim()).filter(Boolean) })} /></label>
        <div class="muted small">Separate input names with commas. ${Array.isArray(inputs) ? inputs.join(", ") : ""}</div>
      </div>
      ${MEDIA_STATES.map((m) => html`<div class="rowi"><span class="ic"><ha-icon icon=${m.icon}></ha-icon></span><div class="txt"><div class="name">${m.label}</div></div>
        <div class="rowsel"><select aria-label=${m.label} @change=${(e: any) => setState(m.id, e.target.value)}>
          <option value="none" ?selected=${val(states[m.id]) === "none"}>Do nothing</option>
          <option value="auto" ?selected=${val(states[m.id]) === "auto"}>Auto</option>
          <option value="off" ?selected=${val(states[m.id]) === "off"}>Turn off</option>
          <optgroup label="Scene">${this.s.scenes.map((s) => html`<option value="scene:${s.id}" ?selected=${val(states[m.id]) === `scene:${s.id}`}>${s.name}${s.type === "dynamic" ? " ✦" : ""}</option>`)}</optgroup>
          ${this.s._extOptions(this.s._extForRooms(b.rooms), val(states[m.id]), "scene:")}
        </select></div></div>`)}
      <details class="rowbody"><summary>Wait for a steady player state</summary>
        <div class="muted small">Skip brief pauses or stops. Zero acts straight away.</div>
        ${MEDIA_STATES.map((m) => html`<label class="rowi"><span class="txt">${m.label}</span>
          <input class="rowin" type="number" min="0" max="3600" step="0.5" aria-label="${m.label} delay"
            .value=${String(c.delays?.[m.id] ?? 0)} @change=${(e: any) => setCfg({ delays: { ...c.delays, [m.id]: Math.min(3600, Math.max(0, Number(e.target.value))) } })} /> s</label>`)}
      </details>
      <details class="rowbody" ?open=${!!c.power_entity}><summary>TV power sensor (optional)</summary>
        <div class="muted small">An off reading can confirm the TV stopped if the player is idle or disconnected. Power on alone won’t start a scene.</div>
        <lm-entity-picker .hass=${this.hass} .domains=${["binary_sensor", "switch", "input_boolean", "media_player"]}
          .value=${c.power_entity} @value-changed=${(e: any) => setCfg({ power_entity: e.detail.value || undefined })}></lm-entity-picker>
      </details>
      <div class="rowi"><div class="txt"><div class="name">Only when the lights are on</div><div class="sub">Leaves the room alone while it's off</div></div>
        <button class="sw" aria-pressed=${c.only_if_on !== false ? "true" : "false"} aria-label="Only when the lights are on" @click=${() => setCfg({ only_if_on: c.only_if_on === false })}><span></span></button></div>
      <div class="rowi"><div class="txt"><div class="name">Back to Auto after it stops for</div><div class="sub">Lights you've changed by hand are left alone</div></div>
        <input class="rowin" type="number" min="0" step="1" placeholder="Never" aria-label="Minutes" .value=${c.return_after == null ? "" : String(c.return_after)}
          @change=${(e: any) => setCfg({ return_after: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })} /><span class="val">min</span></div>
    </div>`;
  }

  _motionEditor(b: Binding, setCfg: (p: any) => void, setAct: (p: any) => void) {
    const c = b.config;
    const lux = !!c.lux_entity || this.s._scenePart === "lux";
    return html`<div class="glist">
      <div class="rowi"><div class="txt"><div class="name">Scene when the sensor turns lights on</div></div>
        <div class="rowsel">${this.s._sceneSelect(b.action.scene_id, (v) => setAct({ type: "on", scene_id: v }), "Auto", b.rooms)}</div></div>
      <div class="rowi"><div class="txt"><div class="name">Turn on when a door closes</div>
        <div class="sub">Start the off delay when it opens again</div></div>
        <button class="sw" aria-pressed=${String(!!c.inverted)} aria-label="Turn on when a door closes"
          @click=${() => setCfg({ inverted: !c.inverted })}><span></span></button></div>
      <div class="rowi"><div class="txt"><div class="name">${c.inverted ? "Turn off after open for" : "Turn off after clear for"}</div><div class="sub">Lights switched on by hand are never turned off by this sensor</div></div>
        <input class="rowin" type="number" min="0" step="1" aria-label="Seconds" .value=${String(c.off_delay ?? 120)}
          @change=${(e: any) => { const v = Math.max(0, Number(e.target.value) || 0); e.target.value = String(v); setCfg({ off_delay: v }); }} /><span class="val">s</span></div>
      <div class="rowi"><div class="txt"><div class="name">Maximum on-time</div><div class="sub">Even if the sensor stays active</div></div>
        <input class="rowin" type="number" min="0" max="10080" placeholder="None" aria-label="Maximum on-time"
          .value=${c.max_minutes ? String(c.max_minutes) : ""} @change=${(e: any) => setCfg({ max_minutes: Math.min(10080, Math.max(0, Number(e.target.value))) || undefined })} /> min</div>
      <div class="rowi"><div class="txt"><div class="name">Sunset to sunrise only</div>
        <div class="sub">If you also set a lux limit, both must match to turn on</div></div>
        <button class="sw" aria-pressed=${String(!!c.night_only)} aria-label="Sunset to sunrise only"
          @click=${() => setCfg({ night_only: !c.night_only })}><span></span></button></div>
      <div class="rowi"><div class="txt"><div class="name">Only below a lux limit</div><div class="sub">Uses an illuminance sensor</div></div>
        <button class="sw" aria-pressed=${lux ? "true" : "false"} aria-label="Only below a lux limit"
          @click=${() => { if (lux) { this.s._scenePart = undefined; setCfg({ lux_entity: undefined, lux_below: undefined }); } else this.s._scenePart = "lux"; }}><span></span></button></div>
      ${lux ? html`<div class="rowbody">
        <lm-entity-picker .hass=${this.hass} .domains=${["sensor"]} .filter=${(e: string) => this.hass.states[e]?.attributes?.device_class === "illuminance"}
          .value=${c.lux_entity} @value-changed=${(e: any) => setCfg({ lux_entity: e.detail.value })}></lm-entity-picker>
        <label class="row small">Below <input class="rowin" type="number" aria-label="Lux" .value=${c.lux_below ?? ""} @input=${(e: any) => setCfg({ lux_below: e.target.value === "" ? undefined : Number(e.target.value) })} /> lx</label></div>` : nothing}
      <div class="rowi"><div class="txt"><div class="name">Fade on</div><div class="sub">Overrides the room and the default</div></div>
        <input class="rowin" type="number" min="0" step="0.5" placeholder="Default" aria-label="Fade seconds" .value=${b.action.fade == null ? "" : String(b.action.fade)}
          @change=${(e: any) => setAct({ fade: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })} /><span class="val">s</span></div>
    </div>`;
  }

  _autoName(b: Binding): string {
    return b.name || this._sourceLabel(b);
  }

  _validBinding(b: Binding): string | null {
    const c = b.config || {};
    if (b.kind === "device" && !c.trigger) return c._device_id ? "Pick which button press to use" : "Pick a device and press type";
    if (!b.rooms.length) return "Pick at least one room";
    if ((b.kind === "event" || b.kind === "state" || b.kind === "media") && !c.entity_id) return "Pick an entity";
    if (b.kind === "motion" && (c.lux_entity || this.s._scenePart === "lux") && (!c.lux_entity || c.lux_below == null || c.lux_below < 0)) return "Pick an illuminance sensor and set a lux limit";
    if (b.kind === "motion" && !(c.entities || []).length) return "Pick a motion sensor";
    if (b.action.type === "scene" && !b.action.scene_id && b.kind !== "motion" && b.kind !== "media") return "Pick a scene";
    return null;
  }

  /** Heuristic: does this device look like a button/remote (event entities, action sensors, Zigbee/Z-Wave switches without lights)? */
  _isButtonDevice(devId: string): boolean {
    const dev = this.hass.devices?.[devId];
    if (!dev || dev.disabled_by || dev.entry_type === "service") return false;
    // the backend's list (events and press triggers, so remotes with only device triggers count too)
    const known = this.s._config?.button_devices;
    if (Array.isArray(known)) return known.includes(devId);
    // until it's ready: config and diagnostic entities never count, and covers, locks and the like aren't buttons
    const ents = (this._deviceEntities().get(devId) || []).filter((e) => !e.entity_category);
    if (ents.some((e) => e.entity_id.startsWith("event."))) return true;
    if (ents.some((e) => NOT_BUTTONS.includes(e.entity_id.split(".")[0]))) return false;
    if (/bridge|coordinator|router|gateway|hub/i.test(`${dev.model || ""} ${dev.name || ""}`)) return false;
    const platforms = new Set(ents.map((e) => e.platform));
    return ["zha", "hue", "deconz", "zwave_js", "mqtt", "matter", "lutron_caseta", "homekit_controller", "shelly"].some((p) => platforms.has(p))
      && ents.some((e) => e.entity_id.startsWith("switch.") || e.entity_id.startsWith("sensor.") && /action|button|click/.test(e.entity_id));
  }

  _newBinding(rooms: string[], preset: Partial<Binding> = {}) {
    this.s._open("bindings", { name: "", enabled: true, kind: "device", rooms, config: {}, action: { type: "toggle" }, ...preset }, true);
    const devId = preset.config?._device_id;
    if (devId && !preset.config?.trigger) this._loadTriggers(devId).then(() => this._autoPress(devId));
  }

  private _devEntsFor?: unknown;
  private _devEnts = new Map<string, any[]>();

  /** Entity registry entries per device id, rebuilt only when HA's entity registry changes. */
  _deviceEntities(): Map<string, any[]> {
    if (this._devEntsFor === this.hass.entities) return this._devEnts;
    const m = new Map<string, any[]>();
    for (const e of Object.values(this.hass.entities || {}) as any[]) {
      if (!e.device_id) continue;
      if (!m.has(e.device_id)) m.set(e.device_id, []);
      m.get(e.device_id)!.push(e);
    }
    this._devEntsFor = this.hass.entities;
    this._devEnts = m;
    return m;
  }

  // ---- devices found in a room's area
  _areaOf(entityId: string) { return entityArea(this.hass, entityId); }
}

reactive(ControlsView, ["_devTriggers", "_devQuery", "_detect", "_advKinds", "_moreTrig"]);
