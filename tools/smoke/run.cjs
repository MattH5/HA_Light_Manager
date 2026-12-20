/**
 * Smoke render of the panel against a mock `hass` (tools/smoke/index.html), phone width, light and dark.
 * Usage (after `cd frontend && npm run build`):  node tools/smoke/run.cjs
 * Screenshots go to tools/smoke/out/ (git-ignored); page errors are printed and fail the run.
 * Install the pinned Playwright dependency in tools/smoke and its Chromium browser (see CONTRIBUTING.md).
 * In the mock, ha-icon is an empty stub, so icons don't show; that's expected.
 */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const here = __dirname, out = path.join(here, 'out');
const bundle = path.join(here, '../../custom_components/light_manager/frontend/light-manager-panel.js');
const cardsBundle = path.join(here, '../../custom_components/light_manager/frontend/light-manager-cards.js');
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  const f = u === '/' ? path.join(here, 'index.html') : u === '/light-manager-panel.js' ? bundle
    : u === '/strategy.html' ? path.join(here, 'strategy.html') : u === '/cards.html' ? path.join(here, 'cards.html') : u === '/light-manager-cards.js' ? cardsBundle
    : /^\/chunks\/[\w-]+\.js$/.test(u) ? path.join(path.dirname(cardsBundle), u) : null;
  if (!f || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'text/html'); r.end(fs.readFileSync(f));
}).listen(8779, '127.0.0.1');
// Show failures in the GitHub check summary even when runner output is unavailable.
function annotate(message) {
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  const line = String(message).split(/\r?\n/, 1)[0].slice(0, 800).replaceAll('%', '%25');
  console.error(`::error file=tools/smoke/run.cjs::${line}`);
}

const P = (pg, fn, arg) => pg.evaluate(fn, arg);
const panel = () => document.querySelector('light-manager-panel');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.LM_BROWSER }); const errs = [];
  for (const theme of ['light', 'dark']) {
    const pg = await b.newPage({ viewport: { width: 400, height: 1000 } });
    pg.on('pageerror', e => errs.push(`${theme}: ${e.message}`));
    await pg.goto(`http://127.0.0.1:8779/?${theme}`); await pg.waitForTimeout(400);
    await pg.evaluate(async () => {
      const panel = document.querySelector('light-manager-panel'), store = panel.store;
      const initial = store._config;
      if (!initial?.rooms || !window.panelSubscription.compact) throw new Error('Missing compact subscription or initial config');
      const live = { ...initial.status, rooms: { ...initial.status.rooms, r1: { ...initial.status.rooms.r1, on: false } } };
      window.panelMessage({ status: live, button_devices: ['remote'] });
      await panel.updateComplete;
      if (store._config.status !== live || store._config.scenes !== initial.scenes || store._config.rooms !== initial.rooms ||
          store._config.button_devices[0] !== 'remote') throw new Error('Live update lost config or button scan');
      window.panelMessage({ ...initial, rooms: { ...initial.rooms, r1: { ...initial.rooms.r1, name: 'After reconnect' } } });
      await panel.updateComplete;
      if (store._config.rooms.r1.name !== 'After reconnect') throw new Error('Full snapshot ignored');
      window.panelMessage(initial);
      await panel.updateComplete;
    });
    const shot = async (n) => { await pg.waitForTimeout(200); await pg.screenshot({ path: path.join(out, `${theme}-${n}.png`), fullPage: true }); };
    const steps = [
      ['rooms', () => {}],
      ['room', () => { const p = document.querySelector('light-manager-panel'); p.views.rooms._openRoom('r1'); p.views.rooms._roomRow = 'lights'; p.views.roomEditor._trimOpen = 'light.lounge_1'; }],
      // phone-width polish: light rows don't overlap, hour labels sit under the bar, chips keep their padding,
      // the current step chip isn't cut off, Off shows as soon as the lights are off, no stray separator in the guide
      ['room-polish', async () => { const p = document.querySelector('light-manager-panel'); await p.updateComplete; const R = p.renderRoot;
        const box = (e) => e.getBoundingClientRect(); const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        for (const row of R.querySelectorAll('.listrow')) { const n = row.querySelector('.lname .n'), st = row.querySelector('[data-lstate]');
          if (n && st && hit(box(n), box(st))) throw new Error('light name and state overlap'); }
        const tl = R.querySelector('.tl'), ticks = R.querySelector('.tticks'); if (tl && box(ticks).top < box(tl).bottom) throw new Error('hour labels overlap the timeline');
        const auto = R.querySelector('.achip.scenechip.plain'); if (parseFloat(getComputedStyle(auto).paddingRight) < 8) throw new Error('Auto chip padding');
        const cur = R.querySelector('.stepchips .achip.sel'); if (cur && box(cur).right > window.innerWidth) throw new Error('current step chip cut off');
        const st = p.store._config.status.rooms.r1, saved = st.lights.map((e) => p.hass.states[e]);
        st.lights.forEach((e) => { p.hass.states[e] = { ...p.hass.states[e], state: 'off', attributes: { ...p.hass.states[e].attributes, brightness: null } }; });
        const off = p.views.rooms._statusLine(p.store._config.rooms.r1); st.lights.forEach((e, i) => { p.hass.states[e] = saved[i]; });
        if (off !== 'Off') throw new Error('turning off shows ' + off);
        p.views.rooms._startGuide(p.store._config.rooms.r2); p.views.rooms._guide = { ...p.views.rooms._guide, step: 1 }; await p.updateComplete;
        const used = [...R.querySelectorAll('lm-dialog [data-usedby]')].map((e) => e.textContent.trim());
        if (!used.length || used.some((t) => t.startsWith('·'))) throw new Error('guide used-by ' + used);
        // the guide keeps what the room has now: its plan, or its default scene; the suggestion only for neither
        if (p.views.rooms._guide.plan !== 'd') throw new Error('guide pre-selects ' + p.views.rooms._guide.plan);
        const sch = p.store._config.schedules.d.rooms; p.store._config.schedules.d.rooms = ['r1']; p.store._config.rooms.r2.default_scene = 's1';
        p.views.rooms._startGuide(p.store._config.rooms.r2); const g1 = p.views.rooms._guide.plan; p.store._config.rooms.r2.default_scene = undefined;
        p.views.rooms._startGuide(p.store._config.rooms.r2); const g2 = p.views.rooms._guide.plan; p.store._config.schedules.d.rooms = sch;
        if (g1 !== 'scene:s1' || g2 !== p.views.rooms._suggestedPlan(p.store._config.rooms.r2)?.id) throw new Error('guide pre-select ' + g1 + ' ' + g2);
        p.views.rooms._guide = undefined; }],
      // multi-gang wall switches: one hint per device, rows labelled by gang
      ['room-gangs', async () => { const p = document.querySelector('light-manager-panel'); p.views.rooms._openRoom('r2'); p.views.rooms._roomRow = 'relays'; await p.updateComplete;
        const R = p.renderRoot.querySelector('[data-row="relays"]'); const t = R.textContent;
        if (R.querySelectorAll('[data-ganghint]').length !== 1 || !t.includes('This switch has 2 gangs') || !t.includes('Hall wall · Gang 2') || !t.includes('Hall wall · Gang 3')) throw new Error('gang rows ' + t.replace(/\s+/g, ' ').slice(0, 300));
        p.views.rooms._openRoom('r1'); p.views.rooms._roomRow = 'lights'; p.views.roomEditor._trimOpen = 'light.lounge_1'; await p.updateComplete; }],
      // day/night brightness adjustments: two bars always shown, centred on 0, real values for screen readers
      ['room-fine', async () => { const p = document.querySelector('light-manager-panel'); p.views.roomEditor._trimOpen = undefined; p.views.rooms._roomRow = 'fine'; await p.updateComplete;
        const R = p.renderRoot; const day = R.querySelector('[data-bar="day.r1"]'), night = R.querySelector('[data-bar="night.r1"]');
        if (!day || !night || R.querySelector('[data-bar="now.r1"]') || R.querySelector('details.daynight')) throw new Error('adjustment bars');
        if (!day.textContent.includes('Brightness adjustment - Day') || !night.textContent.includes('-15') || !R.textContent.includes('Additional room settings')) throw new Error('adjust labels ' + night.textContent);
        if (day.getAttribute('aria-valuenow') !== '0' || night.getAttribute('aria-valuenow') !== '-15' || day.getAttribute('aria-valuemin') !== '-50' || day.getAttribute('aria-valuemax') !== '50') throw new Error('adjust aria ' + [day, night].map((e) => ['valuenow', 'valuemin', 'valuemax', 'valuetext'].map((k) => e.getAttribute('aria-' + k)).join('/')).join(' '));
        if (Math.abs(parseFloat(day.style.getPropertyValue('--lvl')) - 50.5) > 1) throw new Error('0 not centred');
        // the 0 notch keeps clear of the label: it ends below the label's text
        const lb = day.querySelector('b span[data-pct]').getBoundingClientRect(), bar = day.getBoundingClientRect();
        if (bar.bottom - 5 < lb.bottom || getComputedStyle(day, '::before').content !== 'none') throw new Error('0 notch crosses the label');
        if (!R.querySelector('.big .sub').textContent.includes('brightness -6')) throw new Error('adjust not in status');
        if (!R.textContent.includes('about 25 minutes')) throw new Error('twilight hint');
        const icon = () => !!R.querySelector('[data-row="fine"] ha-icon-picker') || [...R.querySelectorAll('[data-row="fine"] label.field')].some((l) => l.textContent.trim().startsWith('Icon'));
        if (!icon()) throw new Error('custom room lost its icon field');
        p.views.rooms._openRoom('r2'); p.views.rooms._roomRow = 'fine'; await p.updateComplete; if (icon()) throw new Error('icon field on an HA room');
        p.views.rooms._openRoom('r1'); p.views.rooms._roomRow = 'fine'; await p.updateComplete;
        if (R.querySelector('.trimchip')) throw new Error('trim chip outside the lights row'); }],
      ['scenes', () => { const p = document.querySelector('light-manager-panel'); p.store._roomId = undefined; p.views.rooms._roomRow = undefined; p.store._tab = 'scenes'; }],
      // e1: a flagged scene's tile has a readable tag (title = the full gentle line); others have none
      ['scene-flag', async () => { const p = document.querySelector('light-manager-panel'); await p.updateComplete; const tags = [...p.renderRoot.querySelectorAll('.tile [data-flag]')];
        if (tags.length !== 1 || !tags[0].closest('.tile').textContent.includes('Aurora') || !tags[0].title.includes('was busy while this ran')) throw new Error('flag tags ' + tags.length);
        const cs = getComputedStyle(tags[0]); if (parseFloat(cs.fontSize) < 13) throw new Error('flag tag text size');
        p.store._open('scenes', p.store._config.scenes.s5); await p.updateComplete;
        const note = p.renderRoot.querySelector('[data-flagnote]')?.textContent || ''; if (!note.includes('only counts its own commands')) throw new Error('editor flag note ' + note);
        p.store._closeEditor(); await p.updateComplete; }],
      // s4: the scene editor is a page; one option row opens at a time
      ['editor', () => { const p = document.querySelector('light-manager-panel'); p.store._open('scenes', p.store._config.scenes.s1); }],
      ['editor-open', () => { const p = document.querySelector('light-manager-panel'); p.store._scenePart = 'accent'; p.store._patch({ accent: { type: 'static', brightness: 40, color_mode: 'rgb', rgb_color: [255, 120, 60] } }); }],
      // white-only bulbs in a scene with colour: Same / Dim (bar) / Off, shown in the summary and on the picture
      ['editor-white-only', async () => { const p = document.querySelector('light-manager-panel'); await p.updateComplete; const R = p.renderRoot;
        const chip = (t) => [...R.querySelectorAll('#sec-main .seg button')].find((b) => b.textContent.trim() === t);
        chip('Dim').click(); await p.updateComplete; if (!R.querySelector('[data-bar="main.wo"]')) throw new Error('no white-only bar');
        chip('Off').click(); await p.updateComplete;
        const tag = R.querySelector('lm-scene-picture').shadowRoot.querySelector('.tag.w').textContent;
        if (p.store._edit.item.white_only?.mode !== 'off' || !tag.includes('White-only off') || !R.querySelector('#sec-main small').textContent.includes('white-only off')) throw new Error('white-only off: ' + tag);
        // the Dim level is remembered across Same and Off
        chip('Dim').click(); await p.updateComplete; p.store._patch({ white_only: { ...p.store._edit.item.white_only, brightness: 23 } }); await p.updateComplete;
        chip('Same').click(); await p.updateComplete; chip('Off').click(); await p.updateComplete; chip('Dim').click(); await p.updateComplete;
        if (p.store._edit.item.white_only?.brightness !== 23) throw new Error('dim level not kept: ' + JSON.stringify(p.store._edit.item.white_only));
        chip('Off').click(); await p.updateComplete; }],
      // c3: colour sheet for the accent colour (single), then the palette of a dynamic scene
      ['colour', () => { const p = document.querySelector('light-manager-panel'); p.store._config.settings.recent_colours = [[60, 200, 190], [130, 90, 255]]; const s = p.store._edit.item; p.views.colour._openColour({ ...s, ...s.accent }, (x) => p.store._patch({ accent: { ...p.store._edit.item.accent, ...x } }), 'Bright · accent lights'); }],
      // the Recent row lists only the saved recent colours; a quick pick keeps its exact colour
      ['colour-recent', async () => { const p = document.querySelector('light-manager-panel'); await p.updateComplete;
        const n = p.shadowRoot.querySelector('lm-dialog').querySelectorAll('.qsw.recent button').length;
        if (n !== 2) throw new Error('recent row shows ' + n);
        p.shadowRoot.querySelector('lm-dialog').querySelectorAll('.qsw:not(.recent) button')[7].click(); await p.updateComplete;
        const r = p.views.colour._colourResult(p.views.colour._colour).rgb_color.join(','); if (r !== '60,200,190') throw new Error('quick pick changed to ' + r); }],
      ['colour-white', () => { const p = document.querySelector('light-manager-panel'); p.views.colour._cset({ kind: 'white' }); }],
      ['colour-cancel', () => { const p = document.querySelector('light-manager-panel'); p.views.colour._cCancel(); }],
      ['discard', () => { const p = document.querySelector('light-manager-panel'); p._leaveEditor(); }],
      ['editor-dyn', () => { const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(false); p.store._closeEditor(); p.store._open('scenes', p.store._config.scenes.s5); p.store._scenePart = 'colour'; }],
      ['palette', () => { const p = document.querySelector('light-manager-panel'); const s = p.store._edit.item; p.views.colour._openPalette(s, (x) => p.store._patch(x), 'Aurora · colour lights'); }],
      ['palette-add', () => { const p = document.querySelector('light-manager-panel'); const c = p.views.colour._colour; p.views.colour._cset({ palette: [...c.palette, { h: 200, s: 0.8 }], active: c.palette.length }); }],
      ['palette-done', () => { const p = document.querySelector('light-manager-panel'); p.views.colour._cDone(); if (p.store._edit.item.palette.length !== 5) throw new Error('palette not applied'); }],
      ['plans', () => { const p = document.querySelector('light-manager-panel'); p.store._closeEditor(); p.store._tab = 'plans'; }],
      ['plan-skipped', async () => {
        const p = document.querySelector('light-manager-panel');
        const state = p.store._config.status.schedules.d;
        const previous = { ...state };
        state.active_period_id = 'p3';
        state.period_starts = { p2: null };
        p.requestUpdate();
        await p.updateComplete;
        const card = p.renderRoot.querySelector('.planblock');
        if (card.querySelectorAll('.stepchips button').length !== 2 || card.querySelectorAll('.tl span').length !== 3)
          throw Error('Skipped solar period on plan card');
        p.store._open('schedules', p.store._config.schedules.d);
        await p.updateComplete;
        if (!p.renderRoot.textContent.includes('Skipped today') || p.renderRoot.querySelectorAll('.tl span').length !== 3)
          throw Error('Skipped period should be editable but absent from today’s timeline');
        p.store._patch({ periods: p.store._edit.item.periods.map(x => x.id === 'p2' ? { ...x, offset: -45 } : x) });
        await p.updateComplete;
        if (p.renderRoot.textContent.includes('Skipped today')) throw Error('Draft still using the saved skip');
        p.store._closeEditor();
        Object.assign(state, previous);
      }],
      // p2: the plan editor is a page; a period opens in a sheet (sun-based one first, then a fixed time)
      ['plan-edit', () => { const p = document.querySelector('light-manager-panel'); p.store._open('schedules', p.store._config.schedules.d); }],
      // p3: two periods at the same time warn on both rows and in the sheet; p4: colour scenes grouped (r2 is white-only)
      ['plan-dup', () => { const p = document.querySelector('light-manager-panel'); p.store._patch({ periods: [...p.store._edit.item.periods, { id: 'dup', trigger: 'time', time: '07:00', scene_id: 's2' }] }); }],
      ['plan-sun', () => { const p = document.querySelector('light-manager-panel'); p.views.plans._openPeriod(1); }],
      ['plan-time', () => { const p = document.querySelector('light-manager-panel'); p.views.plans._openPeriod(3); }],
      ['switches', () => { const p = document.querySelector('light-manager-panel'); p.views.plans._period = undefined; p.store._closeEditor(); p.store._tab = 'switches'; }],
      // b1: a suggested device opens the editor with its first real button press pre-selected
      ['control', async () => { const p = document.querySelector('light-manager-panel'); p.views.controls._newBinding(['r1'], { kind: 'device', name: 'Hue dimmer', config: { _device_id: 'dev1' } }); await new Promise((r) => setTimeout(r, 100)); }],
      // c8: the button list follows the backend's button devices once known
      ['control-list', () => { const p = document.querySelector('light-manager-panel'); const keep = p.store._config.button_devices;
        p.store._config.button_devices = []; const none = p.views.controls._isButtonDevice('dev1'); p.store._config.button_devices = ['dev1']; const yes = p.views.controls._isButtonDevice('dev1');
        p.store._config.button_devices = keep; if (none || !yes) throw new Error('button list ' + none + yes);
        const f = p.views.rooms._foundSwitches([{ entity_id: 'a', device_id: 'd' }, { entity_id: 'b', device_id: 'd' }, { entity_id: 'c' }]);
        if (f !== 'Found 2 switches') throw new Error(f); }],
      ['control-pending', () => { const p = document.querySelector('light-manager-panel'); p.store._patch({ config: { _device_id: 'dev1' } }); p.views.controls._moreTrig = true; }],
      // s5: control editor page for a motion sensor (rows), and a new control with nothing picked
      ['control-motion', () => { const p = document.querySelector('light-manager-panel'); p.store._closeEditor(); p.store._open('bindings', p.store._config.bindings.b2); }],
      ['control-media', async () => {
        const p = document.querySelector('light-manager-panel');
        p.store._closeEditor();
        p.store._open('bindings', p.store._config.bindings.b3);
        await p.updateComplete;
        const input = p.shadowRoot.querySelector('input[placeholder="Any input"]');
        input.value = 'Streaming, Radio';
        input.dispatchEvent(new Event('change'));
        await p.updateComplete;
        const delay = p.shadowRoot.querySelector('[aria-label="Paused delay"]');
        delay.closest('details').open = true;
        delay.value = '1';
        delay.dispatchEvent(new Event('change'));
        const cfg = p.store._edit.item.config;
        if (cfg.sources.join('|') !== 'Streaming|Radio' || cfg.delays.paused !== 1) throw new Error('media settings');
      }],
      ['control-new', () => { const p = document.querySelector('light-manager-panel'); p.store._closeEditor(); p.views.controls._newBinding([]); }],
      // starred Hue/HA scenes in a control's scene pickers; a control using one that's gone gets the Fix hint
      ['control-hue', async () => { const p = document.querySelector('light-manager-panel'); p.store._closeEditor();
        p.store._open('bindings', { ...p.store._config.bindings.b1, action: { type: 'scene', scene_id: 'entity:scene.lounge_amber' } }); await p.updateComplete;
        const sel = [...p.renderRoot.querySelectorAll('select')].find((x) => x.querySelector('optgroup[label="Hue scenes"]'));
        if (!sel || sel.value !== 'entity:scene.lounge_amber') throw new Error('Hue scene not offered/selected: ' + sel?.value);
        p.store._patch({ action: { type: 'cycle', scenes: ['s1', 'entity:scene.lounge_amber'] } }); await p.updateComplete;
        if (!p.renderRoot.querySelector('[data-cycle]').textContent.includes('2. Amber bloom')) throw new Error('cycle chips');
        p.store._closeEditor();
        const lost = { id: 'bx', name: 'Lost', kind: 'state', rooms: ['r1'], config: { entity_id: 'switch.wall' }, action: { type: 'scene', scene_id: 'entity:scene.gone' } };
        if (!p.store._bindingLostScene(lost) || p.store._bindingLostScene({ ...lost, action: { type: 'scene', scene_id: 'entity:scene.lounge_amber' } })) throw new Error('lost scene check'); }],
      ['guide', () => { const p = document.querySelector('light-manager-panel'); p.store._closeEditor(); p.views.settings._openHelp(); }],
      ['settings', async () => { const p = document.querySelector('light-manager-panel'); p.views.settings._helpOpen = false; p.store._settingsOpen = true; p.views.settings._confirmRestore = true; await p.updateComplete;
        const t = p.renderRoot.textContent; if (!t.includes('a remote paired straight to the lights') || t.includes('(Hue app, remotes)')) throw new Error('outside wording');
        // e1: one line per network; busy says "busy", never blames a scene; healthy shows OK, typical delay and peak rate
        const R = p.renderRoot, line = (id) => R.querySelector(`[data-net="${id}"]`)?.textContent.replace(/\s+/g, ' ') || '';
        const z = line('zha:c'), h = line('hue:b'), card = R.querySelector('.nethealth')?.textContent.replace(/\s+/g, ' ') || '';
        if (!z.includes('normally 0.2 s, now 1.6 s') || !z.includes('4% unconfirmed in the last 5 min') || !z.includes('changing scenes slowed since') || !z.includes('Busy')
            || !z.includes('Aurora in Lounge today: about 14 commands a second across 8 lights')) throw new Error('busy network line ' + z);
        if (!h.includes('OK') || !h.includes('normally under 0.1 s') || !h.includes('up to 3 commands a second lately')) throw new Error('healthy network line ' + h);
        if (/caused|your scene/i.test(card) || !card.includes('report late or only when asked')) throw new Error('network wording ' + card);
        for (const el of R.querySelectorAll('.nethealth .sub, .nethealth .val')) if (parseFloat(getComputedStyle(el).fontSize) < 13) throw new Error('network text under 13px'); }],
      ['backup-review', async () => {
        const p = document.querySelector('light-manager-panel'), v = p.views.settings;
        v._confirmRestore = false;
        const original = p.hass.callWS;
        const requests = [];
        const report = {
          counts: { rooms: 2, scenes: 4, schedules: 1, bindings: 3 }, skipped: 1,
          skipped_items: [{ collection: 'scenes', name: 'Evening glow' }],
          ignored_settings: ['fade_on'], can_apply: true,
        };
        const read = (text) => v._readImport({ target: { files: [{ text: async () => text }] } });
        const file = JSON.stringify({ format: 'light_manager', version: 1, rooms: {}, scenes: {}, schedules: {}, bindings: {} });
        try {
          p.hass.callWS = async (m) => {
            requests.push(m);
            if (m.type === 'light_manager/import_preview') return report;
            if (m.type === 'light_manager/import' && m.undo) return { undone: false };
            if (m.type === 'light_manager/import') return { ...report, undo_id: 'first' };
            throw new Error('Unexpected backup request');
          };
          await read(file);
          await p.updateComplete;
          const preview = () => p.renderRoot.querySelector('[data-backup-preview]');
          if (requests.length !== 1 || requests[0].type !== 'light_manager/import_preview' ||
              !preview().textContent.includes('Evening glow') || !preview().textContent.includes('fade_on') ||
              !preview().textContent.includes('2 items will be skipped')) throw new Error('Backup warning missing');
          preview().querySelector('button').click();
          await p.updateComplete;
          if (preview() || requests.length !== 1) throw new Error('Cancel changed configuration');
          await read(file);
          await v._doImport();
          if (!requests.at(-1).allow_partial || !p.store._toast.text.includes('2 items skipped')) throw new Error('Partial import');
          await p._undoToast();
          if (requests.at(-1).undo_id !== 'first' || p.store._toast.text === 'Undone') throw new Error('Stale Undo');
          report.can_apply = false;
          await read(file);
          await p.updateComplete;
          if (preview().querySelector('button.primary')) throw new Error('Unusable backup can be committed');
          report.can_apply = true;
          await read(file);
          await read('broken');
          if (v._importPreview) throw new Error('Stale preview survived an invalid file');
          p.store._toast = undefined;
          await read(file);
          await p.updateComplete;
          if (preview().scrollWidth > preview().clientWidth + 1) throw new Error('Backup preview overflow');
        } finally {
          p.hass.callWS = original;
        }
      }],
      ['favsheet', () => { const p = document.querySelector('light-manager-panel'); p.store._settingsOpen = false; p.store._tab = 'scenes'; p.views.scenes._favSheet = 's1'; }],
      ['sheet', () => { const p = document.querySelector('light-manager-panel'); p.views.scenes._favSheet = undefined; p.store._settingsOpen = false; p.store._tab = 'rooms'; p.store._sheet = { kind: 'scenes', roomId: 'r1' }; }],
      ['sheet-ext', async () => { const p = document.querySelector('light-manager-panel'); await new Promise((r) => setTimeout(r, 50)); p.views.rooms._extList = { ...p.views.rooms._extList, open: true }; await p.updateComplete;
        // Hue scene colours: a captured look tints and drifts the tile; one not used yet says so
        const tiles = [...p.renderRoot.querySelectorAll('lm-dialog .tile')]; const amber = tiles.find((t) => t.textContent.includes('Amber bloom'));
        const sav = tiles.find((t) => t.textContent.includes('Savanna sunset'));
        if (!amber?.querySelector('.tlayer.dyn') || amber.textContent.includes('used once')) throw new Error('Hue tile colours');
        if (!sav || !sav.textContent.includes("Colours show after it's used once") || sav.querySelector('.tlayer')) throw new Error('uncaptured Hue tile'); }],
      ['sheet-suggested', () => { const p = document.querySelector('light-manager-panel'); p.store._sheet = { kind: 'scenes', roomId: 'r2' }; }],
      // Auto for a room: a daily plan or a default scene, Hue smart scenes listed first
      ['auto-sheet', async () => { const p = document.querySelector('light-manager-panel'); p.store._sheet = { kind: 'plan', roomId: 'r1' }; await p.updateComplete;
        await new Promise((r) => setTimeout(r, 50)); p.views.rooms._autoMode = 'scene'; await p.updateComplete;
        const d = p.renderRoot.querySelector('lm-dialog'); const t = d.textContent;
        const groups = [...d.querySelectorAll('.sect')].map((e) => e.textContent.trim());
        if (groups[0] !== 'Hue smart scenes' || groups[2] !== 'Light Manager scenes' || !t.includes('This is what Auto uses')) throw new Error('auto sheet ' + groups);
        if (!d.querySelector('[data-default="entity:scene.natural"]')) throw new Error('smart scene not offered');
        if (d.querySelectorAll('.defdot').length !== d.querySelectorAll('[data-default]').length) throw new Error('default rows without a colour dot');
        if (!t.includes('Hue smart scenes change')) throw new Error('smart note missing in a Hue room');
        const hl = p.store._config.status.rooms.r1.hue_lights; p.store._config.status.rooms.r1.hue_lights = []; p.requestUpdate(); await p.updateComplete;
        const t2 = p.renderRoot.querySelector('lm-dialog').textContent; p.store._config.status.rooms.r1.hue_lights = hl;
        if (t2.includes('Hue smart scenes change')) throw new Error('smart note in a room without Hue lights'); }],
      ['default-scene', async () => { const p = document.querySelector('light-manager-panel'); p.store._sheet = undefined; p.views.rooms._autoMode = undefined;
        p.store._config.schedules.d.rooms = ['r2']; p.store._config.rooms.r1.default_scene = 'entity:scene.lounge_amber'; p.views.rooms._openRoom('r1'); p.views.rooms._roomRow = 'fine'; p.requestUpdate(); await p.updateComplete;
        const t = p.renderRoot.textContent; if (!t.includes('Default scene') || !t.includes("adjustments don't apply") || p.views.rooms._planLine('r1') !== 'Default scene · Amber bloom') throw new Error('default scene on the room page');
        if (p.views.rooms._hints().some((h) => h.key === 'noplan:r1')) throw new Error('no-plan hint with a default scene');
        p.views.rooms._roomRow = undefined; }],
      ['gen1', () => { const p0 = document.querySelector('light-manager-panel'); p0.store._config.schedules.d.rooms = ['r1', 'r2']; p0.store._config.rooms.r1.default_scene = undefined; p0.store._roomId = undefined; p0.store._tab = 'rooms'; const p = document.querySelector('light-manager-panel'); p.store._sheet = undefined; p.views.dashboard._startGen(); }],
      ['gen-sheet', () => { const p = document.querySelector('light-manager-panel'); p.views.dashboard._genSheet = 0; }],
      ['gen2', async () => { const p = document.querySelector('light-manager-panel'); p.views.dashboard._genSheet = undefined; await p.views.dashboard._genNext(); p.views.dashboard._g({ dest: 'tab', existing: '' }); }],
      ['gen-auto', async () => { const p = document.querySelector('light-manager-panel'); const v = p.hass.config?.version;
        p.hass = { ...p.hass, config: { ...(p.hass.config || {}), version: '2025.11.2' } }; p.views.dashboard._g({ step: 1 }); p.requestUpdate(); await p.updateComplete;
        if (p.renderRoot.querySelector('[data-automatic]')) throw new Error('automatic section offered on old HA');
        p.hass = { ...p.hass, config: { ...p.hass.config, version: '2026.11.1' } }; p.views.dashboard._g({ step: 1, error: undefined }); await p.updateComplete;
        const ab = p.renderRoot.querySelector('[data-automatic]'); if (!ab) throw new Error('no automatic choice: ' + p.views.dashboard._gen?.step + ' ' + p.hass.config?.version + ' ' + p.store._tab + ' ' + p.renderRoot.textContent.replace(/\s+/g, ' ').slice(0, 300)); ab.click(); await p.updateComplete;
        const view = p.views.dashboard._genView('Lights', 'lights'); const sec = view.sections[0];
        if (!sec.strategy || sec.strategy.type !== 'custom:light-manager' || sec.strategy.rooms.length !== p.views.dashboard._gen.rooms.length) throw new Error('maker section ' + JSON.stringify(view));
        p.views.dashboard._g({ automatic: false, step: 2 }); p.hass = { ...p.hass, config: { ...p.hass.config, version: v } }; }],
      ['gen3', () => { const p = document.querySelector('light-manager-panel'); p.views.dashboard._g({ dest: 'new', step: 3 }); }],
    ];
    for (const [name, fn] of steps) {
      try {
        await pg.evaluate(fn);
        await shot(name);
      } catch (error) {
        throw new Error(`${theme} / ${name}: ${error.message}`, { cause: error });
      }
    }
    // a2: the editor's room picture moves at 10x (s5 random every 20 s -> a step in 2 s); scene tiles drift in ~5 s
    const lamps = () => pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); const pic = p.renderRoot.querySelector('lm-scene-picture');
      return pic ? [...pic.shadowRoot.querySelectorAll('.lamp,.strip,.ceil')].map((e) => e.getAttribute('style')).join('|') : ''; });
    await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(false); p.store._closeEditor(); p.store._open('scenes', p.store._config.scenes.s5); });
    await pg.waitForTimeout(300); const a0 = await lamps(); await pg.waitForTimeout(2600); const a1 = await lamps();
    if (!a0) errs.push(`${theme}: no scene picture in the editor`); else if (a0 === a1) errs.push(`${theme}: scene picture not animating`);
    // the picture's clock timers drop out once fired (they used to pile up while the editor stayed open)
    const timers = await pg.evaluate(async () => { const pic = document.querySelector('light-manager-panel').renderRoot.querySelector('lm-scene-picture');
      pic.scene = { ...pic.scene, flicker: { on: true, low: 40, high: 100, speed: 'fast' } }; // 4 lamps, ~12 steps a second each at 10x
      await new Promise((r) => setTimeout(r, 1500)); return pic._timers?.size; });
    if (!(timers >= 1 && timers <= 8)) errs.push(`${theme}: scene picture keeps ${timers} timers`);
    await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(false); p.store._closeEditor(); });
    await pg.waitForTimeout(300);
    const durs = await pg.evaluate(() => [...document.querySelector('light-manager-panel').renderRoot.querySelectorAll('.tlayer.dyn')].map((e) => parseFloat(e.style.getPropertyValue('--dur'))));
    if (durs.some((d) => !(d >= 1 && d <= 10))) errs.push(`${theme}: tile drift durations ${durs}`);
    // c6/c7: Night (s4) has colour mains and a changing accent: sections, chips, swatches, breathe, save state, jump
    const c7 = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(false); p.store._closeEditor(); p.store._open('scenes', p.store._config.scenes.s4);
      await p.updateComplete; const R = p.renderRoot, q = (sel) => R.querySelector(sel);
      const out = { secs: [...R.querySelectorAll('.psec')].map((e) => e.id), saveOff: q('.savebtn').disabled, state: q('.savestate')?.textContent };
      out.wo = [...R.querySelectorAll('#sec-main [data-wo] button')].map((b) => b.textContent.trim()).join(',') + (q('#sec-main [data-wo-hint]') ? '+hint' : '');
      out.chip = [...q('#sec-accent').querySelectorAll('.pchips button.on')].map((b) => b.textContent.trim());
      out.swatches = q('#sec-accent').querySelectorAll('.bigsw[data-key]').length;
      [...q('#sec-accent').querySelectorAll('.pchips button')].find((b) => b.textContent.trim() === 'Gentle').click(); await p.updateComplete;
      out.gentle = [p.store._edit.item.accent.interval, p.store._edit.item.accent.step_transition];
      [...q('#sec-accent').querySelectorAll('.pchips button')].find((b) => b.textContent.trim() === 'All together').click(); await p.updateComplete;
      q('#sec-accent [aria-label="Breathe"]').click(); await p.updateComplete;
      [...q('#sec-accent').querySelectorAll('.seg button')].find((b) => b.textContent.trim() === 'Take turns').click(); await p.updateComplete;
      const a = p.store._edit.item.accent; out.acc = [a.effect, a.breathe?.on, a.breathe?.to, a.breathe?.period_s, a.timing];
      out.saveOn = !q('.savebtn').disabled; out.state2 = q('.savestate')?.textContent;
      q('#sec-accent .preset').click(); await p.updateComplete; out.preset = JSON.stringify(p.store._edit.item.accent.palette) === JSON.stringify([[255, 94, 58], [255, 154, 68], [255, 60, 120], [190, 70, 200]]);
      q('lm-scene-picture').shadowRoot.querySelector('.lamp.l').click(); await new Promise((r) => setTimeout(r, 50)); out.flash = q('#sec-accent').classList.contains('flash');
      q('#sec-accent [aria-label="Own settings for accent lights"]').click(); await p.updateComplete; out.accOff = p.store._edit.item.accent === undefined && !q('#sec-accent .pchips');
      return out;
    });
    const want = { secs: 'sec-main,sec-main_colour,sec-accent', chip: 'Move along the lights,Custom', gentle: '60,50', acc: 'together,true,45,10,turns' };
    if (String(c7.secs) !== want.secs || !c7.saveOff || c7.state !== 'No changes' || String(c7.chip) !== want.chip || c7.swatches !== 3 || String(c7.gentle) !== want.gentle
        || String(c7.acc) !== want.acc || !c7.saveOn || c7.state2 !== 'Unsaved changes' || !c7.preset || !c7.flash || !c7.accOff || c7.wo !== 'Same,Off+hint') errs.push(`${theme}: c7 editor ${JSON.stringify(c7)}`);
    // Every page editor: Save is off with "No changes" until something changes; a new item can always be saved
    const pages = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'), out = {};
      for (const [coll, id] of [['schedules', 'd'], ['bindings', 'b2'], ['bindings', 'b1']]) {
        p.store._ask_?.done(false); p.store._closeEditor(); p.store._open(coll, p.store._config[coll][id]); await p.updateComplete;
        await new Promise((r) => setTimeout(r, 50)); await p.updateComplete;
        const q = (sel) => p.renderRoot.querySelector(sel);
        out[`${coll}.${id}`] = [q('.savebtn').disabled, q('.savestate')?.textContent];
        p.store._patch({ name: 'Changed' }); await p.updateComplete;
        out[`${coll}.${id}`].push(q('.savebtn').disabled, q('.savestate')?.textContent);
      }
      p.store._closeEditor(); p.store._open('schedules', { name: 'New', enabled: true, rooms: [], periods: [] }, true); await p.updateComplete;
      out.newPlan = [p.renderRoot.querySelector('.savebtn').disabled, !!p.renderRoot.querySelector('.savestate')];
      p.store._closeEditor();
      return out;
    });
    for (const [k, v] of Object.entries(pages)) {
      const ok = k === 'newPlan' ? String(v) === 'false,false' : String(v) === 'true,No changes,false,Unsaved changes';
      if (!ok) errs.push(`${theme}: editor save state ${k} ${JSON.stringify(v)}`);
    }
    // Flicker beside Breathe: turning it on turns Breathe off; a range bar and speed chips; each lamp flickers on its own
    const fl = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(false); p.store._closeEditor(); p.store._open('scenes', p.store._config.scenes.s4);
      await p.updateComplete; const R = p.renderRoot, q = (sel) => R.querySelector(sel);
      q('#sec-accent [aria-label="Breathe"]').click(); await p.updateComplete;
      q('#sec-accent [aria-label="Flicker"]').click(); await p.updateComplete;
      const a = p.store._edit.item.accent;
      return { breathe: a.breathe?.on, flicker: a.flicker?.on, range: !!q('#sec-accent [data-range="accent.flicker"]'), knobs: q('#sec-accent [data-range]')?.querySelectorAll('[role="slider"]').length,
        sum: q('#sec-accent .t small')?.textContent };
    });
    if (fl.breathe !== false || !fl.flicker || !fl.range || fl.knobs !== 2) errs.push(`${theme}: flicker editor ${JSON.stringify(fl)}`);
    await shot('editor-flicker');
    const op = () => pg.evaluate(() => [...document.querySelector('light-manager-panel').renderRoot.querySelector('lm-scene-picture').shadowRoot.querySelectorAll('.lamp,.strip')].map((e) => e.style.opacity).join('|'));
    const f0 = await op(); await pg.waitForTimeout(600); const f1 = await op();
    if (f0 === f1 || new Set(f1.split('|')).size < 2) errs.push(`${theme}: picture not flickering ${f0} / ${f1}`);
    // "Preview in" defaults to the last room previewed in, else a room that is off, else the first
    const pv = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'), S = p.views.scenes, sc = p.store._config.scenes.s5;
      p.store._ask_?.done(false); p.store._closeEditor(); p.store._open('scenes', sc); p.store._lastPreview = undefined; localStorage.removeItem('lm-preview');
      const ids = S._sceneRooms(sc).map((r) => r.id), off = S._defaultTryRoom(sc);
      // starting a preview remembers the room; the remembered room beats an off one, and the editor's pick beats both
      p.store._startPreview(ids[0]); p.store._previewRoom = undefined;
      const stored = localStorage.getItem('lm-preview'); p.store._lastPreview = 'elsewhere'; const remembered = S._defaultTryRoom(sc);
      S._tryRoom = 'missing'; const pickGone = S._defaultTryRoom(sc);
      localStorage.removeItem('lm-preview'); p.store._lastPreview = undefined; p.store._closeEditor();
      return { ids, off, offIsOff: !p.views.rooms._roomOn(off) || ids.every((id) => p.views.rooms._roomOn(id)), stored, remembered, pickGone };
    });
    if (!pv.off || !pv.offIsOff || pv.stored !== pv.ids[0] || pv.remembered !== pv.ids[0] || pv.pickGone !== pv.ids[0]) errs.push(`${theme}: preview room default ${JSON.stringify(pv)}`);
    // fast changes: the lag note (no blocking); the Hue line only for Hue lights; the estimate over 8 commands a second
    const fast = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(false); p.store._closeEditor(); p.store._open('scenes', p.store._config.scenes.s5); p.views.scenes._tryRoom = 'r1';
      p.store._patch({ interval: 0.5, step_transition: 0.3, timing: 'turns', breathe: { on: true, to: 45, period_s: 2 } }); await p.updateComplete;
      await new Promise((r) => setTimeout(r, 450)); await p.updateComplete; // the backend's estimate (debounced)
      const sl = (window.calls || []).filter((m) => m.type === 'light_manager/scene_load'); const scene_load = sl.length >= 1 && sl.at(-1).room_id === 'r1' && sl.at(-1).scene.interval === 0.5;
      const notes = () => [...p.renderRoot.querySelectorAll('.fastnote')].map((e) => e.textContent.replace(/\s+/g, ' '));
      const hue = notes(); p.store._config.status.rooms.r1.hue_lights = []; p.requestUpdate(); await p.updateComplete; const plain = notes();
      p.store._config.status.rooms.r1.hue_lights = ['light.lounge_1'];
      // under 3 changes a second: the seizure warning in the same note, readable in this theme
      const seizure0 = !!p.renderRoot.querySelector('.fastnote [data-seizure]');
      p.store._patch({ interval: 0.3, step_transition: 0.2 }); await p.updateComplete;
      const sz = p.renderRoot.querySelector('#sec-main .fastnote [data-seizure]');
      const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = (c) => { const v = rgb(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      let bgEl = sz; while (bgEl && (getComputedStyle(bgEl).backgroundColor === 'rgba(0, 0, 0, 0)' || getComputedStyle(bgEl).backgroundColor === 'transparent')) bgEl = bgEl.parentElement || bgEl.getRootNode().host;
      const fg = sz && lum(getComputedStyle(sz).color), bg = bgEl ? lum(getComputedStyle(bgEl).backgroundColor) : 1;
      const seizure = sz ? { text: sz.textContent, contrast: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05), visible: sz.getBoundingClientRect().height > 0 } : null;
      p.store._patch({ interval: 0.5, step_transition: 0.3 }); await p.updateComplete;
      return { hue, plain, scene_load, seizure0, seizure, warnbox: !!p.renderRoot.querySelector('#sec-main .warnbox') };
    });
    if (fast.hue.length !== 2 || !fast.hue[0].includes('Lights may lag') || !fast.hue[0].includes('Hue bridges') || !fast.hue[0].includes('about 14 commands a second')
        || !fast.hue[0].includes('"All together" sends one command per change') || !fast.hue[0].includes('every 1 s or slower') || !fast.scene_load
        || fast.plain.some((t) => t.includes('Hue')) || fast.warnbox) errs.push(`${theme}: fast note ${JSON.stringify(fast)}`);
    if (fast.seizure0 || !fast.seizure || !fast.seizure.visible || fast.seizure.contrast < 4.5
        || !fast.seizure.text.includes('Changes faster than 3 times a second can trigger seizures in people with photosensitive epilepsy.'))
      errs.push(`${theme}: seizure warning ${JSON.stringify({ before: fast.seizure0, after: fast.seizure })}`);
    await shot('editor-fast');
    await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); p.store._ask_?.done(true); p.store._edit = undefined; });
    // c6: swatches by pointer: tap opens the colour sheet on that colour, hold removes it, drag reorders
    await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); p.store._open('scenes', p.store._config.scenes.s5); });
    await pg.waitForTimeout(200);
    const sw = (k) => pg.locator(`#sec-main .bigsw[data-key="${k}"]`);
    await sw('c1').scrollIntoViewIfNeeded();
    await sw('c1').click();
    const tap = await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); const c = p.views.colour._colour; p.views.colour._colour = undefined; return c && c.mode === 'palette' && c.active === 1; });
    const b3 = await sw("c3").boundingBox(); await pg.mouse.move(b3.x + 20, b3.y + 20); await pg.mouse.down(); await pg.waitForTimeout(700); await pg.mouse.up();
    const held = await pg.evaluate(() => document.querySelector('light-manager-panel').store._edit.item.palette.length);
    const b0 = await sw('c0').boundingBox(), b1 = await sw('c1').boundingBox();
    await pg.mouse.move(b0.x + 20, b0.y + 20); await pg.mouse.down();
    for (let i = 1; i <= 8; i++) await pg.mouse.move(b0.x + 20 + ((b1.x - b0.x) * i) / 8, b0.y + 20);
    await pg.waitForTimeout(250); await pg.mouse.up(); await pg.waitForTimeout(300);
    const pal = await pg.evaluate(() => JSON.stringify(document.querySelector('light-manager-panel').store._edit.item.palette.slice(0, 2)));
    if (!tap || held !== 3 || pal !== JSON.stringify([[0, 200, 255], [40, 255, 140]])) errs.push(`${theme}: c6 swatches tap=${tap} held=${held} order=${pal}`);
    // the add tile matches the swatches' size; drag bars are keyboard sliders that commit once after the last key press
    const kb = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'), R = p.renderRoot;
      const sw = R.querySelector('#sec-main .bigsw[data-key]').getBoundingClientRect(), add = R.querySelector('#sec-main .bigsw.addsw').getBoundingClientRect();
      const out = { addSize: Math.abs(sw.width - add.width) < 1 && Math.abs(sw.height - add.height) < 1 };
      const bar = R.querySelector('#sec-main [data-bar="main.bri"]');
      out.role = bar.getAttribute('role') === 'slider' && bar.tabIndex === 0 && !!bar.getAttribute('aria-label');
      const before = p.store._edit.item.brightness;
      for (let i = 0; i < 3; i++) bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const early = p.store._edit.item.brightness;
      await new Promise((r) => setTimeout(r, 500));
      out.keys = early === before && p.store._edit.item.brightness === Math.min(100, before + 15);
      return out;
    });
    // A drag supersedes an uncommitted keyboard adjustment on the same slider.
    const mixed = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel');
      const bar = p.renderRoot.querySelector('#sec-main [data-bar="main.bri"]');
      const r = bar.getBoundingClientRect();
      const target = p.store._edit.item.brightness > 50 ? 25 : 80;
      bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
        const x = type === 'pointerdown' ? 50 : target;
        bar.dispatchEvent(new PointerEvent(type, { clientX: r.x + x * r.width / 100, pointerId: 1, bubbles: true }));
      }
      await new Promise(resolve => setTimeout(resolve, 500));
      return { target, actual: p.store._edit.item.brightness };
    });
    if (mixed.actual !== mixed.target) errs.push(`${theme}: stale slider commit ${JSON.stringify(mixed)}`);
    if (!kb.addSize || !kb.role || !kb.keys) errs.push(`${theme}: swatch add tile / keyboard slider ${JSON.stringify(kb)}`);
    await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); p.store._edit = undefined; p.store._toast = undefined; });
    // dialogs: aria-modal, Escape closes only the top one; an unrelated state change doesn't re-render the panel
    const gate = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'); p.views.dashboard._gen = undefined; p.store._tab = 'scenes'; p.views.scenes._favSheet = 's1'; await p.updateComplete;
      const d = p.renderRoot.querySelector('lm-dialog'); await d.updateComplete;
      const out = { modal: d.shadowRoot.querySelector('.dialog').getAttribute('aria-modal') === 'true' };
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await p.updateComplete; out.esc = !p.views.scenes._favSheet;
      p.store._tab = 'rooms'; await p.updateComplete;
      let n = 0; const orig = p.render; p.render = function () { n++; return orig.call(this); };
      p.hass = { ...p.hass, states: { ...p.hass.states, 'sensor.unrelated_smoke': { state: '1', attributes: {} } } }; await p.updateComplete; out.skipped = n === 0;
      const l = p.store._config.status.rooms.r1.lights[0];
      p.hass = { ...p.hass, states: { ...p.hass.states, [l]: { ...p.hass.states[l], last_changed: 'x' } } }; await p.updateComplete; out.rendered = n === 1;
      delete p.render;
      return out;
    });
    if (!gate.modal || !gate.esc || !gate.skipped || !gate.rendered) errs.push(`${theme}: dialog / hass gate ${JSON.stringify(gate)}`);
    // import: a palette colour out of range is refused before the preview
    const imp = await pg.evaluate(async () => {
      const p = document.querySelector('light-manager-panel'); p.views.settings._importPreview = undefined;
      const f = new File([JSON.stringify({ format: 'light_manager', scenes: { a: { id: 'a', palette: [[300, 0, 0], [1, 2, 3]] } } })], 'x.json');
      await p.views.settings._readImport({ target: { files: [f], value: '' } });
      return !p.views.settings._importPreview && /colour/.test(p.store._toast?.text || '');
    });
    if (!imp) errs.push(`${theme}: import accepted a bad palette`);
    await pg.evaluate(() => { const p = document.querySelector('light-manager-panel'); p.store._toast = undefined; });
    const pick = await pg.evaluate(() => document.querySelector('light-manager-panel').store._edit);
    if (pick) errs.push(`${theme}: editor still open`);
    await pg.close();
    // h1: first open shows the guide once, remembers it in the backend settings, and fits a phone screen
    const ph = await b.newPage({ viewport: { width: 390, height: 760 } });
    ph.on('pageerror', e => errs.push(`${theme} first-open: ${e.message}`));
    await ph.goto(`http://127.0.0.1:8779/?${theme}&first`); await ph.waitForTimeout(600);
    const first = await ph.evaluate(() => {
      const p = document.querySelector('light-manager-panel'); const d = p.renderRoot.querySelector('lm-dialog');
      const body = d?.shadowRoot.querySelector('.body'); const box = d?.shadowRoot.querySelector('.dialog').getBoundingClientRect();
      return { open: !!p.views.settings._helpOpen, saved: (window.calls || []).some((m) => m.type === 'light_manager/settings' && m.guide_seen === true),
        fits: !!body && body.scrollHeight <= body.clientHeight + 1 && box.top >= 0 };
    });
    if (!first.open || !first.saved) errs.push(`${theme}: guide not shown/remembered on first open ${JSON.stringify(first)}`);
    if (!first.fits) errs.push(`${theme}: guide doesn't fit a 390x760 screen`);
    // The default system font differs across runners. Check a wider fallback as well.
    const overflow = await ph.evaluate(async () => {
      const panel = document.querySelector('light-manager-panel');
      const body = panel.renderRoot.querySelector('lm-dialog').shadowRoot.querySelector('.body');
      panel.style.setProperty('--ha-font-family-body', '"DejaVu Sans", sans-serif');
      await document.fonts.ready;
      const extra = body.scrollHeight - body.clientHeight;
      panel.style.removeProperty('--ha-font-family-body');
      return extra;
    });
    if (overflow > 1) errs.push(`${theme}: guide overflows by ${overflow}px with the fallback font`);
    await ph.screenshot({ path: path.join(out, `${theme}-guide-first.png`) });
    await ph.close();
  }
  // Built-in scenes straight from defaults.py, with ids, as the panel gets them.
  const py = require('child_process').spawnSync(process.env.LM_PYTHON || 'python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(here, '../../custom_components/light_manager'))}); import defaults
presets = {"scenes": {}, "schedules": {}}
defaults.add_missing(presets)
print(json.dumps(presets))`], { encoding: 'utf8' });
  if (py.status !== 0) errs.push(`built-in scenes: ${py.stderr}`);
  const { scenes: builtIn, schedules: plans } = JSON.parse(py.stdout || '{}');
  // independent contrast maths (not the bundles' own)
  const U = `const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const mix = (t, a, u) => u.map((v, i) => t[i] * a + v * (1 - a));
    const rgb = (s) => { const m = s.match(/[\\d.]+/g).map(Number); if (s.startsWith('color(srgb')) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1]; return [m[0], m[1], m[2], m[3] ?? 1]; };
    const ink = (el, bg) => { const c = rgb(getComputedStyle(el).color); let a = c[3]; for (let e = el; e && e.nodeType === 1; e = e.parentElement || e.getRootNode().host) a *= parseFloat(getComputedStyle(e).opacity); return mix(c, a, bg); };`;
  for (const theme of ['light', 'dark']) {
    // u1: one room on Focus (5000K), one on Night (2200K): the row tint follows the scene colour, rooms that are on come
    // first, name and subtitle keep 4.5:1 on the tint and on the brightness fill; the room icon is filled, power solid
    const pg = await b.newPage({ viewport: { width: 390, height: 900 } });
    pg.on('pageerror', (e) => errs.push(`${theme} u: ${e.message}`));
    await pg.goto(`http://127.0.0.1:8779/?${theme}`); await pg.waitForTimeout(400);
    // Setup suggestions use the real plan identities, including renamed and disabled copies.
    await pg.evaluate(([scenes, schedules]) => {
      const p = document.querySelector('light-manager-panel'), C = p.store._config, view = p.views.rooms;
      const before = { scenes: C.scenes, schedules: C.schedules };
      Object.assign(C, { scenes, schedules });
      const plan = (name) => Object.values(schedules).find((s) => s.default === name);
      const scene = (name) => Object.values(scenes).find((s) => s.default === name);
      plan('Study').name = 'Concentrate';
      for (const [room, expected] of Object.entries({ 'Home office': 'Study', 'Guest bathroom': 'Bathroom', 'En suite': 'Bathroom',
        'Main bedroom': 'Bedroom', "Kids’ bedroom": "Kids' room", Kitchen: 'Kitchen', Lounge: 'Living areas', Hall: 'Everyday' })) {
        if (view._suggestedPlan({ id: room })?.default !== expected) throw new Error('Wrong suggestion for ' + room);
      }
      plan('Study').enabled = false;
      if (view._suggestedPlan({ id: 'Office' })?.default !== 'Everyday') throw new Error('Suggested a disabled plan');
      if (p.views.scenes._tileMeta(scene('Movie night')) !== '3000K · 16%') throw new Error('Movie night accent level');
      delete schedules[plan('Everyday').id];
      if (view._starterPeriods()[2]?.scene_id !== scene('Night').id) throw new Error('Starter night period');
      scene('Night').main_colour = { brightness: 80 };
      if (view._starterPeriods().length) throw new Error('Unsafe colour main at night');
      delete scene('Night').main_colour;
      for (const name of ['Bright', 'Evening', 'Night']) {
        for (const part of [scene(name), scene(name).accent]) {
          const original = part.brightness;
          part.brightness = 24;
          if (view._starterPeriods().length) throw new Error(name + ' too dim in starter');
          part.brightness = 25;
          if (!view._starterPeriods().length) throw new Error(name + ' rejected at the minimum');
          part.brightness = original;
        }
      }
      scene('Night').accent.brightness = 80;
      if (view._starterPeriods().length) throw new Error('Starter too bright overnight');
      scene('Night').accent.brightness = 32;
      delete scenes[scene('Night').id];
      if (view._starterPeriods().length) throw new Error('Unsafe starter substitution');
      Object.assign(C, before);
    }, [builtIn, plans]);
    const u1 = await pg.evaluate(async ([U, builtIn]) => { eval(U.replace(/^const /, 'var ').replace(/\n\s*const /g, '\nvar '));
      const p = document.querySelector('light-manager-panel'); const C = p.store._config;
      const focus = Object.values(builtIn).find((x) => x.name === 'Focus'), night = Object.values(builtIn).find((x) => x.name === 'Night');
      C.scenes = { ...C.scenes, [focus.id]: focus, [night.id]: night };
      Object.assign(C.status.rooms.r1, { on: false, current_scene_id: focus.id, override_scene_id: focus.id, external: [] });
      Object.assign(C.status.rooms.r2, { on: true, current_scene_id: night.id });
      p.store._config = { ...C }; await p.updateComplete;
      const R = p.renderRoot, out = {};
      out.firstOff = R.querySelector('.roompill .name').textContent.trim(); // Living area (on) before Lounge (off)
      C.status.rooms.r1.on = true; p.store._config = { ...C }; await p.updateComplete;
      const pills = [...R.querySelectorAll('.roompill')];
      out.rows = pills.map((pl) => { const bg = rgb(getComputedStyle(pl).backgroundColor), fill = rgb(getComputedStyle(pl.querySelector('.fill')).backgroundColor);
        const texts = [pl.querySelector('.name'), ...pl.querySelectorAll('.sub')];
        const worst = Math.min(...texts.flatMap((t) => [cr(ink(t, bg), bg), cr(ink(t, fill), fill)]));
        const badge = rgb(getComputedStyle(pl.querySelector('.badge')).backgroundColor), pwr = getComputedStyle(pl.querySelector('.pwr')).backgroundColor;
        return { name: pl.querySelector('.name').textContent.trim(), bg: bg.slice(0, 3).map(Math.round), worst: Math.round(worst * 100) / 100, badgeA: badge[3], pwr }; });
      return out; }, [U, builtIn]);
    const [lounge, living] = ['Lounge', 'Living area'].map((n) => u1.rows.find((r) => r.name === n));
    const solid = theme === 'light' ? 'rgb(31, 31, 31)' : 'rgb(255, 180, 105)';
    if (u1.firstOff !== 'Living area' || !lounge || !living || !(lounge.bg[2] > lounge.bg[0]) || !(living.bg[0] > living.bg[2])
        || u1.rows.some((r) => r.worst < 4.5 || r.badgeA !== 1 || r.pwr !== solid)) errs.push(`${theme}: u1 on look ${JSON.stringify(u1)}`);
    await pg.screenshot({ path: path.join(out, `${theme}-u1-rooms-on.png`) });
    // u5: off, the room page's brightness bar is flat and says what it does
    const u5 = await pg.evaluate(async () => { const p = document.querySelector('light-manager-panel'); const C = p.store._config;
      C.status.rooms.r1.on = false; p.store._config = { ...C }; p.views.rooms._openRoom('r1'); await p.updateComplete;
      const bar = p.renderRoot.querySelector('.big .bri'); const cs = getComputedStyle(bar);
      return { text: bar.innerText.replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, off: bar.classList.contains('is-off') }; });
    if (u5.text !== 'Off · drag to turn on' || u5.bg !== 'rgba(0, 0, 0, 0)' || !u5.off) errs.push(`${theme}: u5 off bar ${JSON.stringify(u5)}`);
    await pg.screenshot({ path: path.join(out, `${theme}-u5-room-off.png`) });
    // u3: every built-in scene's tile text keeps 4.5:1 on every colour that can be under it (both layers, the drifting
    // gradient's in-between colours, the dark theme's dimming and the scrim), measured independently of tileLayers
    const u3 = await pg.evaluate(async ([U, builtIn, dark]) => { eval(U.replace(/^const /, 'var ').replace(/\n\s*const /g, '\nvar '));
      const p = document.querySelector('light-manager-panel'); p.store._roomId = undefined; p.store._tab = 'scenes';
      p.store._config = { ...p.store._config, scenes: builtIn }; await p.updateComplete;
      const bad = [], dots = {};
      for (const t of p.renderRoot.querySelectorAll('.tile')) {
        const name = t.querySelector('.name').textContent.trim(); dots[name] = t.style.getPropertyValue('--sc').trim();
        const stops = [...t.querySelectorAll('.tlayer')].map((l) => (l.style.background.match(/rgb\([^)]*\)/g) || []).map(rgb));
        const cols = stops.flatMap((st) => st.length < 2 ? st : st.slice(1).flatMap((c, i) => [0, .25, .5, .75].map((f) => mix(c, f, st[i]))));
        const cs = getComputedStyle(t), scr = parseFloat(cs.getPropertyValue('--scr')) || 0, sc = (cs.getPropertyValue('--scrc') || '255,255,255').split(',').map(Number);
        const shown = cols.map((c) => mix(sc, scr, dark ? mix([0, 0, 0], 0.14, c) : c));
        for (const el of [t.querySelector('.meta'), t.querySelector('.name')]) {
          const c = rgb(getComputedStyle(el).color), w = Math.min(...shown.map((bg) => cr(c, bg)));
          if (w < 4.5) bad.push(`${name} ${el.className} ${w.toFixed(2)}`);
        }
        const bars = t.querySelector('.bbars,.bbar'); if (!bars || !/^(Main \d+% · Accent \d+%|Brightness \d+%)$/.test(bars.getAttribute('aria-label') || '') || bars.title !== bars.getAttribute('aria-label')) bad.push(`${name} bars unlabelled`);
      }
      return { n: p.renderRoot.querySelectorAll('.tile').length, bad, dots }; }, [U, builtIn, theme === 'dark']);
    if (u3.n !== Object.keys(builtIn).length || u3.bad.length) errs.push(`${theme}: u3 tiles ${u3.n} ${u3.bad.join('; ')}`);
    await pg.screenshot({ path: path.join(out, `${theme}-u3-tiles.png`), fullPage: true });
    // u4: in dark the timeline bands are dimmed
    const u4 = await pg.evaluate(async () => { const p = document.querySelector('light-manager-panel'); p.store._tab = 'plans'; await p.updateComplete;
      return getComputedStyle(p.renderRoot.querySelector('.tl > span')).filter; });
    if (u4 !== (theme === 'dark' ? 'brightness(0.7)' : 'none')) errs.push(`${theme}: u4 timeline filter ${u4}`);
    await pg.close();
    // u5: the cards bundle gives every built-in scene the same dot colour as the panel (one helper, look.dotRgb). The
    // card side gets what select.py sends: kelvin for a white, a colour hex (Tanner Helland for whites) otherwise.
    const cpg = await b.newPage({ viewport: { width: 390, height: 900 } });
    cpg.on('pageerror', (e) => errs.push(`${theme} cards: ${e.message}`));
    await cpg.goto(`http://127.0.0.1:8779/cards.html?${theme}`); await cpg.evaluate(() => window.cardsReady);
    const u5c = await cpg.evaluate(async ([builtIn, dots]) => {
      const shown = (s) => s.main_colour ? { ...s, ...s.main_colour } : s.kind === 'colour' && s.accent ? { ...s, ...s.accent } : s;
      const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
      const scenes = Object.values(builtIn).map((s) => { const p = shown(s), dyn = p.type === 'dynamic' && p.palette?.length, rgbc = p.color_mode === 'rgb' && p.rgb_color;
        return { id: s.id, name: s.name, icon: 'mdi:palette', favourite: true, picture: '/x.svg', color: hex(dyn ? p.palette[0] : rgbc ? p.rgb_color : [255, 200, 150]),
          ...(!dyn && !rgbc && p.color_temp_kelvin ? { kelvin: p.color_temp_kelvin } : {}) }; });
      const h = window.hass, st = h.states['select.study_scene']; // a new states object: the cards cache per states object
      const el = document.createElement('light-manager-hue-card'); el.setConfig({ type: 'custom:light-manager-hue-card', entity: 'select.study_scene', brightness: true });
      el.hass = { ...h, states: { ...h.states, 'select.study_scene': { ...st, attributes: { ...st.attributes, scenes } } } }; document.body.append(el); await el.updateComplete;
      const off = []; for (const c of el.shadowRoot.querySelectorAll('.chip')) { const o = c.querySelector('.orb'); if (!o) continue;
        const n = c.textContent.trim(); const want = dots[n]; if (o.style.getPropertyValue('--o').trim() !== want) off.push(`${n} ${o.style.getPropertyValue('--o')} vs ${want}`); }
      // u6: Compact controls show whole chips only, ending with "+N"; default icons come from the room name
      const cc = [...document.querySelectorAll('light-manager-hue-card')].find((x) => !x._config.brightness && x._config.entity === 'select.kitchen_scene');
      const row = cc.shadowRoot.querySelector('.chips'), rr = row.getBoundingClientRect();
      const vis = [...row.querySelectorAll('.chip')].filter((x) => !x.hidden);
      const cut = vis.filter((x) => x.getBoundingClientRect().right > rr.right + 0.5).length, more = row.querySelector('.more');
      const icons = ['study', 'laundry', 'kitchen', 'passageway'].map((r) => [...document.querySelectorAll('light-manager-toggle-card, light-manager-icon-toggle-card, light-manager-hue-card, light-manager-slider-card')]
        .find((x) => x._config.entity === `select.${r}_scene`)?.shadowRoot.querySelector('ha-icon')?.getAttribute('icon'));
      // Compact controls get the same "on" tint as the Room button (Kitchen is on Night)
      const rc = [...document.querySelectorAll('light-manager-room-card')].find((x) => x._config.entity === 'select.kitchen_scene');
      const compactBg = getComputedStyle(cc.shadowRoot.querySelector('.compact')).backgroundColor, roomBg = getComputedStyle(rc.shadowRoot.querySelector('.pill')).backgroundColor;
      return { n: scenes.length, off, cut, more: more && !more.hidden ? more.textContent : '', hidden: row.querySelectorAll('.chip[hidden]:not(.more)').length, icons: icons.join(','),
        compactBg, roomBg, compactOn: cc.shadowRoot.querySelector('.compact').classList.contains('on') };
    }, [builtIn, u3.dots]);
    if (!u5c.compactOn || u5c.compactBg !== u5c.roomBg) errs.push(`${theme}: compact on tint ${u5c.compactBg} vs room ${u5c.roomBg}`);
    if (u5c.off.length || u5c.n !== Object.keys(builtIn).length) errs.push(`${theme}: u5 dot colours differ: ${u5c.off.join('; ')}`);
    if (u5c.cut || !/^\+\d+$/.test(u5c.more) || Number(u5c.more.slice(1)) !== u5c.hidden) errs.push(`${theme}: u6 compact chips ${JSON.stringify(u5c)}`);
    if (u5c.icons !== 'mdi:desk,mdi:washing-machine,mdi:stove,mdi:shoe-print') errs.push(`${theme}: u6 room icons ${u5c.icons}`);
    await cpg.screenshot({ path: path.join(out, `${theme}-cards.png`), fullPage: true });
    await cpg.evaluate(() => customElements.get('lm-room-popup').show(window.hass, 'select.study_scene')); await cpg.waitForTimeout(250);
    const pop = await cpg.evaluate(() => { const r = document.querySelector('lm-room-popup').shadowRoot;
      return { warmth: !!r.querySelector('.warmth'), sub: r.querySelector('.bri .sub').textContent.trim() }; });
    if (pop.warmth || pop.sub !== 'Off · drag to turn on') errs.push(`${theme}: u5 pop-up off ${JSON.stringify(pop)}`);
    await cpg.screenshot({ path: path.join(out, `${theme}-popup-off.png`) });
    await cpg.close();
    // u2: phones (360 and 390): the plan line shows in full with a long plan name, only the power button stays on a room
    // row, nothing scrolls sideways and the tab bar lines up with the content
    for (const w of [360, 390]) {
      const ph = await b.newPage({ viewport: { width: w, height: 800 } });
      ph.on('pageerror', (e) => errs.push(`${theme} ${w}: ${e.message}`));
      await ph.goto(`http://127.0.0.1:8779/?${theme}`); await ph.waitForTimeout(400);
      const u2 = await ph.evaluate(async () => { const p = document.querySelector('light-manager-panel'); const C = p.store._config;
        C.schedules.d.name = 'Kitchen & bathroom weekdays'; p.store._config = { ...C }; await p.updateComplete; const R = p.renderRoot;
        const lines = [...R.querySelectorAll('.roompill .planline')];
        const main = R.querySelector('main'), m = main.getBoundingClientRect(), tabs = R.querySelector('.navtabs').getBoundingClientRect();
        const inset = m.left + parseFloat(getComputedStyle(main).paddingLeft);
        return { full: lines.length > 0 && lines.every((l) => l.scrollHeight <= l.clientHeight + 1 && l.scrollWidth <= l.clientWidth + 1),
          text: lines.map((l) => l.textContent).join('|'), acts: [...R.querySelectorAll('.roompill .act')].filter((a) => a.offsetWidth).length,
          scroll: document.documentElement.scrollWidth - window.innerWidth, tabs: [Math.round(tabs.left - inset), Math.round(m.right - parseFloat(getComputedStyle(main).paddingRight) - tabs.right)],
          tabH: R.querySelector('.navtabs button').offsetHeight }; });
      if (!u2.full || !u2.text.includes('Kitchen & bathroom weekdays · next') || u2.acts || u2.scroll > 0 || u2.tabs.some((d) => Math.abs(d) > 1) || u2.tabH < 44) errs.push(`${theme} ${w}: u2 phone ${JSON.stringify(u2)}`);
      await ph.screenshot({ path: path.join(out, `${theme}-u2-${w}.png`) });
      await ph.close();
    }
  }
  // d5: the "Light Manager rooms" automatic section (cards bundle): registers once, generates, editor round-trips
  {
    const pg = await b.newPage({ viewport: { width: 390, height: 900 } });
    pg.on('pageerror', (e) => errs.push(`strategy: ${e.message}`));
    await pg.goto('http://127.0.0.1:8779/strategy.html'); await pg.waitForTimeout(300);
    const st = await pg.evaluate(async () => {
      const S = customElements.get('ll-strategy-section-light-manager'); const hass = window.hass; const out = {};
      out.registered = (window.customStrategies || []).filter((x) => x.type === 'light-manager' && x.strategyType === 'section').length;
      const all = await S.generate({ type: 'custom:light-manager' }, hass);
      out.all = all.cards.map((c) => `${c.type}:${c.entity}`).join(',');
      const picked = await S.generate({ type: 'custom:light-manager', title: 'Lights', only_listed: true, rooms: [{ room: 'gone' }, { room: 'study', card: 'bri' }] }, hass);
      out.picked = picked.cards.map((c) => c.type === 'heading' ? `h:${c.heading}` : `${c.type}:${c.entity}`).join(',');
      const stub = S.getStubConfig(hass); out.stub = stub.type;
      out.lazy = !customElements.get('light-manager-section-editor') && !customElements.get('light-manager-card-editor'); // C3: editors load on demand
      const ed = await S.getConfigElement(); ed.hass = hass; ed.setConfig({ type: 'custom:light-manager', card: 'tog' }); document.body.append(ed); await ed.updateComplete;
      let got; ed.addEventListener('config-changed', (e) => (got = e.detail.config));
      const sel = ed.shadowRoot.querySelector('select[aria-label="Card for Study"]'); sel.value = 'hue'; sel.dispatchEvent(new Event('change'));
      out.edited = JSON.stringify(got);
      ed.setConfig(got); await ed.updateComplete; out.roundtrip = ed.shadowRoot.querySelector('select[aria-label="Card for Study"]').value;
      out.rows = ed.shadowRoot.querySelectorAll('[data-roomlist] .row').length;
      out.fits = document.documentElement.scrollWidth <= 390;
      return out;
    });
    if (st.registered !== 1 || st.all !== 'custom:light-manager-room-card:select.laundry_scene,custom:light-manager-room-card:select.study_scene'
        || st.picked !== 'h:Lights,custom:light-manager-slider-card:select.study_scene' || st.stub !== 'custom:light-manager'
        || st.roundtrip !== 'hue' || st.rows !== 2 || !st.edited.includes('"card":"tog"') || !st.fits || !st.lazy) errs.push(`strategy ${JSON.stringify(st)}`);
    await pg.screenshot({ path: path.join(out, 'strategy-editor.png'), fullPage: true });
    // c3/c2: on every card the room icon (the Room button: the pill) toggles and a + opens the pop-up; the tiles have
    // no +, fill their grid cell (rows "auto") and the room-icon tile is offered by the section and its editor
    const cards = await pg.evaluate(async () => {
      const hass = { ...window.hass, calls: [], callService(d, s, data) { this.calls.push(data?.action || s); return Promise.resolve(); } };
      const res = [];
      for (const [type, extra] of [['room', {}], ['slider', {}], ['scenes', {}], ['hue', { brightness: true }], ['hue', { brightness: false }], ['toggle', {}], ['icon-toggle', {}]]) {
        const el = document.createElement(`light-manager-${type}-card`); el.setConfig({ type: `custom:light-manager-${type}-card`, entity: 'select.study_scene', ...extra });
        el.hass = hass; document.body.append(el); await el.updateComplete; const R = el.shadowRoot;
        const pop = document.querySelector('lm-room-popup'); if (pop) pop.open = false;
        hass.calls.length = 0; (R.querySelector('button.badge') || R.querySelector('.pill[role=button]') || R.querySelector('.tile')).click();
        const toggled = hass.calls.join() === 'toggle';
        hass.calls.length = 0; R.querySelector('.plus')?.click();
        const opened = !!document.querySelector('lm-room-popup')?.open && !hass.calls.length;
        res.push(`${type}${extra.brightness === false ? 'c' : ''}:${toggled ? 'T' : '-'}${opened ? 'P' : '-'}${type.includes('toggle') ? el.getGridOptions().rows : ''}`);
        el.remove();
      }
      const pop = document.querySelector('lm-room-popup'); if (pop) pop.open = false;
      const S = customElements.get('ll-strategy-section-light-manager');
      const g = await S.generate({ type: 'custom:light-manager', card: 'itog' }, hass);
      // even rows: an icon toggle beside a one-row card takes one row; a row of toggles keeps its square tiles
      const mixed = await S.generate({ type: 'custom:light-manager', rooms: [{ room: 'study', card: 'room' }, { room: 'laundry', card: 'itog' }] }, hass);
      const even = mixed.cards[1].grid_options.rows === 1 && g.cards.every((c) => c.grid_options.rows === undefined);
      const ce = await customElements.get('light-manager-toggle-card').getConfigElement(); ce.hass = hass; ce.setConfig({ type: 'custom:light-manager-toggle-card', entity: 'select.study_scene' });
      document.body.append(ce); await ce.updateComplete; let typ; ce.addEventListener('config-changed', (e) => (typ = e.detail.config.type));
      const cb = ce.shadowRoot.querySelector('input[type=checkbox]'); cb.checked = true; cb.dispatchEvent(new Event('change')); ce.remove();
      const ed = await S.getConfigElement(); ed.hass = hass; ed.setConfig({ type: 'custom:light-manager' }); document.body.append(ed); await ed.updateComplete;
      const offered = [...ed.shadowRoot.querySelectorAll('option')].some((o) => o.value === 'itog');
      const documented = (window.customCards || []).filter(c => c.type.startsWith('light-manager-') &&
        c.documentationURL === 'https://github.com/MattH5/HA_Light_Manager#light-manager-cards');
      if (documented.length !== 6) throw new Error('Expected six cards with a documentation link');
      return { res: res.join(' '), gen: g.cards[0]?.type, offered, typ, even, picker: (window.customCards || []).some((c) => c.type === 'light-manager-icon-toggle-card') };
    });
    if (cards.res !== 'room:TP slider:TP scenes:TP hue:TP huec:TP toggle:T-auto icon-toggle:T-auto' || cards.gen !== 'custom:light-manager-icon-toggle-card'
        || !cards.offered || !cards.picker || cards.typ !== 'custom:light-manager-icon-toggle-card' || !cards.even) errs.push(`cards ${JSON.stringify(cards)}`);
    await pg.close();
  }
  await b.close(); srv.close();
  errs.forEach(annotate);
  console.log(errs.length ? `ERRORS:\n${errs.join('\n')}` : `OK, screenshots in ${out}`);
  process.exit(errs.length ? 1 : 0);
})().catch(error => {
  annotate(error.message);
  console.error(error);
  process.exit(1);
});
