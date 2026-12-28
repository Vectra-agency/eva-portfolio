import "server-only";
import { z } from "zod";
import { collectUploads, thisMonth, uid } from "@/lib/content";
import { CONTACT_TYPES, DESIGNS, LOCALES, SECTION_IDS, UI_KEYS, type Content } from "@/lib/types";

/*
 * Edits of content.json made by AI assistants (through the MCP server): a small set of
 * operations on paths, a strict schema check of the result and a readable list of changes.
 */

/* ───────────────────────── Schema (mirrors src/lib/types.ts) ───────────────────────── */

function keyed<K extends string, S extends z.ZodType>(keys: readonly K[], schema: S) {
  return z.strictObject(Object.fromEntries(keys.map((k) => [k, schema])) as Record<K, S>);
}

const text = z.string().max(20_000);
const L = keyed(LOCALES, text.optional());
const id = z
  .string()
  .regex(/^(?=.*[A-Za-z])[A-Za-z0-9_-]{1,64}$/, "an id is 1–64 latin letters, digits, '-' or '_' (not only digits)");
const date = z.string().regex(/^(\d{4}(-\d{2}(-\d{2})?)?)?$/, "a date is YYYY-MM (or YYYY, YYYY-MM-DD)");
const url = z.string().max(2_000);
const fileRef = z
  .string()
  .regex(/^\/uploads\//, "must be null or the path of a file already uploaded to the site (/uploads/...)")
  .nullable();
const category = z.strictObject({ id, label: L });
/** Own versions of a file for some languages: `{ "en": {...} }`. */
const versions = <S extends z.ZodType>(version: S) => keyed(LOCALES, version.optional()).optional();
const certificateVersion = z.strictObject({ image: fileRef, file: fileRef.optional() });
const downloadVersion = z.strictObject({ file: fileRef, url });
const publicationVersion = z.strictObject({ cover: fileRef });
/** A file in some languages (the article as DOCX or PDF): `{ "ru": "/uploads/files/..." }`. */
const localeFiles = keyed(LOCALES, fileRef.unwrap().optional()).optional();
/** false: the item is only on its section's own page, not on the home page. */
const featured = z.boolean().optional();
/** An achievement or an award. */
const record = z.strictObject({ id, title: L, description: L, year: z.string(), featured });

const ContentSchema = z.strictObject({
  design: z.enum(DESIGNS).optional(),
  designSwitch: keyed(DESIGNS, z.boolean().optional()).optional(),
  studio: z.strictObject({ portrait: z.enum(["avatar", "photo"]).optional() }).optional(),
  meta: z.strictObject({ title: L, description: L }),
  updated: date.optional(),
  hero: z.strictObject({ eyebrow: L, name: L, title: L, tags: L, greeting: L.optional(), photo: fileRef }),
  sections: keyed(SECTION_IDS, z.strictObject({ title: L, nav: L, hidden: z.boolean().optional() })),
  sectionOrder: z.array(z.enum(SECTION_IDS)).optional(),
  experience: z.array(z.strictObject({ id, org: L, role: L, period: L, description: L, featured })),
  publications: z.strictObject({
    categories: z.array(category),
    items: z.array(
      z.strictObject({
        id,
        category: z.string(),
        title: L,
        outlet: L,
        date,
        description: L,
        cover: fileRef,
        versions: versions(publicationVersion),
        links: keyed(LOCALES, url.optional()),
        files: localeFiles,
        featured,
      }),
    ),
  }),
  cases: z.array(
    z.strictObject({
      id,
      title: L,
      outlet: L,
      date,
      summary: L,
      skills: L.optional(),
      task: L,
      research: L,
      sources: L,
      contribution: L,
      result: L,
      cover: fileRef,
      versions: versions(publicationVersion),
      links: keyed(LOCALES, url.optional()),
      files: localeFiles,
      featured,
    }),
  ),
  education: z.array(z.strictObject({ id, title: L, place: L, period: z.string(), featured })),
  certificates: z.strictObject({
    title: L,
    archiveLink: L,
    themes: z.array(category),
    items: z.array(
      z.strictObject({
        id,
        title: L,
        issuer: L,
        date,
        theme: z.string(),
        image: fileRef,
        file: fileRef.optional(),
        versions: versions(certificateVersion),
        featured: z.boolean(),
      }),
    ),
  }),
  achievements: z.array(record),
  awards: z.array(record),
  recommendations: z.array(z.strictObject({ id, title: L, description: L, file: fileRef, url })),
  contacts: z.array(z.strictObject({ id, type: z.enum(CONTACT_TYPES), label: L, value: z.string() })),
  downloads: z.array(
    z.strictObject({
      id,
      title: L,
      format: z.string(),
      kind: z.enum(["file", "certificates-zip"]),
      file: fileRef,
      url,
      versions: versions(downloadVersion),
      featured,
    }),
  ),
  footer: z.strictObject({ text: L }),
  ui: keyed(UI_KEYS, L),
});

export const CONTENT_KEYS = Object.keys(ContentSchema.shape) as (keyof Content)[];

/* ───────────────────────── Operations ───────────────────────── */

export const OPERATION_KINDS = ["set", "update", "insert", "remove", "move"] as const;

export interface Operation {
  op: (typeof OPERATION_KINDS)[number];
  path: string;
  value?: unknown;
  index?: number;
}

/** A problem with the requested edit: the message is meant for the assistant that sent it. */
export class EditError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** New list items start from the same blanks the visual editor uses. */
const NEW_ITEM: Record<string, (c: Content) => Obj> = {
  experience: () => ({ id: uid("exp"), org: {}, role: {}, period: {}, description: {} }),
  "publications.categories": () => ({ id: uid("cat"), label: {} }),
  "publications.items": (c) => ({
    id: uid("pub"),
    category: c.publications.categories[0]?.id ?? "",
    title: {},
    outlet: {},
    date: thisMonth(),
    description: {},
    cover: null,
    links: {},
  }),
  cases: () => ({
    id: uid("case"),
    title: {},
    outlet: {},
    date: thisMonth(),
    summary: {},
    skills: {},
    task: {},
    research: {},
    sources: {},
    contribution: {},
    result: {},
    cover: null,
    links: {},
  }),
  education: () => ({ id: uid("edu"), title: {}, place: {}, period: "" }),
  "certificates.themes": () => ({ id: uid("theme"), label: {} }),
  "certificates.items": (c) => ({
    id: uid("cert"),
    title: {},
    issuer: {},
    date: thisMonth(),
    theme: c.certificates.themes[0]?.id ?? "",
    image: null,
    featured: false,
  }),
  achievements: () => ({ id: uid("ach"), title: {}, description: {}, year: "", featured: true }),
  awards: () => ({ id: uid("award"), title: {}, description: {}, year: "", featured: true }),
  recommendations: () => ({ id: uid("rec"), title: {}, description: {}, file: null, url: "" }),
  contacts: () => ({ id: uid("contact"), type: "website", label: {}, value: "" }),
  downloads: () => ({ id: uid("dl"), title: {}, format: "PDF", kind: "file", file: null, url: "" }),
};

/** "experience.exp-1.role", "experience[0].role" or "experience/0/role" → segments. */
function parsePath(path: string): string[] {
  return path
    .replace(/\[["']?([^\]"']*)["']?\]/g, ".$1")
    .split(/[./]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function indexIn(list: unknown[], seg: string): number {
  if (/^\d+$/.test(seg)) {
    const i = Number(seg);
    if (i >= list.length) throw new EditError(`position ${i} is out of range: the list has ${list.length} items`);
    return i;
  }
  const i = list.findIndex((x) => isObj(x) && x.id === seg);
  if (i < 0) {
    const ids = list.map((x) => (isObj(x) ? x.id : undefined)).filter(Boolean);
    throw new EditError(`no item with id "${seg}" here; ids in this list: ${ids.join(", ") || "(empty list)"}`);
  }
  return i;
}

function child(cur: unknown, seg: string, at: string): unknown {
  if (Array.isArray(cur)) return cur[indexIn(cur, seg)];
  if (isObj(cur)) {
    if (!(seg in cur)) {
      throw new EditError(`"${at || "(root)"}" has no "${seg}"; it has: ${Object.keys(cur).join(", ")}`);
    }
    return cur[seg];
  }
  throw new EditError(`"${at}" is a ${cur === null ? "null" : typeof cur}, it has no "${seg}"`);
}

function resolve(root: unknown, segs: string[]): unknown {
  let cur = root;
  segs.forEach((seg, i) => (cur = child(cur, seg, segs.slice(0, i).join("."))));
  return cur;
}

/** The container holding the last segment, and the key of that segment in it. */
function locate(root: unknown, segs: string[], allowNewKey: boolean): { parent: Obj | unknown[]; key: string | number } {
  if (segs.length === 0) throw new EditError("path is empty");
  const parent = resolve(root, segs.slice(0, -1));
  const last = segs[segs.length - 1];
  if (Array.isArray(parent)) return { parent, key: indexIn(parent, last) };
  if (!isObj(parent)) throw new EditError(`"${segs.slice(0, -1).join(".")}" is not an object or a list`);
  if (!allowNewKey && !(last in parent)) child(parent, last, segs.slice(0, -1).join("."));
  return { parent, key: last };
}

/** Objects are merged key by key; anything else (texts, lists, null) replaces. */
function merge(target: unknown, patch: unknown): unknown {
  if (isObj(target) && isObj(patch)) {
    const out: Obj = { ...target };
    for (const [k, v] of Object.entries(patch)) out[k] = merge(target[k], v);
    return out;
  }
  return structuredClone(patch);
}

function applyOne(root: Obj, o: Operation) {
  const segs = parsePath(o.path);
  const needValue = () => {
    if (o.value === undefined) throw new EditError(`"${o.op}" needs a value`);
    return o.value;
  };

  switch (o.op) {
    case "set": {
      const value = structuredClone(needValue());
      const { parent, key } = locate(root, segs, true);
      if (Array.isArray(parent)) {
        const old = parent[key as number];
        // Replacing a list item keeps its id unless a new one is given.
        if (isObj(value) && isObj(old) && !("id" in value)) value.id = old.id;
        parent[key as number] = value;
      } else {
        parent[key] = value;
      }
      return;
    }
    case "update": {
      const value = needValue();
      if (!isObj(value)) throw new EditError(`"update" needs an object value; use "set" to replace a text or a list`);
      if (segs.length === 0) {
        Object.assign(root, merge(root, value));
        return;
      }
      const { parent, key } = locate(root, segs, false);
      const target = (parent as Obj)[key as never];
      if (!isObj(target)) throw new EditError(`"${o.path}" is not an object; use "set" to replace it`);
      (parent as Obj)[key as never] = merge(target, value) as never;
      return;
    }
    case "insert": {
      const list = resolve(root, segs);
      if (!Array.isArray(list)) throw new EditError(`"${o.path}" is not a list`);
      const value = needValue();
      if (!isObj(value)) throw new EditError(`"insert" needs the new item (an object) as value`);
      const blank = NEW_ITEM[segs.join(".")]?.(root as unknown as Content) ?? {};
      const at = o.index === undefined ? list.length : Math.max(0, Math.min(o.index, list.length));
      list.splice(at, 0, merge(blank, value));
      return;
    }
    case "remove":
    case "move": {
      const { parent, key } = locate(root, segs, false);
      if (!Array.isArray(parent)) {
        throw new EditError(
          o.op === "remove"
            ? `only list items can be removed; to clear a text, "set" it to ""`
            : `only list items can be moved`,
        );
      }
      const [item] = parent.splice(key as number, 1);
      if (o.op === "move") {
        if (o.index === undefined) throw new EditError(`"move" needs the target index`);
        parent.splice(Math.max(0, Math.min(o.index, parent.length)), 0, item);
      }
      return;
    }
    default:
      throw new EditError(`unknown operation "${(o as Operation).op}"`);
  }
}

/** Applies the operations to a copy of `content`, validates the result and returns it. */
export function applyOperations(content: Content, ops: Operation[]): Content {
  const root = structuredClone(content) as unknown as Obj;
  ops.forEach((o, i) => {
    try {
      applyOne(root, o);
    } catch (e) {
      if (!(e instanceof EditError)) throw e;
      throw new EditError(`operations[${i}] (${o.op} "${o.path}"): ${e.message}`);
    }
  });
  const problems = validate(root, content);
  if (problems.length) {
    throw new EditError(`The result is not valid, nothing was saved:\n${problems.map((p) => `- ${p}`).join("\n")}`);
  }
  return root as unknown as Content;
}

/* ───────────────────────── Validation ───────────────────────── */

/** ["experience", 0, "role"] → "experience.exp-1.role" (ids instead of positions, as in edit paths). */
function displayPath(root: unknown, path: readonly PropertyKey[]): string {
  let cur = root;
  const parts: string[] = [];
  for (const seg of path) {
    const item = Array.isArray(cur) && typeof seg === "number" ? cur[seg] : undefined;
    parts.push(isObj(item) && typeof item.id === "string" ? item.id : String(seg));
    cur = (cur as Record<PropertyKey, unknown> | undefined)?.[seg];
  }
  return parts.join(".") || "(root)";
}

function validate(next: Obj, before: Content): string[] {
  const parsed = ContentSchema.safeParse(next);
  if (!parsed.success) {
    return parsed.error.issues.slice(0, 20).map((i) => `${displayPath(next, i.path)}: ${i.message}`);
  }
  const c: Content = parsed.data; // also checks at compile time that the schema only accepts valid Content
  const problems: string[] = [];

  const order = c.sectionOrder ?? [];
  if (new Set(order).size !== order.length) problems.push("sectionOrder: a section is listed twice");

  const lists: [string, { id: string }[]][] = [
    ["experience", c.experience],
    ["publications.categories", c.publications.categories],
    ["publications.items", c.publications.items],
    ["cases", c.cases],
    ["education", c.education],
    ["certificates.themes", c.certificates.themes],
    ["certificates.items", c.certificates.items],
    ["achievements", c.achievements],
    ["awards", c.awards],
    ["recommendations", c.recommendations],
    ["contacts", c.contacts],
    ["downloads", c.downloads],
  ];
  for (const [name, list] of lists) {
    const seen = new Set<string>();
    for (const { id } of list) {
      if (seen.has(id)) problems.push(`${name}: the id "${id}" is used twice`);
      seen.add(id);
    }
  }

  const refs = (name: string, items: { id: string }[], field: string, known: { id: string }[], what: string) => {
    const ids = new Set(known.map((x) => x.id));
    for (const item of items) {
      const v = (item as unknown as Obj)[field] as string;
      if (!ids.has(v)) {
        problems.push(`${name}.${item.id}.${field}: "${v}" is not one of the ${what} (${[...ids].join(", ") || "none yet"})`);
      }
    }
  };
  refs("publications.items", c.publications.items, "category", c.publications.categories, "publications.categories ids");
  refs("certificates.items", c.certificates.items, "theme", c.certificates.themes, "certificates.themes ids");

  const uploaded = collectUploads(before);
  for (const file of collectUploads(c)) {
    if (!uploaded.has(file)) {
      problems.push(
        `${file}: there is no such file on the site. New files can only be uploaded in the site editor (/admin-editor); ` +
          `here you can reuse an existing /uploads/... path, set the field to null or use an external link in a "url" field`,
      );
    }
  }

  if (JSON.stringify(c).length > 1_000_000) problems.push("the content is larger than 1 MB");
  return problems;
}

/* ───────────────────────── Change list ───────────────────────── */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const join = (path: string, key: string) => (path ? `${path}.${key}` : key);
const hasIds = (list: unknown[]): list is Obj[] => list.every((x) => isObj(x) && typeof x.id === "string");

function show(v: unknown): string {
  if (v === undefined) return "(none)";
  const s = JSON.stringify(v);
  return s.length > 300 ? `${s.slice(0, 300)}…` : s;
}

/** A list item's name for the change list: its title (or label, org…) in the first language that has one. */
function itemName(item: Obj): string {
  for (const field of ["title", "label", "org", "role", "value"]) {
    const v = item[field];
    if (typeof v === "string" && v) return show(v);
    if (isObj(v)) {
      const t = LOCALES.map((l) => v[l]).find((x) => typeof x === "string" && x);
      if (t) return show(t);
    }
  }
  return "";
}

function walk(a: unknown, b: unknown, path: string, out: string[]) {
  if (same(a, b)) return;
  if (Array.isArray(a) && Array.isArray(b) && hasIds(a) && hasIds(b)) {
    const before = new Map(a.map((x) => [x.id as string, x]));
    const after = new Map(b.map((x) => [x.id as string, x]));
    for (const x of a) if (!after.has(x.id as string)) out.push(`- removed ${join(path, x.id as string)} ${itemName(x)}`);
    for (const x of b) {
      const old = before.get(x.id as string);
      if (old) walk(old, x, join(path, x.id as string), out);
      else out.push(`+ added ${join(path, x.id as string)}: ${show(x)}`);
    }
    const kept = (list: Obj[], other: Map<string, Obj>) => list.filter((x) => other.has(x.id as string)).map((x) => x.id);
    if (!same(kept(a, after), kept(b, before))) out.push(`↕ new order of ${path}: ${b.map((x) => x.id).join(", ")}`);
    return;
  }
  if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], join(path, k), out);
    return;
  }
  out.push(`~ ${path || "(root)"}: ${show(a)} → ${show(b)}`);
}

/** Human-readable list of what differs between two versions of the content. */
export function describeChanges(before: Content, after: Content): string[] {
  const out: string[] = [];
  walk(before, after, "", out);
  return out;
}
