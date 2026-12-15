/**
 * Settings page: default fades, backup (export, import with preview, undo), restore defaults and help,
 * plus the getting started guide, shown once on first open and from Help and the Rooms empty state.
 */

import { html, nothing } from "lit";
import { reactive } from "../store";
import { View } from "./view";
import { STATE_WORD, flagShort, netLine } from "../health";

const isRgb = (c: unknown) => Array.isArray(c) && c.length === 3 && c.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 255);
const isHex = (c: unknown) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);

/**
 * Where an import file holds a colour that isn't one: palettes (and recent colours) must be lists of
 * [r, g, b] (0-255), rgb_color an [r, g, b], and colour strings #rrggbb. Returns the path of the first bad one.
 */
export function badColour(v: unknown, path = ""): string | undefined {
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) { const bad = badColour(v[i], `${path}[${i}]`); if (bad) return bad; }
    return undefined;
  }
  if (!v || typeof v !== "object") return undefined;
  for (const [k, x] of Object.entries(v)) {
    const at = path ? `${path}.${k}` : k;
    if (x == null) continue;
    if (k === "palette" || k === "recent_colours") { if (!Array.isArray(x) || !x.every(isRgb)) return at; continue; }
    if (k === "rgb_color") { if (!isRgb(x)) return at; continue; }
    if ((k === "color" || k === "colour") && typeof x === "string") { if (!isHex(x)) return at; continue; }
    const bad = badColour(x, at);
    if (bad) return bad;
  }
  return undefined;
}

/** Getting started guide: five steps, each with the tab it jumps to, and two tips. Keep the copy short for phone screens. */
const GUIDE_STEPS: { icon: string; name: string; text: string }[] = [
  { icon: "mdi:sofa-outline", name: "Rooms", text: 'Choose the rooms to manage ("Set up more rooms"). Each uses the lights in its HA area.' },
  { icon: "mdi:calendar-clock", name: "Plans", text: 'Give each room a daily plan: it changes the scene through the day. "No plan" leaves a room to you.' },
  { icon: "mdi:palette", name: "Scenes", text: 'Open a room to pick a scene now; "Auto" goes back to the plan. Stars on the Scenes page make a scene a favourite in all rooms (or the ones you pick); stars in a room\'s scene list are just for that room and set the order on cards.' },
  { icon: "mdi:light-switch", name: "Controls", text: "Link wall switches, remotes, motion or door sensors and TVs so they control a room. For more, your own HA automations can use every scene: each is a scene entity." },
  { icon: "mdi:view-dashboard-outline", name: "Dashboard", text: 'Use "Make a dashboard" to add room cards to your Home Assistant dashboard.' },
];
const GUIDE_TIPS: [string, string][] = [
  ["mdi:gesture-swipe-horizontal", "Drag a room sideways to dim it."],
  ["mdi:undo-variant", 'Changed too much? Settings has Undo and "Restore defaults".'],
];

const sections = { rooms: "Rooms", scenes: "Scenes", schedules: "Daily plans", bindings: "Controls" } as const;
type Section = keyof typeof sections;
interface ImportReport {
  counts: Record<Section, number>;
  skipped: number;
  skipped_items: { collection: Section; name: string }[];
  ignored_settings: string[];
  can_apply: boolean;
  undo_id?: string;
}

function omissions(report: ImportReport) {
  return report.skipped + report.ignored_settings.length;
}

export class SettingsView extends View {
  declare _importPreview?: { data: object; report: ImportReport };
  private _fileRead = 0;
  declare _confirmRestore?: boolean;
  /** The getting started guide sheet is open. */
  declare _helpOpen?: boolean;

  /** Open the getting started guide; the first time, remember in Light Manager's settings that it was shown. */
  _openHelp() {
    this._helpOpen = true;
    const cfg = this.s._config;
    if (cfg && !cfg.settings?.guide_seen) {
      this.s._config = { ...cfg, settings: { ...cfg.settings, guide_seen: true } };
      this.hass.callWS({ type: "light_manager/settings", guide_seen: true }).catch(() => undefined); // only a reminder; shown again next time if this fails
    }
  }

  /** Settings page (cog in the app bar): grouped lists for General, Backup, Defaults and Help. */
  _renderSettings() {
    const st = this.s._config!.settings || {};
    const set = (p: Record<string, any>) => this.s._ws({ type: "light_manager/settings", ...p }, "Setting not saved");
    const fade = (label: string, key: "fade_on" | "fade_off") => html`<div class="rowi">
      <span class="ic"><ha-icon icon=${key === "fade_on" ? "mdi:lightbulb-on-outline" : "mdi:lightbulb-off-outline"}></ha-icon></span>
      <div class="txt"><div class="name">${label}</div><div class="sub">Default; rooms can override</div></div>
      <input type="number" style="width:84px" min="0" step="0.5" aria-label=${label} .value=${String(st[key] ?? 1)}
        @change=${(e: any) => { const v = Math.max(0, Number(e.target.value) || 0); e.target.value = String(v); set({ [key]: v }); }} />
      <span class="val">s</span></div>`;
    // What lights switched on elsewhere get
    const switchOn = (key: "switch_on_ha" | "switch_on_outside", icon: string, label: string, sub: string) => html`<div class="rowi wrapi">
      <span class="ic"><ha-icon icon=${icon}></ha-icon></span>
      <div class="txt"><div class="name">${label}</div><div class="sub">${sub}</div></div>
      <div class="seg mini" role="radiogroup" aria-label=${label}>${[["scene", "Give them the room's scene"], ["leave", "Leave them as they come on"]].map(([v, t]) =>
        html`<button role="radio" aria-checked=${(st[key] || "scene") === v} class=${(st[key] || "scene") === v ? "on" : ""}
          @click=${() => { this.s._config = { ...this.s._config!, settings: { ...st, [key]: v as "scene" | "leave" } }; set({ [key]: v }); }}>${t}</button>`)}</div></div>`;
    const undoLabel = { restore: "Undo restore defaults", import: "Undo last import" }[this.s._config!.undo_kind || ""] || "Undo last import or restore";
    const version = this.s._config!.version || "";
    return html`
      <div class="sect">General</div>
      <div class="glist">${fade("Fade on", "fade_on")}${fade("Fade off", "fade_off")}</div>
      <div class="glist">
        ${switchOn("switch_on_ha", "mdi:home-assistant", "Switched on from Home Assistant", "Dashboards, automations, scripts and voice assistants connected to Home Assistant.")}
        ${switchOn("switch_on_outside", "mdi:remote", "Switched on outside Home Assistant", "When lights are turned on from outside Home Assistant, for example the Hue app, a remote paired straight to the lights, or a voice assistant or other service linked to them directly.")}
      </div>
      <div class="glist"><button class="rowi" @click=${() => { this.s._settingsOpen = false; this.v.dashboard._startGen(); }}><span class="ic"><ha-icon icon="mdi:view-dashboard-outline"></ha-icon></span>
        <div class="txt"><div class="name">Make a dashboard</div><div class="sub">Light Manager cards for your rooms, in three steps</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button></div>
      ${this._renderHealth()}
      <div class="sect">Backup</div>
      <div class="glist">
        <button class="rowi" @click=${() => this._export()}><span class="ic"><ha-icon icon="mdi:cloud-upload-outline"></ha-icon></span>
          <div class="txt"><div class="name">Export settings</div><div class="sub">Rooms, scenes, plans and controls as a file</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
        <label class="rowi" style="cursor:pointer"><span class="ic"><ha-icon icon="mdi:restore"></ha-icon></span>
          <div class="txt"><div class="name">Import settings</div><div class="sub">Replace everything with an exported file</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon>
          <input type="file" accept="application/json,.json" hidden @change=${(e: any) => this._readImport(e)} /></label>
        ${this.s._config!.can_undo_import ? html`<button class="rowi" @click=${() => this._undoImport()}><span class="ic"><ha-icon icon="mdi:undo"></ha-icon></span>
          <div class="txt"><div class="name">${undoLabel}</div><div class="sub">Puts back the setup from before it</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>` : nothing}
      </div>
      ${this._importPreview ? this._renderImport(this._importPreview.report) : nothing}
      <div class="sect">Defaults</div>
      ${this._confirmRestore ? html`<div class="confirm">
          <div class="name" style="white-space:normal">Restore default scenes and plans?</div>
          <div class="sub">Resets the built-in scenes and daily plans to the latest defaults and brings back any you deleted. Your rooms, room settings and your own scenes and plans stay as they are. You can undo this.</div>
          <div class="row"><span class="grow"></span>
            <button class="btn" @click=${() => (this._confirmRestore = false)}>Cancel</button>
            <button class="btn primary" @click=${() => this._restoreDefaults()}>Restore</button></div>
        </div>`
        : html`<div class="glist"><button class="rowi" @click=${() => (this._confirmRestore = true)}><span class="ic"><ha-icon icon="mdi:backup-restore"></ha-icon></span>
            <div class="txt"><div class="name">Restore default scenes and plans</div><div class="sub">Keeps your rooms and your own scenes and plans</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button></div>`}
      <div class="sect">Help</div>
      <div class="glist">
        <button class="rowi" @click=${() => this._openHelp()}>
          <span class="ic"><ha-icon icon="mdi:help-circle-outline"></ha-icon></span><div class="txt"><div class="name">Getting started</div><div class="sub">Five steps to set up Light Manager</div></div><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>
        ${version ? html`<div class="rowi"><span class="ic"><ha-icon icon="mdi:information-outline"></ha-icon></span><div class="txt"><div class="name">Version</div></div><span class="val">${version}</span></div>` : nothing}
      </div>`;
  }

  /** Network health (e1): one line per light network Light Manager sends to, with the scenes noted while it was
   *  busy. Only our own commands are counted, so a network "is busy"; a scene never "caused" it. */
  _renderHealth() {
    const st = this.s._config!.status;
    const nets = (st.networks || []).filter((n) => n.lights > 0);
    if (!nets.length) return nothing;
    const flags = st.scene_flags || [];
    const icon = (state: string) => state === "healthy" ? "mdi:check-network-outline" : state === "strained" ? "mdi:speedometer-slow" : "mdi:alert-outline";
    return html`<div class="sect">Network health</div>
      <div class="glist nethealth">${nets.map((n) => {
        const busy = n.state !== "healthy" || n.throttled;
        const fl = flags.filter((f) => f.network === n.id);
        return html`<div class="rowi wrapi" data-net=${n.id}>
          <span class="ic ${busy ? "busy" : ""}"><ha-icon icon=${icon(n.state)}></ha-icon></span>
          <div class="txt"><div class="name">${n.name}</div><div class="sub" data-netline>${netLine(n)}</div>
            ${fl.length ? html`<div class="sub netflag">Changing scenes sending the most while it was busy:</div>` : nothing}
            ${fl.map((f) => html`<div class="sub netflag">${flagShort(f, f.scene_name || this.s.scene(f.scene_id)?.name || "A scene")}</div>`)}</div>
          <span class="val netstate ${busy ? "busy" : ""}">${n.throttled && n.state === "healthy" ? "Recovering" : STATE_WORD[n.state]}</span></div>`;
      })}
        <div class="rowi"><div class="txt"><div class="sub">Light Manager only counts its own commands, so other traffic can make a network busy too.
          Some bulbs report late or only when asked; for those it goes by whether commands get through and whether other devices drop out.
          When a network is busy, only changing scenes are slowed; picking scenes, switches and cards never wait.</div></div></div>
      </div>`;
  }

  /** Show the guide once, the first time the panel opens on this install (remembered in the backend settings). */
  /** The first render with a config: open the guide if it was never shown. */
  updated() {
    if (this.s._config && !this._guideChecked) {
      this._guideChecked = true;
      if (!this.s._config.settings?.guide_seen) this._openHelp();
    }
  }

  _guideChecked = false;



  /** The getting started guide: one phone screen, as a sheet. */
  _renderHelp() {
    const close = () => (this._helpOpen = false);
    return html`<lm-dialog heading="Getting started" @closed=${close}>
      <div class="guide">
        <p class="glede">Five steps to run your lights room by room:</p>
        <ol class="hsteps">${GUIDE_STEPS.map((s, i) => html`<li>
          <span class="gic"><ha-icon icon=${s.icon}></ha-icon></span>
          <div class="txt"><div class="gname">${i + 1}. ${s.name}</div><div class="gtext">${s.text}</div></div>
        </li>`)}</ol>
        <div class="gtips"><div class="gname">Tips</div>
          ${GUIDE_TIPS.map(([icon, t]) => html`<div class="gtip"><ha-icon icon=${icon}></ha-icon><span>${t}</span></div>`)}</div>
      </div>
      <div slot="footer" class="row grow"><button class="btn primary gotit" @click=${close}>Got it</button></div>
    </lm-dialog>`;
  }

  /** Restore default scenes/plans; Undo puts back the previous config (kept like an import). */
  async _restoreDefaults() {
    this._confirmRestore = false;
    const r: any = await this.s._ws({ type: "light_manager/restore_defaults" }, "Defaults not restored");
    if (!r) return;
    // say what changed
    const parts = [
      `${r.scenes_reset + r.scenes_added.length} default scenes reset${r.scenes_added.length ? ` (${r.scenes_added.join(", ")} added)` : ""}`,
      `${r.plans_reset + r.plans_added.length} plans${r.plans_added.length ? ` (${r.plans_added.join(", ")} added)` : ""}`,
      ...(r.scenes_removed.length || r.plans_removed.length ? [`removed ${[...r.scenes_removed, ...r.plans_removed].join(", ")}`] : []),
      ...(r.plans_renamed.length ? [`renamed ${r.plans_renamed.join(", ")}`] : []),
      ...(r.rooms_moved.length ? [`${r.rooms_moved.join(", ")} moved to Everyday`] : []),
      ...(r.scenes_kept.length ? [`kept ${r.scenes_kept.map((k: any) => `${k.name} (${k.why})`).join(", ")}`] : []),
      `favourites reset in ${r.favourites_reset} room${r.favourites_reset === 1 ? "" : "s"}`,
    ];
    this.s._showToast(`Defaults restored: ${parts.join("; ")}.`,
      () => this._restoreCopy(r.undo_id));
  }

  /** Download the configuration as JSON. */
  async _export() {
    const data = await this.s._ws({ type: "light_manager/export" }, "Export failed");
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `light-manager-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  _renderImport(report: ImportReport) {
    const skipped = omissions(report);
    return html`<div class="confirm" data-backup-preview>
      <strong>${report.can_apply ? "Replace your configuration?" : "This file needs fixing"}</strong>
      <table class="small"><thead><tr><th scope="col" style="text-align:left">Section</th><th scope="col">Now</th>
        <th scope="col">To import</th></tr></thead><tbody>
        ${(Object.keys(sections) as Section[]).map((key) => html`<tr>
          <td>${sections[key]}</td><td style="text-align:center">${Object.keys(this.s._config![key]).length}</td>
          <td style="text-align:center">${report.counts[key]}</td></tr>`)}
      </tbody></table>
      ${skipped ? html`<div role="alert" class="sub">
        <strong>${skipped} ${skipped === 1 ? "item will" : "items will"} be skipped</strong>
        <ul style="margin:6px 0;padding-inline-start:20px;overflow-wrap:anywhere">
          ${report.skipped_items.map((item) => html`<li>${sections[item.collection]} · ${item.name}</li>`)}
          ${report.ignored_settings.map((key) => html`<li>Settings · ${key}</li>`)}
        </ul>
        ${report.can_apply ? "Review these items before continuing." : "A section has no valid items. Correct the file and select it again."}
      </div>` : nothing}
      ${report.can_apply ? html`<div class="sub">The current setup becomes your new Undo copy.
        ${this.s._config?.can_undo_import ? "This replaces the previous copy." : ""}</div>` : nothing}
      <div class="row"><span class="grow"></span>
        <button class="btn" @click=${() => (this._importPreview = undefined)}>Cancel</button>
        ${report.can_apply ? html`<button class="btn primary" @click=${() => this._doImport()}>
          ${skipped ? "Skip and replace" : "Replace"}</button>` : nothing}
      </div>
    </div>`;
  }

  async _readImport(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const read = ++this._fileRead;
    this._importPreview = undefined;
    try {
      const data = JSON.parse(await file.text());
      if (read !== this._fileRead) return;
      if (data?.format !== "light_manager") throw new Error("Invalid export");
      const bad = badColour(data);
      if (bad) { this.s._showToast(`That file has a colour Light Manager can't use (${bad})`); return; }
      const report = await this.s._ws<ImportReport>({ type: "light_manager/import_preview", data }, "Cannot preview backup");
      if (read === this._fileRead && report?.counts) this._importPreview = { data, report };
    } catch {
      if (read === this._fileRead) this.s._showToast("That file isn't a Light Manager export");
    }
  }

  async _doImport() {
    const preview = this._importPreview;
    if (!preview?.report.can_apply) return;
    this._importPreview = undefined;
    const result = await this.s._ws<ImportReport>({
      type: "light_manager/import", data: preview.data, allow_partial: omissions(preview.report) > 0,
    }, "Import failed");
    if (!result?.counts) return;
    const skipped = omissions(result);
    this.s._showToast(skipped ? `Imported with ${skipped} ${skipped === 1 ? "item" : "items"} skipped` : "Configuration imported",
      () => this._restoreCopy(result.undo_id));
  }

  async _restoreCopy(undoId?: string | null) {
    const result = await this.s._ws<{ undone: boolean }>({
      type: "light_manager/import", undo: true, undo_id: undoId,
    }, "Couldn't undo");
    if (!result) return false;
    if (result.undone === true) return true;
    this.s._showToast("The configuration was not restored");
    return false;
  }

  async _undoImport() {
    const { undo_kind: kind, undo_id: id } = this.s._config!;
    if (!(await this._restoreCopy(id))) return;
    this.s._showToast(kind === "restore" ? "Restore defaults undone" : kind === "import" ? "Import undone" : "Undone");
  }
}

reactive(SettingsView, ["_importPreview", "_confirmRestore", "_helpOpen"]);
