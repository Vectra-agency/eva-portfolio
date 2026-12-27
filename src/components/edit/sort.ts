/*
 * Reordering a list's items by hand in the editor. An item is dragged by the handle on its toolbar
 * (mouse, pen or finger); a line shows where it will land, the page scrolls when it nears the top or
 * bottom of the window, and on release `move(from, to)` moves it in the list. Escape cancels.
 *
 * Plain DOM, nothing to render: the items are the `.ed-item` children of the dragged item's parent
 * whose toolbar belongs to the same list (`data-list`) and says the item's position in it (`data-index`).
 * Lists in a grid (publications, certificates) are handled too: in a row the line is vertical.
 */

interface Item {
  el: HTMLElement;
  /** Position in the content list. */
  index: number;
  /** Where it is laid out, in page coordinates (it doesn't change while dragging). */
  rect: { left: number; top: number; right: number; bottom: number };
}

/** Where the item would land: before or after `items[at]`. */
interface Spot {
  at: number;
  after: boolean;
}

const THRESHOLD = 5;
const EDGE = 90;

/** The items of `list` laid out next to `el`, in order. */
export function listItems(el: HTMLElement, list: string): Item[] {
  const container = el.parentElement;
  if (!container) return [];
  const out: Item[] = [];
  for (const child of Array.from(container.children)) {
    if (!(child instanceof HTMLElement) || !child.classList.contains("ed-item")) continue;
    const tools = Array.from(child.children).find(
      (c): c is HTMLElement => c instanceof HTMLElement && c.dataset.list === list,
    );
    if (!tools) continue;
    const r = child.getBoundingClientRect();
    out.push({
      el: child,
      index: Number(tools.dataset.index),
      rect: { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY },
    });
  }
  return out;
}

const sameRow = (a: Item["rect"], b: Item["rect"]) => a.top < b.bottom - 1 && b.top < a.bottom - 1;

/** The spot nearest to the pointer (page coordinates). */
function spotAt(items: Item[], x: number, y: number): Spot & { row: boolean } {
  let at = 0;
  let best = Infinity;
  items.forEach(({ rect: r }, i) => {
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    if (dx * dx + dy * dy < best) {
      best = dx * dx + dy * dy;
      at = i;
    }
  });
  const r = items[at].rect;
  const row = items.some((o, i) => i !== at && sameRow(o.rect, r));
  const after = row ? x > (r.left + r.right) / 2 : y > (r.top + r.bottom) / 2;
  return { at, after, row };
}

/** The drop line of a spot, in page coordinates: in the gap next to the item. */
function lineOf(items: Item[], { at, after, row }: Spot & { row: boolean }) {
  const r = items[at].rect;
  const next = items[after ? at + 1 : at - 1]?.rect;
  const T = 3;
  if (row) {
    const near = next && sameRow(next, r) ? next : null;
    const x = after ? (near ? (r.right + near.left) / 2 : r.right + 8) : near ? (near.right + r.left) / 2 : r.left - 8;
    return { left: x - T / 2, top: r.top, width: T, height: r.bottom - r.top };
  }
  const near = next && !sameRow(next, r) ? next : null;
  const y = after ? (near ? (r.bottom + near.top) / 2 : r.bottom + 6) : near ? (near.bottom + r.top) / 2 : r.top - 6;
  return { left: r.left, top: y - T / 2, width: r.right - r.left, height: T };
}

/** The new position in the content list of the item at `from` dropped next to `target`. */
export function targetIndex(from: number, target: number, after: boolean): number {
  const at = after ? target + 1 : target;
  return from < at ? at - 1 : at;
}

/** Slides the items from where they were (`before`) to where they are now. */
export function glide(before: Map<HTMLElement, DOMRect>) {
  before.forEach((was, el) => {
    if (!el.isConnected) return;
    const now = el.getBoundingClientRect();
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], {
      duration: 240,
      easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
    });
  });
}

/**
 * Starts watching a press on `handle`, the drag handle of the item at `index` in `list`: past a few
 * pixels it becomes a drag. `move` gets the item's position and its new one (in the content list)
 * and must apply the move synchronously (flushSync), so the items can glide to their new places.
 */
export function startSort(
  e: PointerEvent,
  handle: HTMLElement,
  list: string,
  index: number,
  move: (from: number, to: number) => void,
) {
  const el = handle.closest<HTMLElement>(".ed-item");
  if (!el) return;
  const items = listItems(el, list);
  const me = items.findIndex((i) => i.el === el);
  if (me < 0 || items.length < 2) return;

  const start = { x: e.clientX, y: e.clientY, scroll: scrollY };
  const pointer = { x: e.clientX, y: e.clientY };
  let dragging = false;
  let spot: Spot | null = null;
  let frame = 0;
  const line = document.createElement("div");
  line.className = "ed-drop";

  const place = () => {
    el.style.translate = `${pointer.x - start.x}px ${pointer.y - start.y + scrollY - start.scroll}px`;
    const s = spotAt(items, pointer.x + scrollX, pointer.y + scrollY);
    const pos = s.after ? s.at + 1 : s.at;
    // Next to itself it stays where it is.
    spot = pos === me || pos === me + 1 ? null : s;
    line.hidden = !spot;
    if (spot) {
      const l = lineOf(items, s);
      Object.assign(line.style, {
        left: `${l.left - scrollX}px`,
        top: `${l.top - scrollY}px`,
        width: `${l.width}px`,
        height: `${l.height}px`,
      });
    }
  };

  // Near the top or bottom of the window the page scrolls, faster the closer the pointer is.
  const scroll = () => {
    const y = pointer.y;
    const v = y < EDGE ? -(EDGE - y) : y > innerHeight - EDGE ? y - (innerHeight - EDGE) : 0;
    if (v) {
      scrollBy(0, Math.max(-28, Math.min(28, v * 0.3)));
      place();
    }
    frame = requestAnimationFrame(scroll);
  };

  const begin = () => {
    dragging = true;
    document.documentElement.classList.add("is-sorting");
    el.classList.add("is-dragging");
    document.body.append(line);
    (document.activeElement as HTMLElement | null)?.blur?.();
    frame = requestAnimationFrame(scroll);
  };

  const finish = (drop: boolean) => {
    handle.removeEventListener("pointermove", onMove);
    handle.removeEventListener("pointerup", onUp);
    handle.removeEventListener("pointercancel", onCancel);
    removeEventListener("keydown", onKey, true);
    if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
    if (!dragging) return;
    cancelAnimationFrame(frame);
    line.remove();
    document.documentElement.classList.remove("is-sorting");
    const before = new Map(items.map((i) => [i.el, i.el.getBoundingClientRect()]));
    el.classList.remove("is-dragging");
    el.style.translate = "";
    if (drop && spot) {
      const target = items[spot.at];
      move(index, targetIndex(index, target.index, spot.after));
    }
    glide(before);
  };

  const onMove = (ev: PointerEvent) => {
    pointer.x = ev.clientX;
    pointer.y = ev.clientY;
    if (!dragging) {
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < THRESHOLD) return;
      begin();
    }
    place();
  };
  const onUp = () => finish(true);
  const onCancel = () => finish(false);
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    ev.stopPropagation();
    finish(false);
  };

  handle.setPointerCapture(e.pointerId);
  handle.addEventListener("pointermove", onMove);
  handle.addEventListener("pointerup", onUp);
  handle.addEventListener("pointercancel", onCancel);
  addEventListener("keydown", onKey, true);
}
