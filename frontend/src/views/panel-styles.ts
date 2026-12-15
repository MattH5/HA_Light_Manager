/** Styles for the panel shell and all views (shared tokens live in ../styles.ts). */
import { css } from "lit";

export const panelStyles = css`
      :host {
        display: block; min-height: 100vh; background: var(--lm-bg); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
        --a-bg: #f4f4f2; --a-text: #1f1f1f; --a-sub: #5f6368; --a-offBg: #e6e6e3; --a-offBadge: #f7f7f5; --a-onText: #2a1a08;
        --a-swOn: #1f1f1f; --a-swOff: #c4c4c0; --a-selBg: #1f1f1f; --a-selText: #ffffff; --a-chipBg: rgba(255, 255, 255, 0.6);
        --a-group: #ffffff; --a-divider: #ecece9; --a-danger: #b3261e; --mix: 48%; --warmDeep: #2a1a08; --sc: #ffb469;
      }
      :host(.dark) {
        --a-bg: #141416; --a-text: #ececec; --a-sub: #a8abb0; --a-offBg: #26272b; --a-offBadge: #33353a; --a-onText: #ffe6c7;
        --a-swOn: #ffb469; --a-swOff: #4a4c52; --a-selBg: #ffb469; --a-selText: #2a1a08; --a-chipBg: rgba(255, 255, 255, 0.08);
        --a-group: #1d1e21; --a-divider: #2a2b2f; --a-danger: #ff8a80; --mix: 30%; color-scheme: dark;
      }
      /* ---- design A: app bar, tabs, pills, chips, grouped lists ---- */
      .appbar { display: flex; align-items: center; gap: 10px; padding: 14px 16px 6px; max-width: 720px; margin: 0 auto; }
      .appbar .t { font-size: 20px; font-weight: 700; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .appbar .t.editable { cursor: text; }
      .ib { width: 40px; height: 40px; border-radius: 50%; background: var(--a-offBg); color: var(--a-text); display: flex; align-items: center; justify-content: center; flex: none; }
      .ib ha-icon { --mdc-icon-size: 20px; }
      /* the tab bar lines up with the content below it (main: 720px wide with 16px, on phones 12px, side padding) */
      .navtabs { display: flex; gap: 4px; padding: 4px; margin: 4px max(16px, calc((100% - 688px) / 2)) 0; border-radius: 24px; background: var(--a-offBg);
        position: sticky; top: 6px; z-index: 5; box-shadow: 0 0 0 6px var(--lm-bg); }
      .navtabs button { flex: 1; height: 36px; border-radius: 18px; font-size: 13px; font-weight: 500; display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 0; }
      .navtabs button.sel { background: var(--a-selBg); color: var(--a-selText); font-weight: 700; }
      .sect { font-size: 11px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--a-sub); margin: 8px 4px 0; display: flex; align-items: center; gap: 8px; min-height: 32px; }
      .sect .grow { flex: 1; }
      .add { height: 32px; border-radius: 16px; background: var(--a-selBg); color: var(--a-selText); font-size: 13px; font-weight: 600; padding: 0 12px 0 8px;
        display: inline-flex; align-items: center; gap: 4px; text-transform: none; letter-spacing: 0; flex: none; }
      .add.plain { background: var(--a-offBg); color: var(--a-text); padding: 0 12px; }
      .add ha-icon { --mdc-icon-size: 18px; }
      .pill { display: flex; align-items: center; gap: 10px; min-height: 56px; border-radius: 28px; padding: 6px; position: relative; overflow: hidden;
        background: var(--a-offBg); color: var(--a-text); width: 100%; text-align: left; }
      .pill.tall { min-height: 64px; border-radius: 32px; }
      .pill.center { justify-content: center; gap: 6px; font-weight: 600; font-size: 14px; }
      .pill.off { opacity: 0.55; }
      .tinted { background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .badge { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; position: relative;
        background: var(--a-offBadge); color: var(--a-sub); }
      .badge ha-icon { --mdc-icon-size: 22px; }
      .badge.lit { background: var(--sc); color: var(--warmDeep); }
      .txt { min-width: 0; flex: 1; position: relative; line-height: 1.3; }
      .name { font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .txt .sub { font-size: 13px; opacity: 0.78; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .fill { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); pointer-events: none; }
      .is-off .fill { opacity: 0; }
      .is-off .badge.lit { background: var(--a-offBadge); color: var(--a-sub); }
      .drag { touch-action: pan-y; user-select: none; -webkit-user-select: none; }
      .drag:not(.is-off) .txt { color: var(--a-onText); }
      .pwr { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; background: var(--a-offBadge); color: var(--a-sub); display: flex; align-items: center; justify-content: center; flex: none; position: relative; }
      .drag:not(.is-off) .pwr { background: var(--sc); color: var(--warmDeep); }
      /* Plain room icon, palette + cog + power round buttons; the name ellipsises first */
      .roompill { gap: 8px; cursor: pointer; }
      .roompill .pwr { margin-left: 0; }
      .act { width: 40px; height: 40px; border-radius: 50%; background: var(--a-chipBg); color: inherit; display: flex; align-items: center; justify-content: center; flex: none; position: relative; padding: 0; }
      .act ha-icon { --mdc-icon-size: 20px; }
      .drag:not(.is-off) .act { color: var(--a-onText); }
      /* u1: one "on" look in light and dark, from the scene's dot colour (look.tintVars): the row or block is tinted
         (light: a pale version of the light, dark: a dark one, so 5000K is cool blue-grey and 2200K amber), the
         brightness fill a step stronger, the room icon filled with the colour (glowing in dark) and power solid
         (black in light, orange in dark). Off: a white card, an outlined icon. */
      .ontint { --tint: var(--tl); --tintf: var(--tlf); }
      :host(.dark) .ontint { --tint: var(--td); --tintf: var(--tdf); }
      .roompill { background: var(--a-group); }
      .roompill:not(.is-off) { background: var(--tint); color: var(--a-onText); }
      .roompill .fill { background: var(--tintf); }
      .roompill.is-off .act, .roompill.is-off .pwr { background: var(--a-offBg); color: var(--a-text); }
      .ontint .badge.lit { background: var(--dot); color: #2a1a08; }
      :host(.dark) .ontint:not(.is-off):not(.offstate) .badge.lit { box-shadow: 0 0 14px 1px color-mix(in srgb, var(--dot) 55%, transparent); }
      .ontint.is-off .badge.lit, .ontint.offstate .badge { background: none; color: var(--a-sub); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--a-sub) 40%, transparent); }
      .drag.ontint:not(.is-off) .pwr { background: var(--a-selBg); color: var(--a-selText); }
      /* u2: on a narrow screen a room row keeps only its power button (a tap on the row opens the room page) */
      .roomlist { display: flex; flex-direction: column; gap: 10px; container-type: inline-size; }
      @container (max-width: 600px) { .roompill .act { display: none; } }
      .roompill .planline { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
      .lede { font-size: 13px; line-height: 1.4; color: var(--a-sub); padding: 2px 4px 0; }
      .lede .more { font-size: 13px; opacity: 0.8; margin-top: 4px; }
      .sw { width: 46px; height: 28px; border-radius: 14px; position: relative; flex: none; background: var(--a-swOff); }
      .sw span { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: left .15s; }
      .sw[aria-pressed="true"] { background: var(--a-swOn); }
      .sw[aria-pressed="true"] span { left: 21px; }
      /* u7: a lighter switch for lists of rows (Controls): outlined track, the knob carries the state */
      .sw.lite { background: transparent; box-shadow: inset 0 0 0 1.5px var(--a-swOff); }
      .sw.lite span { background: var(--a-swOff); box-shadow: none; }
      .sw.lite[aria-pressed="true"] { background: color-mix(in srgb, var(--a-swOn) 12%, transparent); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--a-swOn) 50%, transparent); }
      .sw.lite[aria-pressed="true"] span { background: var(--a-swOn); }
      /* u7 surfaces: white cards for groups you act on (room rows, room page top block, controls), grey for fields and chips */
      .pill.bindrow { background: var(--a-group); }
      .pill.bindrow .badge, .pill.bindrow .flowl .step { background: var(--a-offBg); }
      .flowl, .rowi input { color: var(--a-text); }
      .chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
      .chips::-webkit-scrollbar { display: none; }
      .chips.wrap { flex-wrap: wrap; overflow: visible; }
      .achip { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px 0 4px; border-radius: 18px; font-size: 13px; font-weight: 500;
        background: var(--a-chipBg); color: inherit; white-space: nowrap; }
      .achip.plain { padding-left: 12px; }
      .achip.sel { background: var(--a-selBg); color: var(--a-selText); padding-left: 12px; }
      .achip.sel .orb { display: none; }
      /* A selected scene chip is tinted in the scene's own colour with a ring; its orb stays */
      .achip.scenechip.sel { background: color-mix(in srgb, var(--sc) 48%, var(--a-offBg)); color: var(--a-onText); font-weight: 600; padding-left: 4px;
        box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); }
      .achip.scenechip.plain.sel { padding-left: 12px; }
      .achip.scenechip.sel .orb { display: block; }
      :host(.dark) .achip.scenechip.sel { background: color-mix(in srgb, var(--sc) 30%, var(--a-offBg)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); }
      .achip.small { height: 32px; font-size: 13px; padding: 0 10px 0 3px; }
      /* u7: chips keep their look but get a 44px touch target */
      .achip { position: relative; }
      .achip::after { content: ""; position: absolute; inset: -4px 0; }
      .achip.small::after { inset: -6px 0; }
      .achip.small.plain { padding-left: 10px; }
      .achip.small .orb { width: 24px; height: 24px; }
      .achip.on-off { background: var(--a-offBg); }
      .achip ha-icon { --mdc-icon-size: 18px; }
      .orb { width: 28px; height: 28px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #fff, var(--sc)); }
      /* u4: in dark the colour dots are smaller and softer, and the timeline bands about 30% dimmer (same order),
         so the cool white of a Bright period isn't the brightest thing on screen */
      :host(.dark) .orb { width: 24px; height: 24px; margin-left: 2px;
        background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--sc) 55%, #fff), color-mix(in srgb, var(--sc) 80%, #000)); }
      :host(.dark) .achip.small .orb { width: 20px; height: 20px; }
      :host(.dark) .orb.big { width: 34px; height: 34px; }
      :host(.dark) .tl > span { filter: brightness(0.7); }
      .big { border-radius: 28px; padding: 14px; display: flex; flex-direction: column; gap: 12px; }
      .big .badge { width: 52px; height: 52px; }
      .big .badge ha-icon { --mdc-icon-size: 24px; }
      .big.offstate { background: var(--a-group); color: var(--a-text); }
      .big.tinted { background: var(--tint); }
      .big.offstate .achip:not(.sel) { background: var(--a-offBg); }
      /* u5: off, the brightness bar is flat and says what it does */
      .big.offstate .bri { background: transparent; box-shadow: inset 0 0 0 1.5px var(--a-swOff); }
      .bri.is-off b { color: var(--a-sub); font-weight: 500; }
      .bri.is-off .bl { display: none; }
      .bri { position: relative; height: 48px; border-radius: 24px; background: var(--a-chipBg); overflow: hidden; }
      .bri .lvl { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); background: rgba(255,255,255,.92); pointer-events: none; }
      .bri.is-off .lvl { opacity: 0; }
      :host(.dark) .bri .lvl { background: color-mix(in srgb, var(--sc) 45%, transparent); }
      :host(.dark) .ontint .bri .lvl { background: color-mix(in srgb, var(--dot) 20%, var(--tintf)); }
      .bri b, .slider b { position: absolute; left: 16px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 14px; pointer-events: none; }
      .bri b { color: var(--a-onText); }
      .glist { border-radius: 24px; background: var(--a-group); overflow: hidden; }
      .rowi { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 14px; border-top: 1px solid var(--a-divider); width: 100%; text-align: left; }
      .glist > .rowi:first-child, .glist > :first-child > .rowi:first-child { border-top: none; }
      .rowi .ic { width: 32px; height: 32px; border-radius: 50%; background: var(--a-offBg); display: flex; align-items: center; justify-content: center; flex: none; color: var(--a-sub); }
      .rowi .ic ha-icon { --mdc-icon-size: 18px; }
      .rowi .name { font-weight: 500; }
      .rowi .val { font-size: 13px; color: var(--a-sub); white-space: nowrap; min-width: 0; text-align: right; }
      .rowi .chev { --mdc-icon-size: 18px; color: var(--a-sub); transition: transform .15s; }
      .rowi.open .chev { transform: rotate(90deg); }
      .rowi.danger .name { color: var(--a-danger); }
      .rowbody { padding: 4px 14px 16px; display: flex; flex-direction: column; gap: 12px; }
      .tl { position: relative; height: 40px; border-radius: 20px; overflow: hidden; display: flex; background: var(--a-offBg); }
      .tl > span { height: 100%; }
      .tl .now { position: absolute; top: 4px; bottom: 4px; width: 3px; border-radius: 2px; background: var(--a-text); box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--a-bg) 70%, transparent); }
      .tl.empty { align-items: center; justify-content: center; font-size: 13px; color: var(--a-sub); }
      .tticks { display: flex; justify-content: space-between; font-size: 12px; color: var(--a-sub); padding: 0 8px; margin-top: 4px; line-height: 1.2; }
      .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      @media (min-width: 720px) { .grid2 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      /* Scene tiles keep their light-mode colours in dark mode too; only the page around them goes dark */
      .tile { border-radius: 24px; padding: 12px 26px 12px 12px; display: flex; flex-direction: column; gap: 4px; min-height: 132px; position: relative; text-align: left;
        color: #2a1a08; background: color-mix(in srgb, var(--sc) 48%, #e6e6e3); }
      .tile .top { display: flex; align-items: center; justify-content: space-between; margin: 0 -14px auto 0; padding-bottom: 8px; gap: 6px; }
      .tile .badge { width: 40px; height: 40px; }
      .tile .badge.lit { color: #2a1a08; }
      .tile .badge ha-icon { --mdc-icon-size: 20px; }
      .tile .star { color: inherit; opacity: 0.85; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; margin: -6px -6px 0 0; flex: none; }
      .tile .star ha-icon { --mdc-icon-size: 18px; }
      .tile .meta { font-size: 13px; }
      .tile .dyn { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; opacity: 0.8; }
      .tile.grad { color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.25); }
      .tile.grad .badge { background: rgba(255,255,255,.3); color: #fff; }
      .tile .name { font-size: 15px; font-weight: 600; white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; line-height: 1.25; }
      /* u3: the text colour and a soft scrim under it come from every colour that can be under the text (tileLayers);
         in dark the whole tile is dimmed a little (TILE_DIM) under the scrim */
      .tile { --scr: var(--scrL, 0); }
      :host(.dark) .tile { --scr: var(--scrD, 0); }
      .tile::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
        background: linear-gradient(to top, rgba(var(--scrc), var(--scr)) 0, rgba(var(--scrc), var(--scr)) 52%, rgba(var(--scrc), 0) 80%); }
      :host(.dark) .tile::after { background: linear-gradient(to top, rgba(var(--scrc), var(--scr)) 0, rgba(var(--scrc), var(--scr)) 52%, rgba(var(--scrc), 0) 80%), rgba(0, 0, 0, .14); }
      .tile.txd { --scrc: 255, 255, 255; color: #2a1a08; }
      .tile.txw { --scrc: 0, 0, 0; }
      .tile.txw .name, .tile.txw .meta { color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.3); }
      /* two-tone tiles: main lights on the top half, accent lights below, fading together in the middle */
      .tile { isolation: isolate; overflow: hidden; }
      .tlayer { position: absolute; inset: 0; z-index: -1; background-size: 220% 100% !important; background-position: 0 0; pointer-events: none; }
      .tlayer.topl { -webkit-mask-image: linear-gradient(to bottom, #000 34%, transparent 66%); mask-image: linear-gradient(to bottom, #000 34%, transparent 66%); }
      .tlayer.dyn { animation: tdrift var(--dur, 5s) linear infinite alternate; animation-play-state: paused; }
      .tile.onscreen .tlayer.dyn { animation-play-state: running; }
      lm-scene-picture.scenepic { margin-bottom: 4px; }
      /* Scene editor sections that match the picture */
      .appbar .t small.savestate { display: block; font-size: 11.5px; font-weight: 500; color: var(--a-sub); line-height: 1.2; }
      .appbar .t small.savestate.dirty { color: var(--a-text); font-weight: 600; } /* u4: orange only for things you can tap */
      .psec { border-radius: 20px; background: var(--a-group); padding: 12px; display: flex; flex-direction: column; gap: 10px; scroll-margin-top: 72px; transition: box-shadow .2s; }
      .psec.flash { box-shadow: 0 0 0 2px var(--a-swOn); }
      .psec .sh, .psec > .sh { display: flex; align-items: center; gap: 10px; }
      .sh .dot { width: 30px; height: 30px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); }
      .sh .t { flex: 1; min-width: 0; }
      .sh .t b { display: block; font-size: 15px; }
      .sh .t b.small { font-size: 14px; }
      .sh .t small { display: block; font-size: 13px; color: var(--a-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .psec .lbl { font-size: 13px; font-weight: 600; color: var(--a-sub); letter-spacing: .02em; margin-top: 2px; }
      .pchips { display: flex; flex-wrap: wrap; gap: 6px; }
      .pchips button { height: 34px; padding: 0 12px; border-radius: 17px; border: 0; background: var(--a-offBg); color: inherit; font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; }
      .pchips button.on { background: var(--a-selBg); color: var(--a-selText); }
      /* Big numbered swatches and labelled presets */
      .swgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 8px; }
      .bigsw { position: relative; aspect-ratio: 1; border-radius: 16px; border: 0; padding: 0; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
      .bigsw.one { max-width: 64px; }
      .bigsw em { position: absolute; left: 4px; bottom: 4px; font-style: normal; font-size: 10px; font-weight: 700; line-height: 14px; padding: 0 4px; border-radius: 5px; color: rgba(0,0,0,.6); background: rgba(255,255,255,.6); }
      /* the add tile is a swatch-sized dashed square (its own class: the generic .add button style is a 32px pill) */
      .bigsw.addsw { background: transparent; box-shadow: none; border: 1.5px dashed var(--a-swOff); color: var(--a-sub);
        display: flex; align-items: center; justify-content: center; width: 100%; height: auto; }
      .bigsw.lifting { box-shadow: 0 8px 20px rgba(0,0,0,.3); }
      .presets { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .preset { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 14px; border: 0; background: var(--a-offBg); color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; min-width: 0; }
      .preset span:last-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .preset .pbar { height: 22px; border-radius: 8px; }
      .preset.on { box-shadow: inset 0 0 0 2px var(--a-selBg); }
      .usedin { display: flex; flex-wrap: wrap; gap: 4px 12px; }
      .usedin .link { border: 0; background: none; padding: 0; font: inherit; color: var(--a-swOn); font-weight: 600; cursor: pointer; }
      .trybar { position: fixed; left: 50%; transform: translateX(-50%); bottom: max(12px, env(safe-area-inset-bottom, 0px)); width: min(560px, calc(100% - 24px)); z-index: 6;
        display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 14px; border-radius: 18px; background: #2a2b2f; color: #f1f1f1; font-size: 13px; box-shadow: 0 6px 20px rgba(0,0,0,.3); }
      .trybar span { flex: 1; }
      .trybar small { opacity: .8; }
      .trybar .btn { background: #ffb469; color: #2a1a08; }
      @keyframes tdrift { to { background-position: 100% 0; } }
      @media (prefers-reduced-motion: reduce) { .tlayer.dyn { animation: none; } }
      .tile .badge.lit { background: rgba(255,255,255,.62); }
      .bbars { position: absolute; right: 10px; top: 58px; bottom: 12px; width: 6px; display: flex; flex-direction: column; gap: 6px; }
      .bbars i { flex: 1; border-radius: 3px; background: linear-gradient(to top, rgba(255,255,255,.95) var(--b), rgba(255,255,255,.3) var(--b)); box-shadow: inset 0 0 0 1px rgba(42,26,8,.12); }
      .tile.cur { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); }
      /* frosted brightness bar on the right edge, filled from the bottom (never a dark fill) */
      .bbar { position: absolute; right: 10px; top: 62px; bottom: 12px; width: 6px; border-radius: 3px;
        background: linear-gradient(to top, rgba(255,255,255,.95) var(--b), rgba(255,255,255,.28) var(--b)); box-shadow: inset 0 0 0 1px rgba(42,26,8,.12); }
      .starpill { display: inline-flex; align-items: center; gap: 4px; height: 32px; min-width: 32px; max-width: calc(100% - 46px); padding: 0 10px 0 7px; border-radius: 16px;
        background: rgba(255,255,255,.55); color: #2a1a08; font-size: 11px; font-weight: 600; flex: 0 1 auto; }
      .starpill:not(.on) { padding: 0; justify-content: center; width: 32px; opacity: .8; }
      .starpill span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .starpill ha-icon { --mdc-icon-size: 16px; flex: none; }
      .tile.grad .starpill { color: #2a1a08; }
      .favtag { align-self: flex-start; margin-top: 6px; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: rgba(255,255,255,.7); color: #2a1a08; text-shadow: none; }
      .favtag.sug { background: transparent; border: 1.5px dashed rgba(42,26,8,.45); }
      .tile.grad .favtag.sug { border-color: rgba(255,255,255,.8); color: #fff; }
      .sect.extsect { width: 100%; text-align: left; cursor: pointer; }
      .sect.extsect ha-icon { --mdc-icon-size: 18px; }
      .favtag.src { background: rgba(42,26,8,.12); }
      .favtag.warn { background: rgba(179,38,30,.14); color: #8c1d18; white-space: normal; }
      .grip { position: absolute; right: 22px; bottom: 8px; width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.55); color: #2a1a08;
        display: flex; align-items: center; justify-content: center; touch-action: none; cursor: grab; }
      .grip ha-icon { --mdc-icon-size: 18px; }
      .tilewrap { display: flex; flex-direction: column; min-width: 0; border-radius: 24px; }
      .tilewrap > .tile { flex: 1; }
      .autorow { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 8px 12px; border-radius: 32px; text-align: left;
        background: color-mix(in srgb, #ffb469 40%, #e6e6e3); color: #2a1a08; }
      .autorow .badge { background: rgba(255,255,255,.7); color: #2a1a08; }
      .autorow .sub { opacity: .8; }
      .autorow.cur { box-shadow: inset 0 0 0 2px color-mix(in srgb, #ffb469 55%, #3a3330); }
      .flowl { display: flex; align-items: center; gap: 6px; font-size: 13px; flex-wrap: wrap; margin-top: 2px; }
      .flowl .step { height: 24px; line-height: 24px; border-radius: 12px; background: var(--a-offBadge); padding: 0 10px; display: inline-block; white-space: nowrap;
        max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
      .confirm { border-radius: 24px; padding: 14px; background: color-mix(in srgb, #ffb469 var(--mix), var(--a-offBg)); color: var(--a-onText); display: flex; flex-direction: column; gap: 10px; }
      .confirm .sub { white-space: normal; font-size: 13px; opacity: 0.9; }
      .planblock { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
      .gpreview { align-self: center; width: 88px; height: 88px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, var(--sc));
        box-shadow: 0 0 36px color-mix(in srgb, var(--sc) 70%, transparent); display: flex; align-items: center; justify-content: center; color: var(--warmDeep); flex: none; }
      .gpreview ha-icon { --mdc-icon-size: 34px; }
      .gpreview.grad { background: var(--grad); }
      .slider { position: relative; height: 48px; border-radius: 24px; overflow: hidden; }
      .slider .knob { position: absolute; top: 6px; bottom: 6px; width: 6px; border-radius: 3px; left: calc(var(--lvl, 60%) - 3px); background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.15); pointer-events: none; }
      .slider b { color: #2a1a08; }
      .slider.warmth { background: linear-gradient(90deg, #ff9a3c, #ffb469 18%, #ffd6a0 40%, #fff4e6 60%, #e8efff 80%, #cfe0ff); }
      .slider.lightbar { background: var(--a-offBg); }
      .slider.lightbar .lvl { position: absolute; left: 0; top: 0; bottom: 0; width: var(--lvl, 60%); background: color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); pointer-events: none; }
      .slider.lightbar b { color: var(--a-text); }
      /* network health (e1): orange is only for taps, so a busy network uses the danger colour on its icon and word */
      .nethealth .ic.busy { color: var(--a-danger); background: color-mix(in srgb, var(--a-danger) 14%, var(--a-group)); }
      .nethealth .netstate { font-weight: 600; color: var(--a-text); }
      .nethealth .netstate.busy { color: var(--a-danger); }
      .nethealth .netflag { margin-top: 4px; }
      .nethealth .sub { white-space: normal; }
      .flagtag { align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; margin-top: 4px; min-height: 24px; padding: 0 8px; border-radius: 12px;
        font-size: 13px; font-weight: 600; background: rgba(255,255,255,.88); color: #2a1a08; text-shadow: none; max-width: 100%; }
      .flagtag ha-icon { --mdc-icon-size: 14px; flex: none; }
      .flagnote { display: flex; gap: 8px; align-items: flex-start; padding: 10px 14px; border-radius: 16px; background: var(--a-group); font-size: 13px; color: var(--a-text); }
      .flagnote ha-icon { flex: none; --mdc-icon-size: 18px; color: var(--a-sub); }
      .fastnote ul { margin: 4px 0 0; padding-left: 18px; }
      .fastnote { display: flex; gap: 6px; align-items: flex-start; }
      .fastnote ha-icon { flex: none; margin-top: 1px; }
      .fastnote p { margin: 4px 0 0; }
      .fastnote p.seizure { margin: 0 0 4px; color: var(--a-text, var(--primary-text-color)); }
      .slider.range .rfill { position: absolute; top: 0; bottom: 0; left: var(--lo, 40%); right: calc(100% - var(--hi, 100%)); background: color-mix(in srgb, var(--sc) 70%, var(--a-offBg)); pointer-events: none; }
      :host(.dark) .slider.range .rfill { background: color-mix(in srgb, var(--sc) 38%, var(--a-offBg)); }
      .slider.range .rknob { position: absolute; top: 6px; bottom: 6px; width: 6px; border-radius: 3px; background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.2); }
      .slider.range .rknob[data-end="lo"] { left: calc(var(--lo, 40%) - 3px); }
      .slider.range .rknob[data-end="hi"] { left: min(calc(var(--hi, 100%) - 3px), calc(100% - 9px)); }
      .slider.range .rknob:focus-visible { outline: 2px solid var(--a-text); }
      :host(.dark) .slider.lightbar .lvl { background: color-mix(in srgb, var(--sc) 38%, var(--a-offBg)); }
      .fieldbig { height: 48px; border-radius: 24px; background: var(--a-offBg); border: none; padding: 0 18px; font-size: 15px; font-weight: 600; }
      /* Editor pages (scene, control) */
      .appbar.fixed { position: sticky; top: 0; z-index: 6; background: var(--lm-bg); border-bottom: 1px solid var(--a-divider); max-width: none; padding-left: max(12px, calc((100% - 640px) / 2)); padding-right: max(12px, calc((100% - 640px) / 2)); }
      .btn.primary.dangerfill { background: var(--a-danger); color: #fff; }
      :host(.dark) .btn.primary.dangerfill { color: #2a1a08; }
      .savebtn { min-height: 44px; padding: 0 20px; border-radius: 22px; font-weight: 700; }
      main.editpage { max-width: 640px; gap: 14px; padding-bottom: 96px; }
      main.editpage > * { flex-shrink: 0; }
      .hero { display: flex; gap: 12px; align-items: center; }
      .gpreview.small { width: 60px; height: 60px; align-self: auto; box-shadow: 0 0 24px color-mix(in srgb, var(--sc) 55%, transparent); }
      .gpreview.small ha-icon { --mdc-icon-size: 26px; }
      .hero .fieldbig { height: 56px; border-radius: 28px; font-size: 17px; font-weight: 500; min-width: 0; }
      .hintline { padding: 0 8px; margin-top: -6px; }
      .tryrow { gap: 8px; }
      .tryrow .btn, .tryrow select { min-height: 48px; border-radius: 24px; }
      .tryrow select { border: none; background: var(--a-offBg); min-width: 0; }
      .icchip { width: 48px; height: 48px; border-radius: 50%; background: var(--a-offBg); color: var(--a-text); display: flex; align-items: center; justify-content: center; flex: none; }
      .icchip.sel { background: var(--a-selBg); color: var(--a-selText); }
      .achip.morechip { height: 48px; border-radius: 24px; padding: 0 16px; }
      main.editpage .rowi .sub, main.editpage .rowi .name { white-space: normal; }
      .sub.wraps { white-space: normal; }
      .rowbody .seg { flex-wrap: nowrap; }
      .rowbody .seg button { min-width: 0; }
      .summary { background: var(--a-group); border-radius: 24px; padding: 12px 16px; display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; font-size: 13.5px; }
      .summary .sc { background: var(--a-offBg); border-radius: 14px; padding: 4px 10px; font-weight: 500; text-align: left; }
      .summary .sc.miss { background: transparent; outline: 2px dashed var(--a-swOn); outline-offset: -2px; color: var(--a-sub); }
      .summary .ar { color: var(--a-sub); }
      .stephead { font-size: 15px; font-weight: 700; padding: 6px 8px 0; margin-bottom: -4px; scroll-margin-top: 80px; }
      .rowsel { flex: 0 1 55%; min-width: 0; }
      .rowsel select { min-height: 40px; border-radius: 20px; border: none; background: var(--a-offBg); font-size: 13px; padding: 0 12px; }
      input.rowin { width: 96px; min-height: 40px; border-radius: 20px; border: none; text-align: right; padding: 0 12px; flex: none; font-size: 13px; }
      input.rowin.wide { width: 140px; text-align: left; }
      .delbtn { align-self: center; color: var(--a-danger); font-weight: 500; min-height: 48px; padding: 0 20px; display: inline-flex; align-items: center; gap: 8px; margin-top: 8px; }
      .btn.gotit { flex: 1; min-height: 48px; justify-content: center; border-radius: 24px; font-weight: 700; }
      .pairrow { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .pairrow input[type="number"] { width: 100%; min-width: 0; }
      /* Colour sheet */
      .colourbtn { display: flex; align-items: center; gap: 10px; min-height: 48px; border-radius: 24px; padding: 0 12px 0 8px; background: var(--a-offBg); width: 100%; text-align: left; }
      .colourbtn > i { width: 32px; height: 32px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
      .colourbtn ha-icon { --mdc-icon-size: 18px; color: var(--a-sub); }
      .pdots { display: flex; gap: 4px; }
      .pdots i { width: 26px; height: 26px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
      .cshead { display: flex; align-items: center; gap: 10px; margin-top: -10px; }
      .segc .dotc { width: 16px; height: 16px; border-radius: 50%; display: inline-block; vertical-align: -3px; margin-right: 6px; }
      .dotc.hue { background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red); }
      .dotc.wht { background: linear-gradient(90deg, #ffb469, #cfe0ff); }
      .wheel { position: relative; align-self: center; width: 280px; max-width: 100%; aspect-ratio: 1; border-radius: 50%; touch-action: none; cursor: crosshair; flex-shrink: 0;
        background: radial-gradient(circle closest-side, #fff, rgba(255,255,255,0)), conic-gradient(from 0deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
        box-shadow: 0 0 0 1px rgba(0,0,0,.06); }
      .whandle { position: absolute; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,.35); pointer-events: none; transition: transform .12s; }
      .whandle.active { transform: scale(1.25); z-index: 1; }
      .whandle .n { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; color: rgba(0,0,0,.55); }
      .wpane { display: flex; flex-direction: column; gap: 6px; padding: 24px 0; }
      .whitebar { height: 56px; border-radius: 28px; position: relative; touch-action: none; cursor: pointer; background: linear-gradient(90deg, #ff8a2a, #ffb469 20%, #ffd6a0 40%, #fff1e0 60%, #e8efff 80%, #cfe0ff); }
      .whitebar .knob { position: absolute; top: 6px; bottom: 6px; width: 8px; margin-left: -4px; border-radius: 4px; background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.2), 0 2px 6px rgba(0,0,0,.25); pointer-events: none; }
      .wlabels { display: flex; justify-content: space-between; font-size: 11px; color: var(--a-sub); padding: 0 10px; }
      .wlabels b { color: var(--a-text); font-size: 13px; }
      .cbri { position: relative; height: 48px; border-radius: 24px; background: var(--a-offBg); overflow: hidden; touch-action: none; cursor: pointer; flex-shrink: 0; }
      .cbri .lvl { position: absolute; left: 0; top: 0; bottom: 0; background: var(--cur); pointer-events: none; }
      .cbri b { position: absolute; left: 16px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 14px; color: #2a1a08; pointer-events: none; }
      .qsw { display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; padding: 4px 2px; }
      .qsw::-webkit-scrollbar { display: none; }
      .qsw button { flex: none; width: 40px; height: 40px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); }
      .qsw button.sel, .pdot.sel { outline: 3px solid var(--a-selBg); outline-offset: 2px; }
      .palrow { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
      .pdot { width: 44px; height: 44px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.1); -webkit-touch-callout: none; user-select: none; }
      .addc { width: 44px; height: 44px; border-radius: 50%; border: 2px dashed var(--a-sub); color: var(--a-sub); font-size: 20px; font-weight: 700; }
      .cprev { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--a-sub); }
      .cprev i { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.15); }
      @media (prefers-reduced-motion: reduce) { .whandle { transition: none; } }
      /* Plan editor page and period sheet */
      .sectval { text-transform: none; letter-spacing: 0; font-weight: 500; }
      .period { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 8px 12px 8px 10px; border-top: 1px solid var(--a-divider); text-align: left; }
      .glist > .period:first-child { border-top: none; }
      .period .chev { --mdc-icon-size: 20px; color: var(--a-sub); flex: none; }
      .orb.big { width: 40px; height: 40px; box-shadow: 0 0 0 1px rgba(0,0,0,.06) inset; }
      .period .txt { display: flex; flex-direction: column; gap: 2px; }
      .when { font-size: 16px; font-weight: 700; display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
      .when small { font-size: 13px; font-weight: 400; color: var(--a-sub); }
      .nowtag { font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: 2px 6px; border-radius: 6px; background: var(--a-selBg); color: var(--a-selText); align-self: center; }
      .scn { font-size: 13px; color: var(--a-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .scn b { color: var(--a-text); font-weight: 500; }
      .dupwarn { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--a-danger); white-space: normal; }
      .dupwarn ha-icon { --mdc-icon-size: 14px; flex: none; }
      .dupbox { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 12px; border-radius: 18px; background: color-mix(in srgb, var(--a-danger) 12%, var(--a-offBg)); font-size: 13px; }
      .dupbox ha-icon { --mdc-icon-size: 18px; color: var(--a-danger); flex: none; }
      .period.addrow { justify-content: center; gap: 6px; font-weight: 600; min-height: 56px; }
      .segc { display: flex; gap: 4px; padding: 4px; border-radius: 24px; background: var(--a-offBg); }
      .segc button { flex: 1; min-width: 0; height: 38px; border-radius: 19px; font-size: 14px; font-weight: 500; }
      .segc button.sel { background: var(--a-selBg); color: var(--a-selText); font-weight: 700; }
      .timebox { display: flex; align-items: center; justify-content: center; gap: 6px; height: 64px; border-radius: 24px; background: var(--a-offBg); }
      .timebox button { color: var(--a-sub); font-size: 22px; font-weight: 700; width: 48px; height: 48px; border-radius: 50%; flex: none; }
      .timebox input[type="time"] { width: auto; min-width: 0; flex: 0 1 auto; background: none; border: none; font-size: 28px; font-weight: 700; text-align: center; padding: 0 4px; min-height: 48px; }
      .stepper { display: flex; align-items: center; gap: 8px; }
      .stepper button { width: 44px; height: 44px; border-radius: 50%; background: var(--a-offBg); font-size: 20px; font-weight: 700; flex: none; }
      .stepper .v { flex: 1; text-align: center; font-size: 22px; font-weight: 700; }
      .slist { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .sopt { display: flex; align-items: center; gap: 8px; height: 52px; border-radius: 26px; border: 2px solid transparent; padding: 0 10px 0 6px; min-width: 0;
        background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-text); font-size: 14px; font-weight: 500; text-align: left; }
      .sopt .orb { width: 36px; height: 36px; }
      .sopt.sel { border-color: var(--a-selBg); }
      .sopt .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      /* Card type picker (thumbnails, sheet with previews) */
      :host { --stage: #ebebe8; --offIcon: #a9aaa6; }
      :host(.dark) { --stage: #0e0f11; --offIcon: #5b5d63; }
      .thumb { border-radius: 8px; background: var(--stage); display: flex; align-items: center; padding: 3px; gap: 2px; overflow: hidden; width: 58px; height: 38px; flex: none; }
      .thumb i { display: block; border-radius: 6px; height: 100%; }
      .thumb.none { justify-content: center; font-size: 9px; color: var(--a-sub); }
      .setall { display: inline-flex; align-items: center; gap: 8px; height: 48px; border-radius: 24px; padding: 0 14px 0 5px; background: var(--a-offBg); font-size: 13px; font-weight: 500; flex: none; white-space: nowrap; }
      .setall .thumb { width: 44px; height: 30px; }
      .typebtn { display: flex; align-items: center; gap: 8px; height: 52px; border-radius: 26px; padding: 0 10px 0 6px; background: var(--a-offBadge); color: var(--a-text); font-size: 13px; font-weight: 500; max-width: 58%; min-width: 0; text-align: left; flex: none; margin-left: auto; }
      .typebtn span:not(.thumb) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .typebtn ha-icon { --mdc-icon-size: 16px; flex: none; }
      .opt { display: flex; flex-direction: column; gap: 8px; width: 100%; border: 2px solid transparent; border-radius: 24px; padding: 10px; background: var(--a-group); color: var(--a-text); text-align: left; }
      .opt.sel { border-color: var(--a-selBg); }
      .opt .top { display: flex; align-items: center; gap: 8px; }
      .opt .top b { flex: 1; font-size: 15px; }
      .opt .top small { font-size: 13px; color: var(--a-sub); }
      .radio { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--a-sub); position: relative; flex: none; }
      .opt.sel .radio { border-color: var(--a-selBg); }
      .opt.sel .radio::after { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: var(--a-selBg); }
      .stage { border-radius: 16px; background: var(--stage); padding: 10px; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 6px; }
      .opt .why { font-size: 13px; color: var(--a-sub); }
      .ghost { border-radius: 16px; border: 2px dashed rgba(127,127,127,.35); min-height: 48px; }
      .pc { border-radius: 24px; display: flex; align-items: center; gap: 8px; padding: 5px; min-height: 48px; position: relative; overflow: hidden; background: var(--a-offBg); color: var(--a-text); font-size: 13px; min-width: 0; }
      .pc.on { background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .pc .b { width: 36px; height: 36px; border-radius: 50%; flex: none; background: var(--sc); display: flex; align-items: center; justify-content: center; color: #2a1a08; position: relative; }
      .pc .b ha-icon { --mdc-icon-size: 18px; }
      .pc .n { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
      .pc .sub { font-size: 11px; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .pc .tx { flex: 1; min-width: 0; position: relative; }
      /* design D (c3): the + that opens the pop-up, after a thin divider */
      .pc .pl, .mc .pl { margin-left: auto; width: 34px; align-self: stretch; flex: none; display: flex; align-items: center; justify-content: center; position: relative; }
      .pc .pl::before, .mc .pl::before { content: ""; position: absolute; left: 0; top: 30%; bottom: 30%; width: 1px; background: color-mix(in srgb, var(--a-sub) 35%, transparent); }
      .pc .pl svg { width: 18px; height: 18px; }
      .mc .pl { width: 22px; } .mc .pl svg { width: 13px; height: 13px; }
      .pc.tog .ri { --mdc-icon-size: 36px; color: color-mix(in srgb, var(--sc) 55%, #4a2a10); }
      .mc.tog .ri { --mdc-icon-size: 22px; color: color-mix(in srgb, var(--sc) 55%, #4a2a10); }
      :host(.dark) .pc.tog .ri, :host(.dark) .mc.tog .ri { color: var(--sc); filter: drop-shadow(0 0 4px color-mix(in srgb, var(--sc) 70%, transparent)); }
      .pc .fill { position: absolute; inset: 0 auto 0 0; width: 60%; background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); }
      .pc.bri { color: var(--a-onText); }
      .pc.hue { flex-direction: column; align-items: stretch; padding: 10px; gap: 8px; }
      .pc .r { display: flex; align-items: center; gap: 8px; }
      .pc .cs { display: flex; gap: 5px; overflow: hidden; }
      .pc .cs i { flex: none; height: 24px; padding: 0 9px 0 3px; border-radius: 12px; background: var(--a-chipBg); display: flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 500; font-style: normal; }
      .pc .cs i::before { content: ""; width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, var(--o, #ffb469)); }
      .pc .cs i.sel { background: var(--a-selBg); color: var(--a-selText); padding-left: 9px; }
      .pc .cs i.sel::before { display: none; }
      .pc .bar2 { height: 30px; border-radius: 15px; background: var(--a-chipBg); position: relative; overflow: hidden; font-weight: 600; font-size: 11px; display: flex; align-items: center; padding-left: 10px; }
      .pc .bar2::before { content: ""; position: absolute; inset: 0 40% 0 0; background: rgba(255,255,255,.9); }
      :host(.dark) .pc .bar2::before { background: color-mix(in srgb, var(--sc) 45%, transparent); }
      .pc .bar2 span { position: relative; color: var(--a-onText); }
      .pc.tog, .mc.tog { flex-direction: column; align-items: center; justify-content: center; gap: 3px; aspect-ratio: 1 / 1.05; padding: 6px 4px; border-radius: 20px; }
      .pc.tog .st { font-size: 10px; opacity: .75; }
      .bulbmini { width: 30%; min-width: 18px; aspect-ratio: 1; display: block; position: relative; }
      .bulbmini svg { width: 100%; height: 100%; display: block; }
      .bulbmini .glass { fill: var(--sc); stroke: rgba(0,0,0,.15); stroke-width: .6; }
      .bulbmini .base { fill: color-mix(in srgb, var(--sc) 55%, #6b5a48); }
      .bulbmini .rays { stroke: var(--sc); }
      .pc.scenes { flex-direction: column; align-items: stretch; padding: 6px; gap: 6px; }
      .pc.scenes .inner { background: var(--a-offBadge); }
      .pc .sbg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
      .pc .sbg i { font-style: normal; font-size: 10px; font-weight: 500; height: 28px; border-radius: 14px; display: flex; align-items: center; gap: 4px; padding: 0 6px 0 3px; white-space: nowrap; overflow: hidden; }
      .pc .sbg i::before { content: ""; width: 20px; height: 20px; border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #fff, var(--o, #ffb469)); }
      .pc .sbg i.sel { background: color-mix(in srgb, var(--sc) 48%, var(--a-offBg)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sc) 55%, #3a3330); font-weight: 600; }
      .pc .sbg i.sel::before { background: var(--a-offBadge); }
      .pc .sbg b.cal { display: none; }
      .pdots { display: flex; justify-content: center; gap: 4px; }
      .pdots i { width: 5px; height: 5px; border-radius: 3px; background: var(--a-sub); opacity: .4; }
      .pdots i.on { width: 12px; opacity: .8; }
      .leave { display: flex; align-items: center; justify-content: center; height: 60px; border-radius: 16px; border: 2px dashed var(--a-sub); color: var(--a-sub); font-size: 13px; grid-column: span 12; }
      /* Dashboard generator */
      .gsteps { display: flex; gap: 6px; padding: 0 4px 6px; }
      .gsteps span { flex: 1; height: 4px; border-radius: 2px; background: var(--a-offBg); }
      .gsteps span.on { background: var(--a-selBg); }
      .genlist { display: flex; flex-direction: column; gap: 8px; }
      .roomrow { display: flex; align-items: center; gap: 8px; min-height: 60px; border-radius: 30px; padding: 6px 8px 6px 4px;
        background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .roomrow.out { background: var(--a-offBg); color: var(--a-sub); }
      .lifting { box-shadow: 0 12px 28px rgba(0,0,0,.25); position: relative; cursor: grabbing; }
      .handle { width: 36px; height: 44px; display: flex; align-items: center; justify-content: center; cursor: grab; touch-action: none; flex: none; opacity: .7; }
      .choice { display: flex; gap: 12px; align-items: flex-start; border-radius: 24px; padding: 14px; background: var(--a-group); border: 2px solid transparent; text-align: left; width: 100%; }
      .choice.on { border-color: var(--a-selBg); background: var(--a-group); }
      .choice b { display: block; font-size: 15px; }
      .rdot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--a-sub); flex: none; margin-top: 2px; position: relative; }
      .choice.on .rdot { border-color: var(--a-selBg); }
      .choice.on .rdot::after { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: var(--a-selBg); }
      .rowi.selrow { background: var(--a-offBg); }
      .rowi[disabled] { opacity: .45; cursor: not-allowed; }
      .dgrid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 6px; padding: 12px; border-radius: 24px; background: var(--a-group); }
      .mc { border-radius: 20px; display: flex; align-items: center; gap: 6px; padding: 4px 6px; min-height: 40px; position: relative; overflow: hidden; background: var(--a-offBg); font-size: 11px; min-width: 0; }
      .mc.on { background: color-mix(in srgb, var(--sc) var(--mix), var(--a-offBg)); color: var(--a-onText); }
      .mc .b { width: 26px; height: 26px; border-radius: 50%; background: var(--sc); flex: none; position: relative; }
      .mc .n { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1; position: relative; }
      .mc .fill { width: 60%; }
      .mc.bri { color: var(--a-onText); }
      .mc.hue { flex-direction: column; align-items: stretch; padding: 8px; gap: 6px; }
      .mc.hue .r { display: flex; align-items: center; gap: 6px; }
      .mc .cs { display: flex; gap: 4px; overflow: hidden; }
      .mc .cs i { height: 16px; width: 34px; border-radius: 8px; background: var(--a-chipBg); flex: none; }
      .mc .cs i:first-child { background: var(--a-selBg); }
      .mc .bar { height: 18px; border-radius: 9px; background: var(--a-chipBg); position: relative; overflow: hidden; }
      .mc .bar::after { content: ""; position: absolute; inset: 0 40% 0 0; background: rgba(255,255,255,.9); }
      .gdone { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding: 40px 10px; }
      .okbadge { width: 72px; height: 72px; border-radius: 50%; background: color-mix(in srgb, #2e9d4f 20%, var(--a-offBg)); color: #2e9d4f; display: flex; align-items: center; justify-content: center; }
      .okbadge ha-icon { --mdc-icon-size: 36px; }
      .hint { gap: 10px; padding: 8px 8px 8px 14px; border-radius: 24px; background: var(--a-group); }
      .hint > ha-icon { color: var(--a-sub); --mdc-icon-size: 20px; }
      .extbar { gap: 8px; padding: 8px 8px 8px 14px; border-radius: 24px; background: color-mix(in srgb, #ffb469 var(--mix), var(--a-offBg)); color: var(--a-onText); }
      main { padding: 12px 16px 48px; max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
      .sub, .small { font-size: 13px; }
      .i16 { --mdc-icon-size: 16px; vertical-align: -3px; }
      .error { color: var(--error-color); }
      .err { color: var(--error-color); text-align: right; }
      .btn[disabled] { opacity: 0.4; pointer-events: none; }
      .disabled { opacity: 0.55; }

      /* rooms */
      .room { display: flex; flex-direction: column; gap: 14px; background: linear-gradient(160deg, var(--glow), transparent 70%), var(--lm-card); transition: background 0.4s; }
      .roomicon { width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: var(--lm-chip); flex: none; }
      .roomicon.on { background: var(--c); color: #222; box-shadow: 0 0 18px var(--c); }
      .power { width: 44px; height: 44px; border-radius: 50%; background: var(--lm-chip); display: flex; align-items: center; justify-content: center; }
      .power.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .scenes { gap: 6px; }
      .room .foot { border-top: 1px solid var(--lm-divider); padding-top: 10px; }
      .modrow { gap: 10px; }
      .modname { width: 90px; font-size: 14px; }
      .val { font-variant-numeric: tabular-nums; font-size: 13px; color: var(--lm-muted); min-width: 64px; text-align: right; }

      .list { padding: 4px 0; }
      .hints { display: flex; flex-direction: column; gap: 8px; }
      .welcome h2 { color: var(--lm-text); margin: 8px 0 4px; }
      .welcome p { margin: 0; }
      .welcome .btn ha-icon { --mdc-icon-size: 18px; opacity: 1; }
      /* "Which press?" sub-step: outlined until a press is chosen */
      .presspick { display: flex; flex-direction: column; gap: 6px; border-radius: 18px; padding: 10px 12px; margin: 0 -4px; }
      .presspick.pending { outline: 2px solid var(--lm-accent); outline-offset: -2px; }
      .presshead { font-size: 15px; font-weight: 700; color: var(--a-text); }
      .presshead .found { color: var(--lm-accent); }
      .presschips { gap: 8px; }
      .presschips .chip { min-height: 36px; }
      .err.link { cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
      /* Getting started guide: one phone screen */
      .guide { display: flex; flex-direction: column; gap: 8px; color: var(--a-text); }
      .glede { margin: 0; font-size: 14px; color: var(--a-sub); }
      .hsteps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
      .hsteps li { display: flex; align-items: center; gap: 10px; padding: 4px 4px 4px 8px; border-radius: 24px; background: var(--a-offBg); }
      .gic { width: 32px; height: 32px; border-radius: 50%; background: var(--a-offBadge); color: var(--a-sub); display: flex; align-items: center; justify-content: center; flex: none; align-self: flex-start; margin-top: 2px; }
      .gic ha-icon { --mdc-icon-size: 18px; }
      .gname { font-size: 14px; font-weight: 700; line-height: 1.3; }
      .gtext { font-size: 13px; line-height: 1.3; color: var(--a-sub); }
      .gtips { display: flex; flex-direction: column; gap: 4px; padding: 2px 4px 0; }
      .gtip { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--a-sub); }
      .gtip ha-icon { --mdc-icon-size: 18px; flex: none; }
      .btn.more { align-self: flex-start; }
      .roomhead { text-align: left; gap: 12px; padding: 0; min-width: 0; }
      .roomhead .left { min-width: 0; }
      .roomhead h3 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 2px; }
      .roomhead .chev { --mdc-icon-size: 20px; color: var(--lm-muted); flex: none; transition: transform 0.15s; }
      .roomhead:hover .chev { transform: translateX(3px); color: var(--lm-accent); }
      .room { cursor: default; }
      .roomhead { cursor: pointer; border-radius: 12px; }
      .roomhead:hover h3 { color: var(--lm-accent); }
      .dots { display: flex; gap: 5px; align-items: center; }
      .ldot { width: 12px; height: 12px; border-radius: 50%; border: 1px solid rgba(127,127,127,0.35); }
      .ldot.offline { border-style: dashed; }
      .roomicon.big { width: 56px; height: 56px; border-radius: 18px; --mdc-icon-size: 30px; }
      .power.big { width: 56px; height: 56px; }
      .roompage-head h2 { font-size: 22px; }
      section.section > .row h3 { font-size: 16px; }
      .chip.scenechip { padding: 0; gap: 0; overflow: visible; }
      .chip.scenechip > button.click { padding: 4px 4px 4px 10px; gap: 6px; }
      .star { padding: 4px 10px 4px 4px; opacity: 0.6; }
      .star.on { opacity: 1; color: var(--warning-color, #ffb300); }
      .chip.sel .star.on { color: inherit; }
      .chip.tiny { font-size: 10px; padding: 1px 6px; }
      .stepper { display: flex; gap: 6px; flex-wrap: wrap; }
      .step { padding: 4px 10px; border-radius: 999px; font-size: 13px; background: var(--lm-chip); color: var(--lm-muted); }
      .step.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .step.done { color: var(--lm-text); }
      .choices { display: flex; flex-direction: column; gap: 8px; }
      .choice { display: flex; gap: 12px; align-items: flex-start; padding: 12px; border-radius: 14px; border: 2px solid var(--lm-divider); cursor: pointer; }
      .choice.on { border-color: var(--lm-accent); background: color-mix(in srgb, var(--lm-accent) 8%, transparent); }
      .warntext { color: var(--warning-color, #ffa600); }
      details.advanced { border-top: 1px solid var(--lm-divider); padding-top: 12px; }
      details.advanced[open] > summary { margin-bottom: 8px; }
      .linkbtn { color: var(--lm-accent); padding: 0; align-self: flex-start; }
      .linkbtn:hover { text-decoration: underline; }
      .btn.detect { justify-content: center; padding: 14px; border-radius: 14px; }
      .btn.detect.pulse { animation: pulse 1.2s ease-in-out infinite; }
      @keyframes pulse { 50% { box-shadow: 0 0 0 8px color-mix(in srgb, var(--lm-accent) 25%, transparent); } }
      .libtabs { display: flex; gap: 6px; flex-wrap: wrap; }
      .libtabs button { display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 999px; background: var(--lm-chip); font-size: 14px; }
      .libtabs button.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .libtabs ha-icon { --mdc-icon-size: 18px; }
      .pad { padding: 12px; }
      h3.group { margin: 6px 0 -6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--lm-muted); }
      details.roomsettings { border-top: 1px solid var(--lm-divider); padding-top: 12px; }
      details.roomsettings > summary { cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
      details.roomsettings > summary h3 { display: inline; }
      details.roomsettings > summary h3::before { content: "▸ "; }
      details.roomsettings[open] > summary h3::before { content: "▾ "; }
      details.roomsettings[open] > summary { margin-bottom: 8px; }
      select.planpick { width: auto; padding: 5px 10px; font-size: 13px; }
      details.conflicts > summary { cursor: pointer; padding: 4px 0; }
      details.huegroup > summary { cursor: pointer; list-style: none; }
      .listrow.sub { padding-left: 48px; font-size: 13px; }
      details.conflicts .listrow a.btn { text-decoration: none; }
      .tip code { font-family: var(--code-font-family, monospace); font-size: 13px; padding: 2px 6px; border-radius: 6px; background: var(--lm-chip); }
      .tip pre { margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--lm-bg); border: 1px solid var(--lm-divider); font-size: 13px; overflow-x: auto; }
      .picture img { width: 56px; height: 56px; border-radius: 12px; object-fit: cover; flex: none; }
      h2.editable { cursor: text; display: inline-flex; align-items: center; gap: 6px; }
      h2.editable ha-icon { opacity: 0; transition: opacity 0.15s; }
      h2.editable:hover ha-icon { opacity: 1; }
      input.rename { font-size: 20px; padding: 4px 8px; max-width: 320px; }
      .listrow.off { opacity: 0.5; }
      .previewbar { gap: 10px; padding: 8px 12px; border-radius: 12px; background: var(--lm-chip); }
      .previewbar select { padding: 6px 10px; }
      .importbox { display: flex; flex-direction: column; gap: 10px; }
      .importbox td { padding: 2px 12px 2px 0; }
      label.btn { cursor: pointer; }
      .listrow { padding: 10px 16px; border-bottom: 1px solid var(--lm-divider); gap: 12px; }
      .listrow:last-child { border-bottom: none; }
      /* light rows: the name on one line (ellipsis) with its state under it, so nothing overlaps at phone width */
      .listrow:has(.lname) { flex-wrap: wrap; row-gap: 6px; }
      .listrow .lname { flex: 1 1 130px; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
      .listrow .lname .n { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .chip.warn { background: color-mix(in srgb, var(--warning-color, #ffa600) 25%, transparent); font-size: 11px; padding: 2px 8px; }
      .suggest { gap: 10px; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--lm-accent) 12%, transparent); }
      .relay { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--lm-divider); border-radius: 12px; }
      .lightlist { display: flex; flex-direction: column; border: 1px solid var(--lm-divider); border-radius: 12px; overflow: hidden; }
      .lightrow { gap: 10px; padding: 9px 12px; border-bottom: 1px solid var(--lm-divider); cursor: pointer; }
      .lightrow:last-child { border-bottom: none; }
      .lightrow.off { opacity: 0.5; }
      .lightrow ha-state-icon { --mdc-icon-size: 18px; }
      .trimchip { flex-shrink: 0; min-height: 32px; font-size: 13px; cursor: pointer; border: 1px solid var(--lm-divider); background: none; color: inherit; font: inherit; font-size: 13px; }
      .trimchip.on { border-color: var(--lm-accent); }
      .trimrow { display: flex; flex-direction: column; gap: 6px; padding: 6px 16px 12px; border-bottom: 1px solid var(--lm-divider); }
      .rowi .defdot { width: 16px; height: 16px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.12); }
      .adjbars { display: flex; flex-direction: column; gap: 8px; }
      /* an adjustment bar fills from the middle (0) towards its value, with a tick at 0 */
      /* 0 sits at bar position 50.5%, so a 0 adjustment draws no fill line through the label */
      .slider.lightbar.centred .lvl { left: min(50.5%, var(--lvl, 50.5%)); right: calc(100% - max(50.5%, var(--lvl, 50.5%))); width: auto; }
      /* the 0 mark: a small notch on the bottom edge, clear of the label (which sits above it) */
      .slider.centred::after { content: ""; position: absolute; left: calc(50.5% - 4px); bottom: 0; z-index: 0; border: 4px solid transparent;
        border-bottom: 5px solid var(--a-text); opacity: .4; pointer-events: none; }
      .slider.centred b { z-index: 1; }
      details summary { cursor: pointer; padding: 4px 0; }
      .palcol { position: relative; }
      .tabs2 { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: var(--lm-chip); }
      .tabs2 button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 9px; border-radius: 10px; font-size: 14px; }
      .tabs2 button.on { background: var(--lm-card); box-shadow: 0 1px 4px rgba(0,0,0,0.25); }
      .seg.mini { flex-wrap: nowrap; gap: 4px; }
      .rowi.wrapi { flex-wrap: wrap; }
      .rowi.wrapi .txt { flex: 1 1 0; min-width: 0; }
      .rowi.wrapi .name, .rowi.wrapi .sub { white-space: normal; overflow: visible; text-overflow: clip; }
      .rowi.wrapi .seg { flex-basis: 100%; padding-left: 44px; }
      .rowi.wrapi .seg button { flex: 1 1 0; white-space: normal; }
      .seg.mini button { min-width: 0; padding: 5px 10px; font-size: 13px; border-radius: 8px; flex: none; }
      .scene > .accentbar, .preview > .accentbar { position: absolute; z-index: 0; }
      .accentbar { position: absolute; right: 0; top: 0; bottom: 0; width: 28%; border-left: 2px solid rgba(255,255,255,0.35); }
      .preview { position: relative; overflow: hidden; flex: none; }
      .preview.pale { color: #1d1d1f; text-shadow: none; }
      .preview > :not(.accentbar) { position: relative; z-index: 1; }
      details.section > summary { cursor: pointer; }
      .palcol input[type="color"] { width: 44px; height: 44px; border-radius: 12px; }
      .palcol .x { position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; border-radius: 50%; background: var(--lm-card); font-size: 10px; border: 1px solid var(--lm-divider); }
      .chip.pal { gap: 8px; }
      .palbar { width: 36px; height: 10px; border-radius: 6px; }
      .mediarow { gap: 10px; }
      .medialabel { width: 120px; font-size: 14px; }

      /* scenes */
      .scenes-grid { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
      .scene.pale { color: #1d1d1f; text-shadow: none; }
      .scene.pale::after { background: linear-gradient(to top, rgba(255,255,255,0.35), rgba(255,255,255,0) 60%); }
      .scene.pale .icon-btn.light { color: #1d1d1f; }
      /* brightness level bar (right edge); the colour itself never changes with brightness */
      .scene > .level { position: absolute; right: 12px; top: 54px; bottom: 16px; width: 8px; border-radius: 4px; background: rgba(255,255,255,0.45); }
      .scene > .level.beside-accent { right: calc(28% + 10px); }
      .scene > .level i { position: absolute; left: 0; right: 0; bottom: 0; border-radius: 4px; background: #fff; box-shadow: 0 0 6px rgba(255,255,255,0.8); }
      .scene.pale > .level { background: rgba(0,0,0,0.12); }
      .scene.pale > .level i { background: rgba(0,0,0,0.55); box-shadow: none; }
      .scene .btn.apply { margin-top: 6px; align-self: flex-start; background: rgba(0,0,0,0.35); color: #fff; }
      .scene.pale .btn.apply { background: rgba(0,0,0,0.12); color: #1d1d1f; }
      .warnbox { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent); }
      .toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 120; display: flex; align-items: center; gap: 10px;
        min-width: min(420px, calc(100vw - 32px)); padding: 10px 10px 10px 18px; border-radius: 14px; background: var(--lm-text); color: var(--lm-bg); box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
      .toast .btn { background: color-mix(in srgb, var(--lm-bg) 20%, transparent); color: var(--lm-bg); }
      .toast .icon-btn { color: var(--lm-bg); }
      .scene { min-height: 170px; display: flex; flex-direction: column; gap: 6px; color: #fff; border: none; text-shadow: 0 1px 3px rgba(0,0,0,0.7); position: relative; overflow: hidden; }
      .scene::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,0.28), rgba(0,0,0,0) 60%); pointer-events: none; }
      .scene > * { position: relative; z-index: 1; }
      .dot.inline { display: inline-block; width: 8px; height: 8px; vertical-align: 0; }
      .scene .icon-btn.light { color: #fff; }
      .scene .icon-btn.light:hover { background: rgba(255,255,255,0.18); }
      .scenename { font-size: 20px; font-weight: 600; margin-top: auto; }
      .scenemeta { font-size: 13px; font-weight: 500; }
      .scene select.apply { background: rgba(0,0,0,0.35); color: #fff; border-color: rgba(255,255,255,0.25); padding: 6px 10px; margin-top: 6px; }
      .preview { height: 110px; border-radius: 16px; display: flex; align-items: flex-end; gap: 10px; padding: 16px; color: #fff; font-size: 20px; font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
      .seg { display: flex; gap: 6px; flex-wrap: wrap; }
      .seg button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 10px; border-radius: 12px; background: var(--lm-chip); font-size: 13px; min-width: 120px; }
      .seg button.on { background: var(--lm-accent); color: var(--lm-onaccent); }
      .seg.three { flex-wrap: nowrap; }
      .seg.three button { min-width: 0; }
      /* Colour-temperature sliders: warm-to-cool gradient track (--track set inline), neutral thumb. */
      .kelvin input[type="range"]::-webkit-slider-runnable-track { height: 10px; background: var(--track); }
      .kelvin input[type="range"]::-moz-range-track { height: 10px; background: var(--track); }
      .kelvin input[type="range"]::-moz-range-progress { background: transparent; }
      .kelvin input[type="range"]::-webkit-slider-thumb { margin-top: -8px; border-color: rgba(0, 0, 0, 0.3); }
      .kelvin input[type="range"]::-moz-range-thumb { border-color: rgba(0, 0, 0, 0.3); }
      .swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.4); }

      /* schedules */
      .sched { display: flex; flex-direction: column; gap: 12px; }
      .timeline { position: relative; height: 40px; border-radius: 12px; overflow: hidden; background: var(--lm-chip); }
      .empty-tl { display: flex; align-items: center; justify-content: center; }
      .seg-tl { min-width: 4px; position: absolute; top: 0; bottom: 0; border-right: 2px solid var(--lm-card); display: flex; align-items: center; padding-left: 8px; }
      .seg-tl span { color: #fff; font-size: 13px; font-weight: 600; text-shadow: 0 1px 2px rgba(0,0,0,0.6); white-space: nowrap; overflow: hidden; }
      .now { position: absolute; top: -2px; bottom: -2px; width: 2px; background: var(--lm-text); box-shadow: 0 0 6px var(--lm-text); }
      .ticks { position: relative; height: 14px; font-size: 11px; color: var(--lm-muted); margin-top: -6px; }
      .ticks span { position: absolute; transform: translateX(-50%); }
      .ticks span:first-child { transform: none; }
      .ticks span:last-child { transform: translateX(-100%); }
      .period { gap: 8px; }

      /* controls */
      .flow { display: flex; flex-direction: column; gap: 12px; }
      .flowline { display: flex; align-items: stretch; gap: 8px; flex-wrap: wrap; }
      .node { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 12px; background: var(--lm-chip); font-size: 14px; flex: 1 1 180px; min-width: 0; }
      .node span { overflow: hidden; text-overflow: ellipsis; }
      .node.act { flex: 0 1 auto; background: color-mix(in srgb, var(--lm-accent) 16%, transparent); color: var(--lm-accent); }
      .node.rooms { flex-wrap: wrap; gap: 6px; background: transparent; border: 1px dashed var(--lm-divider); }
      .arrow { align-self: center; color: var(--lm-muted); }
      .kinds { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
      .actions { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 8px; }
      .kind { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px; border-radius: 14px; background: var(--lm-chip); text-align: left; border: 2px solid transparent; }
      .kind.small { flex-direction: row; align-items: center; gap: 8px; padding: 10px; font-size: 13px; }
      .kind small { color: var(--lm-muted); font-size: 13px; line-height: 1.3; }
      .kind.on { border-color: var(--lm-accent); background: color-mix(in srgb, var(--lm-accent) 12%, transparent); }
      .kind ha-icon { color: var(--lm-accent); }
      .devlist { max-height: 240px; overflow: auto; border: 1px solid var(--lm-divider); border-radius: 10px; }
      .devlist .item { display: flex; width: 100%; text-align: left; padding: 9px 12px; gap: 8px; }
      .devlist .item:hover { background: var(--lm-chip); }
      @media (max-width: 600px) {
        main { padding: 8px 12px 48px; }
        .appbar { padding: 12px 12px 6px; }
        .navtabs { margin: 4px 12px 0; }
        /* u7: 44px touch targets on phones */
        .navtabs button { height: 44px; border-radius: 22px; }
        .navtabs { border-radius: 26px; }
        .ib, .icon-btn { width: 44px; height: 44px; }
        .arrow { transform: rotate(90deg); }
        .flowline { flex-direction: column; }
        .flowline .node { flex: 0 0 auto; }
        .modname { width: 70px; }
      }
    `;
