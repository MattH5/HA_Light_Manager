/** Sideways-only drag for pill sliders, shared by the dashboard cards and the panel. */
export interface DragOpts {
  value: () => number;                // current level 0–100
  commit: (level: number) => void;    // called once, on release
  preview?: (level: number) => void;  // called while dragging (live label)
  reset?: () => void;                 // a cancelled drag: put the label back (default: preview(value()))
  label?: string;                     // accessible name, e.g. "Study brightness"
  /** The real value a bar position stands for (e.g. -50..+50, or kelvin), for screen readers; default the level. */
  real?: (level: number) => number;
}

const clamp = (v: number) => Math.max(1, Math.min(100, Math.round(v)));
/** aria-valuenow/min/max in real units, and aria-valuetext from the bar's live label. */
function setAria(el: HTMLElement, opts: DragOpts, level: number) {
  const real = opts.real || ((l: number) => Math.round(l));
  el.setAttribute("aria-valuemin", String(real(1)));
  el.setAttribute("aria-valuemax", String(real(100)));
  el.setAttribute("aria-valuenow", String(real(Math.max(1, Math.min(100, level)))));
  const t = el.querySelector("[data-pct]")?.textContent;
  if (t) el.setAttribute("aria-valuetext", t); else el.removeAttribute("aria-valuetext");
}
/** Keyboard step per arrow press, and how long after the last press the level is committed. */
const KEY_STEP = 5;
const KEY_COMMIT_MS = 400;

/**
 * Sideways-drag slider behaviour. Only a horizontal drag changes the level; an up/down swipe is
 * left to the page so scrolling never dims a room; a tap never jumps the level. The element shows
 * the level through its `--lvl` CSS variable. Re-binding updates the callbacks.
 *
 * It is also a keyboard slider (role="slider"): Left/Down and Right/Up step 5%, Home/End go to 1/100%;
 * the level is committed 400 ms after the last key press, so a run of presses sends one change.
 */
export function bindDrag(el: HTMLElement & { __lmDrag?: DragOpts }, opts: DragOpts) {
  const first = !el.__lmDrag;
  el.__lmDrag = opts;
  if (!el.dataset.dragging) {
    el.style.setProperty("--lvl", `${opts.value()}%`);
    setAria(el, opts, opts.value());
  }
  if (opts.label) el.setAttribute("aria-label", opts.label);
  if (!first) return;
  el.setAttribute("role", "slider");
  if (!el.hasAttribute("tabindex")) el.tabIndex = 0;
  let keyLevel: number | undefined;
  let keyTimer: number | undefined;
  el.addEventListener("keydown", (e) => {
    if (e.target !== el) return; // keys on buttons inside the slider are theirs
    const cur = keyLevel ?? clamp(el.__lmDrag!.value());
    const next = { ArrowLeft: cur - KEY_STEP, ArrowDown: cur - KEY_STEP, ArrowRight: cur + KEY_STEP, ArrowUp: cur + KEY_STEP,
      Home: 1, End: 100 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    keyLevel = clamp(next);
    el.dataset.dragging = "1"; // re-renders leave the bar alone until the level is committed
    el.style.setProperty("--lvl", `${keyLevel}%`);
    el.__lmDrag!.preview?.(keyLevel);
    setAria(el, el.__lmDrag!, keyLevel);
    clearTimeout(keyTimer);
    keyTimer = window.setTimeout(() => {
      const l = keyLevel!;
      keyLevel = undefined;
      delete el.dataset.dragging;
      if (el.isConnected) el.__lmDrag!.commit(l);
    }, KEY_COMMIT_MS);
  });
  let start: { x: number; y: number; id: number } | null = null;
  let sliding = false;
  let level = 0;
  const at = (clientX: number) => {
    const r = el.getBoundingClientRect();
    return Math.max(1, Math.min(100, Math.round(((clientX - r.left) / r.width) * 100)));
  };
  el.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button:not([data-drag-ok])")) return; // buttons inside keep their own taps
    // a touch starting at the screen edge is the phone's back gesture, not a drag
    if (e.pointerType === "touch" && (e.clientX < 24 || e.clientX > window.innerWidth - 24)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    sliding = false;
  });
  el.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!sliding) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { start = null; return; } // vertical: a scroll
      if (Math.abs(dx) <= 8) return;
      sliding = true;
      clearTimeout(keyTimer);
      keyLevel = undefined;
      el.dataset.dragging = "1";
      try { el.setPointerCapture(start.id); } catch { /* ignore */ }
    }
    e.preventDefault();
    level = at(e.clientX);
    el.style.setProperty("--lvl", `${level}%`);
    el.__lmDrag!.preview?.(level);
    setAria(el, el.__lmDrag!, level);
  });
  const finish = () => { delete el.dataset.dragging; start = null; sliding = false; };
  // Release: commit the level, and swallow the click that follows a drag.
  el.addEventListener("pointerup", () => {
    if (sliding) {
      el.__lmDrag!.commit(level);
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      el.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => el.removeEventListener("click", stop, { capture: true }), 50);
    }
    finish();
  });
  // The browser took the gesture away (edge back swipe, scroll): never commit; put the bar and label back.
  el.addEventListener("pointercancel", () => {
    if (sliding) {
      const o = el.__lmDrag!;
      el.style.setProperty("--lvl", `${o.value()}%`);
      if (o.reset) o.reset(); else o.preview?.(o.value());
      setAria(el, o, o.value());
    }
    finish();
  });
}


export interface RangeOpts {
  lo: () => number;                          // current low end, 1–100
  hi: () => number;                          // current high end, 1–100
  min?: number;                              // lowest allowed (default 1)
  commit: (lo: number, hi: number) => void;  // once, on release (or 400 ms after the last key press)
  preview?: (lo: number, hi: number) => void;
  label?: string;
}

/**
 * Two-handle sideways-drag range: the drag moves whichever end is nearer where it started. Same gesture rules as
 * bindDrag (vertical swipes scroll, taps never change it, edge touches ignored, cancel puts it back). Shows the range
 * through `--lo` / `--hi`. Its two `[data-end="lo"|"hi"]` children are keyboard sliders (arrows step 5).
 */
export function bindRange(el: HTMLElement & { __lmRange?: RangeOpts }, opts: RangeOpts) {
  const first = !el.__lmRange;
  el.__lmRange = opts;
  const min = () => el.__lmRange!.min ?? 1;
  const show = (lo: number, hi: number) => {
    el.style.setProperty("--lo", `${lo}%`);
    el.style.setProperty("--hi", `${hi}%`);
    el.querySelectorAll<HTMLElement>("[data-end]").forEach((k) => k.setAttribute("aria-valuenow", String(k.dataset.end === "lo" ? lo : hi)));
  };
  if (!el.dataset.dragging) show(opts.lo(), opts.hi());
  if (!first) return;
  let start: { x: number; y: number; id: number } | null = null;
  let sliding = false;
  let end: "lo" | "hi" = "hi";
  let cur = { lo: 0, hi: 0 };
  const at = (clientX: number) => {
    const r = el.getBoundingClientRect();
    return Math.max(min(), Math.min(100, Math.round(((clientX - r.left) / r.width) * 100)));
  };
  const move = (v: number) => {
    cur = end === "lo" ? { lo: Math.min(v, cur.hi), hi: cur.hi } : { lo: cur.lo, hi: Math.max(v, cur.lo) };
    show(cur.lo, cur.hi);
    el.__lmRange!.preview?.(cur.lo, cur.hi);
  };
  let timer: number | undefined;
  el.querySelectorAll<HTMLElement>("[data-end]").forEach((k) => {
    k.setAttribute("role", "slider");
    k.setAttribute("aria-valuemin", String(min()));
    k.setAttribute("aria-valuemax", "100");
    k.tabIndex = 0;
    k.addEventListener("keydown", (e) => {
      const o = el.__lmRange!, which = k.dataset.end as "lo" | "hi";
      const base = timer === undefined ? { lo: o.lo(), hi: o.hi() } : cur;
      const v = base[which];
      const next = { ArrowLeft: v - 5, ArrowDown: v - 5, ArrowRight: v + 5, ArrowUp: v + 5 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      cur = base;
      end = which;
      el.dataset.dragging = "1";
      move(Math.max(min(), Math.min(100, next)));
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = undefined;
        delete el.dataset.dragging;
        if (el.isConnected) el.__lmRange!.commit(cur.lo, cur.hi);
      }, KEY_COMMIT_MS);
    });
  });
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && (e.clientX < 24 || e.clientX > window.innerWidth - 24)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    sliding = false;
  });
  el.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!sliding) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { start = null; return; }
      if (Math.abs(dx) <= 8) return;
      sliding = true;
      clearTimeout(timer);
      timer = undefined;
      el.dataset.dragging = "1";
      cur = { lo: el.__lmRange!.lo(), hi: el.__lmRange!.hi() };
      const v0 = at(start.x);
      end = Math.abs(v0 - cur.lo) < Math.abs(v0 - cur.hi) || (cur.lo === cur.hi && dx < 0) ? "lo" : "hi";
      try { el.setPointerCapture(start.id); } catch { /* ignore */ }
    }
    e.preventDefault();
    move(at(e.clientX));
  });
  const finish = () => { delete el.dataset.dragging; start = null; sliding = false; };
  el.addEventListener("pointerup", () => {
    if (sliding) el.__lmRange!.commit(cur.lo, cur.hi);
    finish();
  });
  el.addEventListener("pointercancel", () => {
    if (sliding) { const o = el.__lmRange!; show(o.lo(), o.hi()); o.preview?.(o.lo(), o.hi()); }
    finish();
  });
}
