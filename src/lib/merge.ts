import type { Content } from "./types";

/*
 * Three-way merge of two edits of the content that started from the same version (`base`):
 * the owner's edits in the editor (`mine`) and whatever was published meanwhile (`theirs`, e.g. an
 * AI assistant's edit). Changes made on one side only are all kept. Where both sides changed the
 * same value differently, `mine` wins and the place is reported. Lists of items with ids
 * (experience, publications…) are merged item by item, so additions on both sides survive.
 */

type Obj = Record<string, unknown>;
type Item = Obj & { id: string };

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isList = (v: unknown): v is Item[] =>
  Array.isArray(v) && v.every((x) => isObj(x) && typeof x.id === "string");
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const join = (path: string, key: string) => (path ? `${path}.${key}` : key);

export interface MergeResult {
  content: Content;
  /** Places both sides changed differently, as paths with list ids ("experience.exp-1.role.ru"). */
  conflicts: string[];
}

export function mergeContent(base: Content, mine: Content, theirs: Content): MergeResult {
  const conflicts: string[] = [];
  const content = merge(base, mine, theirs, "", conflicts) as Content;
  return { content, conflicts };
}

function merge(base: unknown, mine: unknown, theirs: unknown, path: string, conflicts: string[]): unknown {
  if (same(mine, theirs)) return mine;
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;

  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    const out: Obj = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const v = merge(b[k], mine[k], theirs[k], join(path, k), conflicts);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }

  if (isList(mine) && isList(theirs) && (base === undefined || isList(base))) {
    return mergeList(base ?? [], mine, theirs, path, conflicts);
  }

  conflicts.push(path || "(all)");
  return mine;
}

function mergeList(base: Item[], mine: Item[], theirs: Item[], path: string, conflicts: string[]): Item[] {
  const B = new Map(base.map((x) => [x.id, x]));
  const M = new Map(mine.map((x) => [x.id, x]));
  const T = new Map(theirs.map((x) => [x.id, x]));

  // Which items stay: added on either side, or kept by both. Removing an item the other side changed
  // is a conflict: my removal wins, and so does my change to an item they removed.
  const kept = new Set<string>();
  for (const id of new Set([...M.keys(), ...T.keys()])) {
    const b = B.get(id);
    const m = M.get(id);
    const t = T.get(id);
    if (m && t) kept.add(id);
    else if (!b) kept.add(id);
    else if (!m) {
      if (!same(t, b)) conflicts.push(join(path, id));
    } else if (!same(m, b)) {
      conflicts.push(join(path, id));
      kept.add(id);
    }
  }

  // Order: of the side that reordered the list (mine if both did). The other side's additions go after
  // the item they followed there, or to the end if they were added at the end.
  const orderOf = (list: Item[]) => list.map((x) => x.id).filter((id) => B.has(id) && M.has(id) && T.has(id));
  const baseOrder = orderOf(base);
  const mineReordered = !same(orderOf(mine), baseOrder);
  const theirsReordered = !same(orderOf(theirs), baseOrder);
  const [primary, secondary] = theirsReordered && !mineReordered ? [theirs, mine] : [mine, theirs];

  const ids = primary.map((x) => x.id).filter((id) => kept.has(id));
  secondary.forEach((x, i) => {
    if (!kept.has(x.id) || ids.includes(x.id)) return;
    if (!secondary.slice(i + 1).some((y) => B.has(y.id) && ids.includes(y.id))) {
      ids.push(x.id);
      return;
    }
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = ids.indexOf(secondary[j].id);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    ids.splice(at, 0, x.id);
  });

  return ids.map((id) => {
    const m = M.get(id);
    const t = T.get(id);
    if (m && t) return merge(B.get(id), m, t, join(path, id), conflicts) as Item;
    return (m ?? t)!;
  });
}
