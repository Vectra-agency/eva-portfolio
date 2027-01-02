import "server-only";
import { z } from "zod";
import { RESERVED_SLUGS, collectUploads, thisMonth, uid } from "@/lib/content";
import {
  CONTACT_TYPES,
  DESIGNS,
  GAME_LINK_TYPES,
  GAME_SECTION_IDS,
  GAME_STATUSES,
  LOCALES,
  SECTION_IDS,
  UI_KEYS,
  type Content,
} from "@/lib/types";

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
/** true: a draft, hidden from visitors. */
const draft = z.boolean().optional();
const materialVersion = z.strictObject({ file: fileRef, url });
/** A captioned file or link (also an attachment: a press kit file, a supporting document). */
const attachment = z.strictObject({
  id,
  title: L,
  file: fileRef,
  url,
  versions: versions(materialVersion),
  vertical: z.boolean().optional(),
});
const materials = z.array(attachment).optional();
const galleryImage = z.strictObject({ id, image: fileRef, caption: L });
const video = z.strictObject({ mp4: fileRef, webm: fileRef, poster: fileRef, url });
const slug = z.string().regex(/^[a-z0-9-]{0,64}$/, "a slug is latin lowercase letters, digits and '-' (or empty)");
/** An achievement or an award. */
const record = z.strictObject({
  id,
  title: L,
  description: L,
  year: z.string(),
  organizer: L.optional(),
  place: L.optional(),
  file: fileRef.optional(),
  photos: z.array(galleryImage).optional(),
  url: url.optional(),
  materials,
  featured,
  draft,
});
const sectionMeta = z.strictObject({ title: L, nav: L, hidden: z.boolean().optional() });
const caseStudy = z.strictObject({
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
  materials,
  featured,
  draft,
});
const recommendation = z.strictObject({ id, title: L, description: L, file: fileRef, url, draft });

/** What both portfolios have, each its own. */
const portfolioParts = {
  meta: z.strictObject({ title: L, description: L }),
  updated: date.optional(),
  hero: z.strictObject({ eyebrow: L, name: L, title: L, tags: L, greeting: L.optional(), photo: fileRef }),
  experience: z.array(
    z.strictObject({
      id,
      org: L,
      role: L,
      period: L,
      description: L,
      results: L.optional(),
      logo: fileRef.optional(),
      url: url.optional(),
      files: z.array(attachment).optional(),
      featured,
      draft,
    }),
  ),
  publications: z.strictObject({
    categories: z.array(category),
    items: z.array(
      z.strictObject({
        id,
        category: z.string(),
        title: L,
        outlet: L,
        author: L.optional(),
        language: z.string().max(60).optional(),
        date,
        description: L,
        cover: fileRef,
        versions: versions(publicationVersion),
        links: keyed(LOCALES, url.optional()),
        files: localeFiles,
        materials,
        featured,
        draft,
      }),
    ),
  }),
  education: z.array(
    z.strictObject({
      id,
      title: L,
      place: L,
      period: z.string(),
      program: L.optional(),
      skills: L.optional(),
      url: url.optional(),
      file: fileRef.optional(),
      materials,
      featured,
      draft,
    }),
  ),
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
        url: url.optional(),
        featured: z.boolean(),
        draft,
      }),
    ),
  }),
  awards: z.array(record),
  contacts: z.array(z.strictObject({ id, type: z.enum(CONTACT_TYPES), label: L, value: z.string(), draft })),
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
      draft,
    }),
  ),
  footer: z.strictObject({ text: L }),
};

const game = z.strictObject({
  id,
  slug,
  title: L,
  summary: L,
  description: L,
  role: L,
  genre: L,
  mechanics: L,
  platforms: L,
  released: date,
  status: z.enum(GAME_STATUSES),
  cover: fileRef,
  poster: fileRef,
  trailer: video,
  trailerVertical: video,
  gameplay: video,
  gallery: z.array(galleryImage),
  links: z.array(z.strictObject({ id, type: z.enum(GAME_LINK_TYPES), label: L, url })),
  pressKit: z.array(attachment),
  awards: z.array(z.strictObject({ id, title: L, year: z.string(), url })),
  reviews: z.array(z.strictObject({ id, text: L, author: L, source: L, url })),
  updates: z.array(z.strictObject({ id, date, title: L, text: L })),
  cases: z.array(z.string()),
  materials,
  featured,
  draft,
});

const block = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.strictObject({ id, heading: L, type: z.literal(type), ...shape });
const caseBlock = z.discriminatedUnion("type", [
  block("text", { text: L }),
  block("images", { images: z.array(galleryImage) }),
  block("video", { video, caption: L }),
  block("table", { rows: z.array(z.strictObject({ id, cells: z.array(L) })) }),
  block("stats", { items: z.array(z.strictObject({ id, value: z.string().max(40), label: L })) }),
  block("links", { items: z.array(z.strictObject({ id, label: L, url })) }),
  block("files", { files: z.array(attachment) }),
  block("quotes", { items: z.array(z.strictObject({ id, text: L, author: L, source: L })) }),
]);
const gameCase = z.strictObject({
  id,
  slug,
  title: L,
  summary: L,
  skills: L,
  date,
  cover: fileRef,
  game: z.string(),
  blocks: z.array(caseBlock),
  materials,
  featured,
  draft,
});

/** A section the owner created: cards on the home page and its own page. */
const customSection = z.strictObject({
  id,
  slug: z.string().regex(/^[a-z0-9-]{0,64}$/, "a slug is latin lowercase letters, digits and '-' (or empty)"),
  title: L,
  nav: L,
  intro: L,
  link: L,
  pageTitle: L,
  hidden: z.boolean().optional(),
  categories: z.array(category).optional(),
  items: z.array(
    z.strictObject({
      id,
      category: z.string().optional(),
      title: L,
      subtitle: L,
      date,
      description: L,
      tags: L,
      cover: fileRef,
      versions: versions(publicationVersion),
      materials: z.array(attachment),
      featured,
      draft,
    }),
  ),
});
const customKeyRe = /^custom:[A-Za-z0-9_-]{1,64}$/;
const order = <T extends readonly [string, ...string[]]>(ids: T) =>
  z.array(
    z.union([
      z.enum(ids),
      z.custom<`custom:${string}`>((v) => typeof v === "string" && customKeyRe.test(v), {
        message: "a section id, or custom:{id of customSections}",
      }),
    ]),
  );

const GameSchema = z.strictObject({
  hidden: z.boolean().optional(),
  ...portfolioParts,
  sections: keyed(GAME_SECTION_IDS, sectionMeta.optional()),
  sectionOrder: order(GAME_SECTION_IDS).optional(),
  customSections: z.array(customSection).optional(),
  about: z.strictObject({ bio: L, skills: L, tools: L }).optional(),
  games: z.array(game).optional(),
  gameCases: z.array(gameCase).optional(),
  cases: z.array(caseStudy).optional(),
  achievements: z.array(record).optional(),
  recommendations: z.array(recommendation).optional(),
  ui: keyed(UI_KEYS, L.optional()).optional(),
});

const ContentSchema = z.strictObject({
  design: z.enum(DESIGNS).optional(),
  designSwitch: keyed(DESIGNS, z.boolean().optional()).optional(),
  studio: z.strictObject({ portrait: z.enum(["avatar", "photo"]).optional() }).optional(),
  ...portfolioParts,
  sections: keyed(SECTION_IDS, sectionMeta),
  sectionOrder: order(SECTION_IDS).optional(),
  customSections: z.array(customSection).optional(),
  cases: z.array(caseStudy),
  achievements: z.array(record),
  recommendations: z.array(recommendation),
  ui: keyed(UI_KEYS, L),
  game: GameSchema.optional(),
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

/** What a portfolio's new list items get their defaults from (its categories, themes). */
type Defaults = Pick<Content, "publications" | "certificates">;
const noVideo = () => ({ mp4: null, webm: null, poster: null, url: "" });

/** New list items start from the same blanks the visual editor uses; of either portfolio. */
const BLANKS: Record<string, (c: Defaults) => Obj> = {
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
  games: () => ({
    id: uid("game"),
    slug: "",
    title: {},
    summary: {},
    description: {},
    role: {},
    genre: {},
    mechanics: {},
    platforms: {},
    released: thisMonth(),
    status: "development",
    cover: null,
    poster: null,
    trailer: noVideo(),
    trailerVertical: noVideo(),
    gameplay: noVideo(),
    gallery: [],
    links: [],
    pressKit: [],
    awards: [],
    reviews: [],
    updates: [],
    cases: [],
  }),
  gameCases: () => ({ id: uid("gcase"), slug: "", title: {}, summary: {}, skills: {}, date: thisMonth(), cover: null, game: "", blocks: [] }),
  customSections: () => ({ id: uid("sec"), slug: "", title: {}, nav: {}, intro: {}, link: {}, pageTitle: {}, items: [] }),
};

/** Lists with a blank whose path has ids or positions in it: a created section's cards, materials. */
function deepBlank(segs: string[]): Obj | null {
  const last = segs[segs.length - 1];
  if (last === "items" && segs[segs.length - 3] === "customSections") {
    return { id: uid("work"), title: {}, subtitle: {}, date: "", description: {}, tags: {}, cover: null, materials: [], featured: true };
  }
  if (last === "materials" || last === "files" || last === "pressKit") return { id: uid("file"), title: {}, file: null, url: "" };
  return null;
}

/** The blank for a list at `segs` ("experience", "game.games"…), or nothing for lists without one. */
function blankFor(root: Content, segs: string[]): Obj {
  const game = segs[0] === "game";
  const key = (game ? segs.slice(1) : segs).join(".");
  const blank = BLANKS[key];
  if (!blank) return deepBlank(segs) ?? {};
  const defaults = game && root.game ? root.game : root;
  return blank(defaults);
}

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
      const blank = blankFor(root as unknown as Content, segs);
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
  const gameOrder = c.game?.sectionOrder ?? [];
  if (new Set(gameOrder).size !== gameOrder.length) problems.push("game.sectionOrder: a section is listed twice");

  const g = c.game;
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
    ...(g
      ? ([
          ["game.experience", g.experience],
          ["game.publications.categories", g.publications.categories],
          ["game.publications.items", g.publications.items],
          ["game.education", g.education],
          ["game.certificates.themes", g.certificates.themes],
          ["game.certificates.items", g.certificates.items],
          ["game.awards", g.awards],
          ["game.contacts", g.contacts],
          ["game.downloads", g.downloads],
          ["game.games", g.games ?? []],
          ["game.gameCases", g.gameCases ?? []],
        ] as [string, { id: string }[]][])
      : []),
  ];
  for (const [name, list] of lists) {
    const seen = new Set<string>();
    for (const { id } of list) {
      if (seen.has(id)) problems.push(`${name}: the id "${id}" is used twice`);
      seen.add(id);
    }
  }
  // Created sections: unique ids and addresses, not those of built-in pages; `sectionOrder` names existing ones.
  for (const [name, p] of [
    ["", c],
    ["game.", g],
  ] as const) {
    if (!p) continue;
    const secs = p.customSections ?? [];
    const ids = new Set<string>();
    const slugs = new Set<string>();
    for (const x of secs) {
      if (ids.has(x.id)) problems.push(`${name}customSections: the id "${x.id}" is used twice`);
      ids.add(x.id);
      const slug = x.slug || x.id;
      if (x.slug && RESERVED_SLUGS.has(x.slug)) problems.push(`${name}customSections.${x.id}.slug: "${x.slug}" is the address of a built-in page`);
      if (slugs.has(slug)) problems.push(`${name}customSections.${x.id}.slug: "${slug}" is already the address of another section`);
      slugs.add(slug);
      const items = new Set<string>();
      const cats = new Set((x.categories ?? []).map((k) => k.id));
      if (cats.size !== (x.categories ?? []).length) problems.push(`${name}customSections.${x.id}.categories: an id is used twice`);
      for (const it of x.items) {
        if (items.has(it.id)) problems.push(`${name}customSections.${x.id}.items: the id "${it.id}" is used twice`);
        items.add(it.id);
        if (it.category && !cats.has(it.category)) {
          problems.push(`${name}customSections.${x.id}.items.${it.id}.category: "${it.category}" is not one of its categories (${[...cats].join(", ") || "none yet"})`);
        }
      }
    }
    for (const key of p.sectionOrder ?? []) {
      if (key.startsWith("custom:") && !ids.has(key.slice(7))) {
        problems.push(`${name}sectionOrder: "${key}" names no section of ${name}customSections`);
      }
    }
  }

  // Pages of games and cases: their addresses must differ.
  for (const [name, list] of [
    ["game.games", g?.games ?? []],
    ["game.gameCases", g?.gameCases ?? []],
  ] as const) {
    const seen = new Set<string>();
    for (const x of list) {
      const s = x.slug || x.id;
      if (seen.has(s)) problems.push(`${name}.${x.id}.slug: "${s}" is already the address of another page`);
      seen.add(s);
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
  if (g) {
    refs("game.publications.items", g.publications.items, "category", g.publications.categories, "game.publications.categories ids");
    refs("game.certificates.items", g.certificates.items, "theme", g.certificates.themes, "game.certificates.themes ids");
    const gameIds = new Set((g.games ?? []).map((x) => x.id));
    const caseIds = new Set((g.gameCases ?? []).map((x) => x.id));
    for (const x of g.gameCases ?? []) {
      if (x.game && !gameIds.has(x.game)) problems.push(`game.gameCases.${x.id}.game: "${x.game}" is not a game id (or "")`);
    }
    for (const x of g.games ?? []) {
      for (const id of x.cases) if (!caseIds.has(id)) problems.push(`game.games.${x.id}.cases: "${id}" is not a game case id`);
    }
  }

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
