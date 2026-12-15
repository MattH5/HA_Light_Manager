/**
 * Animated drag-to-reorder for lists and grids. Used by the dashboard maker's room list and a room's
 * favourite scenes (a 2-column grid).
 *
 * - Drag starts from a handle only, so the list still scrolls. Arrow keys move the focused item.
 * - The item lifts and follows the pointer with a transform; it is never re-rendered while dragging.
 * - Over another item, the dragged node moves there and the others slide with FLIP (180 ms).
 * - Swaps are ignored for ~190 ms after one, so an item sliding under the finger can't swap straight back.
 * - On drop the item glides into its slot, the DOM is put back exactly as Lit left it, and `onDrop` gets the
 *   new order; the list must be rendered with lit's `repeat()` keyed by `data-key`, so Lit then moves the nodes.
 * - Listeners are on window (moving a node drops pointer capture). Cancel counts as a drop.
 * - prefers-reduced-motion: no sliding; the item still follows the pointer and items jump into place.
 */

export interface SortOpts {
  /** Called once with the new order of data-key values. */
  onDrop: (order: string[]) => void;
}

const EASE = "cubic-bezier(.2,.8,.2,1)";
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const itemsOf = (container: Element) => [...container.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.key);

/** Slide items from their old positions (by data-key) to where they are now. */
export function flipFrom(container: Element, before: Map<string, DOMRect>, skip?: Element) {
  if (reduced()) return;
  for (const el of itemsOf(container)) {
    if (el === skip) continue;
    const old = before.get(el.dataset.key!);
    if (!old) continue;
    const now = el.getBoundingClientRect();
    const dx = old.left - now.left, dy = old.top - now.top;
    if (!dx && !dy) continue;
    el.style.transition = "none";
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    void el.offsetWidth; // apply the start position before animating
    el.style.transition = `transform 180ms ${EASE}`;
    el.style.transform = "";
    el.addEventListener("transitionend", () => { el.style.transition = ""; }, { once: true });
  }
}

/** An item's rect without its current transform (its place in the layout). */
function slotOf(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return r;
  const m = new DOMMatrixReadOnly(t);
  return { left: r.left - m.m41, right: r.right - m.m41, top: r.top - m.m42, bottom: r.bottom - m.m42 };
}

export const rectsOf = (container: Element) => new Map(itemsOf(container).map((el) => [el.dataset.key!, el.getBoundingClientRect()]));

/** Start a pointer drag from a handle inside an item (an element with data-key, direct child of the list). */
export function startSort(e: PointerEvent, opts: SortOpts, from?: HTMLElement) {
  const handle = from || (e.currentTarget as HTMLElement); // `from`: start mid-gesture (the scene editor swatches: press then move)
  const item = handle.closest<HTMLElement>("[data-key]");
  const container = item?.parentElement;
  if (!item || !container) return;
  e.preventDefault();
  const home = itemsOf(container).map((el) => [el, el.nextSibling] as const); // to put the DOM back for Lit
  let origin = { x: e.clientX, y: e.clientY };
  let last = { x: e.clientX, y: e.clientY };
  let lastSwap = 0;
  item.classList.add("lifting");
  item.style.zIndex = "5";
  try { navigator.vibrate?.(8); } catch { /* not supported */ }
  const place = () => { item.style.transform = `translate(${last.x - origin.x}px, ${last.y - origin.y}px) scale(1.04)`; };
  const move = (ev: PointerEvent) => {
    last = { x: ev.clientX, y: ev.clientY };
    place();
    if (performance.now() - lastSwap < 200) return; // at least as long as the slide
    // Hit-test against each item's layout slot, not where its slide animation has it right now: a neighbour
    // sliding out from under a resting finger must not count as being under it (which swapped straight back).
    const target = itemsOf(container).find((el) => {
      if (el === item) return false;
      const r = slotOf(el);
      return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    });
    if (!target) return;
    const before = rectsOf(container);
    const slot = { x: item.offsetLeft, y: item.offsetTop };
    const list = itemsOf(container);
    if (list.indexOf(target) > list.indexOf(item)) target.after(item); else target.before(item);
    // keep the item under the finger: shift the origin by how far its slot moved
    origin = { x: origin.x + item.offsetLeft - slot.x, y: origin.y + item.offsetTop - slot.y };
    place();
    flipFrom(container, before, item);
    lastSwap = performance.now();
  };
  const end = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    const order = itemsOf(container).map((el) => el.dataset.key!);
    const finish = () => {
      item.classList.remove("lifting");
      item.style.transition = item.style.transform = item.style.zIndex = "";
      for (const [el, next] of home) container.insertBefore(el, next); // DOM back as Lit rendered it
      opts.onDrop(order);
    };
    if (reduced()) { finish(); return; }
    item.style.transition = `transform 180ms ${EASE}`;
    item.style.transform = "translate(0, 0)";
    setTimeout(finish, 190);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

/**
 * Arrow keys on a focused handle move its item one place (Up/Down in a list; Left/Right/Up/Down in a grid of
 * `cols` columns). Returns the new order, or undefined if the key isn't a move. The caller commits the order,
 * then calls flipFrom(container, before) after the re-render and refocuses the handle.
 */
export function keyMove(e: KeyboardEvent, order: string[], key: string, cols = 1): string[] | undefined {
  const step = { ArrowUp: -cols, ArrowDown: cols, ArrowLeft: cols > 1 ? -1 : 0, ArrowRight: cols > 1 ? 1 : 0 }[e.key];
  if (!step) return undefined;
  const i = order.indexOf(key), j = i + step;
  if (i < 0 || j < 0 || j >= order.length) return undefined;
  e.preventDefault();
  const next = [...order];
  next.splice(i, 1);
  next.splice(j, 0, key);
  return next;
}
