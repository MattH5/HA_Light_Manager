/** Shared panel styles: the `--lm-*` variables mapped onto design A tokens, buttons, chips, grouped lists and form rows. */
import { css } from "lit";

export const shared = css`
  :host {
    /* design A tokens (--a-*) are set by the panel host and inherited; HA colours are the fallback */
    --lm-radius: 24px;
    --lm-card: var(--a-group, var(--card-background-color, #1c1c1e));
    --lm-text: var(--a-text, var(--primary-text-color, #e1e1e1));
    --lm-muted: var(--a-sub, var(--secondary-text-color, #9b9b9b));
    --lm-accent: var(--a-selBg, var(--primary-color, #03a9f4));
    --lm-divider: var(--a-divider, var(--divider-color, rgba(127, 127, 127, 0.2)));
    --lm-bg: var(--a-bg, var(--primary-background-color, #111));
    --lm-chip: var(--a-offBg, rgba(127, 127, 127, 0.14));
    --lm-onaccent: var(--a-selText, var(--text-primary-color, #fff));
    color: var(--lm-text);
    font-family: var(--paper-font-body1_-_font-family, inherit);
  }
  * { box-sizing: border-box; }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
    border: none;
    background: none;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px; padding: 0 16px;
    border-radius: 20px;
    background: var(--lm-chip);
    font-size: 14px;
    font-weight: 500;
    transition: background 0.15s, transform 0.1s;
  }
  .btn:hover { filter: brightness(0.96); }
  .btn:active { transform: scale(0.97); }
  .btn.primary { background: var(--lm-accent); color: var(--lm-onaccent); }
  .btn.danger { color: var(--error-color, #db4437); }
  .btn.small { min-height: 32px; padding: 0 12px; font-size: 13px; border-radius: 16px; }
  .btn ha-icon { --mdc-icon-size: 18px; }
  .icon-btn {
    width: 36px; height: 36px; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center;
  }
  .icon-btn:hover { background: var(--lm-chip); }
  .card {
    background: var(--lm-card);
    border-radius: var(--lm-radius);
    box-shadow: none;
    padding: 16px;
  }
  .chip {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 999px; background: var(--lm-chip);
    font-size: 13px; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis;
  }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip.sel { background: var(--lm-accent); color: var(--lm-onaccent); }
  .chip.click { cursor: pointer; }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
  .muted { color: var(--lm-muted); }
  .row { display: flex; align-items: center; gap: 8px; }
  .wrap { flex-wrap: wrap; }
  .grow { flex: 1; min-width: 0; }
  .between { justify-content: space-between; }
  .grid {
    display: grid; gap: 16px;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  }
  h2 { font-size: 18px; font-weight: 500; margin: 0; }
  h3 { font-size: 15px; font-weight: 500; margin: 0; }
  label.field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--lm-muted); }
  input[type="text"], input[type="number"], input[type="time"], select, textarea {
    font: inherit; color: var(--lm-text); background: var(--lm-chip);
    border: 1px solid var(--lm-divider); border-radius: 14px; padding: 10px 14px; width: 100%; min-height: 44px;
  }
  textarea { font-family: var(--code-font-family, monospace); min-height: 140px; }
  input:focus, select:focus, textarea:focus { outline: 2px solid var(--lm-accent); outline-offset: -1px; }
  /* pan-y: a vertical swipe starting on a slider scrolls the page (see the panel's firstUpdated) */
  /* Sliders: big thumb and tall hit area for fingers; the filled part shows the value.
     --p (0–100%) is kept up to date by the panel. Kelvin sliders set their own gradient track. */
  input[type="range"] {
    -webkit-appearance: none; appearance: none; width: 100%; height: 36px; margin: 0;
    background: transparent; cursor: pointer; touch-action: pan-y; --p: 50%;
  }
  input[type="range"]::-webkit-slider-runnable-track {
    height: 8px; border-radius: 8px;
    background: linear-gradient(to right, var(--lm-accent) var(--p), var(--lm-chip) var(--p));
  }
  input[type="range"]::-moz-range-track { height: 8px; border-radius: 8px; background: var(--lm-chip); }
  input[type="range"]::-moz-range-progress { height: 8px; border-radius: 8px; background: var(--lm-accent); }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none; width: 26px; height: 26px; margin-top: -9px; border-radius: 50%;
    background: #fff; border: 2px solid var(--lm-accent); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
    transition: transform 0.12s;
  }
  input[type="range"]::-moz-range-thumb {
    width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 2px solid var(--lm-accent);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }
  input[type="range"]:active::-webkit-slider-thumb { transform: scale(1.15); }
  input[type="range"]:disabled { opacity: 0.4; cursor: default; }
  input[type="range"]:focus-visible { outline: none; }
  input[type="range"]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px color-mix(in srgb, var(--lm-accent) 35%, transparent); }
  input[type="color"] { width: 48px; height: 36px; border: none; background: none; padding: 0; }
  .switch { position: relative; width: 46px; height: 28px; flex: none; }
  .switch input { opacity: 0; width: 0; height: 0; }
  .switch span {
    position: absolute; inset: 0; border-radius: 14px; background: var(--a-swOff, var(--lm-chip)); transition: 0.2s; cursor: pointer;
  }
  .switch span::before {
    content: ""; position: absolute; width: 22px; height: 22px; left: 3px; top: 3px;
    border-radius: 50%; background: #fff; transition: 0.15s; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  }
  .switch input:checked + span { background: var(--a-swOn, var(--lm-accent)); }
  .switch input:checked + span::before { transform: translateX(18px); }
  .empty {
    text-align: center; padding: 48px 16px; color: var(--lm-muted);
    border: 2px dashed var(--lm-divider); border-radius: var(--lm-radius);
  }
  .empty ha-icon { --mdc-icon-size: 48px; opacity: 0.6; }
  .section { display: flex; flex-direction: column; gap: 14px; }
`;
