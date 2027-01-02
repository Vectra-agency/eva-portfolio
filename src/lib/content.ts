import { fallbackOrder } from "./i18n";
import {
  ARCHIVE_SECTIONS,
  DEFAULT_DESIGN,
  DESIGNS,
  GAME_ARCHIVE_SECTIONS,
  GAME_SECTION_IDS,
  type ArchiveSection,
  type GameArchiveSection,
  type MainArchiveSection,
  type Portfolio,
  type Certificate,
  type CertificateVersion,
  type Content,
  type Design,
  type DownloadItem,
  type DownloadVersion,
  type Locale,
  type Path,
  type Publication,
  type SectionId,
  SECTION_IDS,
} from "./types";

export function isDesign(value: unknown): value is Design {
  return (DESIGNS as readonly unknown[]).includes(value);
}

export function designOf(content: Pick<Content, "design">): Design {
  return isDesign(content.design) ? content.design : DEFAULT_DESIGN;
}

/** Designs shown in the visitors' switch, in a fixed order. */
export function switchDesigns(content: Pick<Content, "designSwitch">): Design[] {
  return DESIGNS.filter((d) => content.designSwitch?.[d]);
}

/*
 * URLs: /ru and /ru/certificates use the design chosen in the editor;
 * /ru/studio and /ru/studio/certificates always show that design.
 * Internally the first pair lives at /ru/_ (the proxy rewrites it), so every page has a design segment.
 */
export const DEFAULT_DESIGN_SEGMENT = "_";

/** The design named by a URL segment: null for the default one, undefined if the segment is not a design. */
export function designFromSegment(segment: string): Design | null | undefined {
  if (segment === DEFAULT_DESIGN_SEGMENT) return null;
  return isDesign(segment) ? segment : undefined;
}

/** Pages of the site: the home page and the archives it links to (a section's own page lists all its items). */
export const SITE_PAGES = ["home", "certificates", ...ARCHIVE_SECTIONS] as const;
/** The same in the game portfolio, under /ru/gamedev. */
export const GAME_PAGES = ["home", "certificates", ...GAME_ARCHIVE_SECTIONS] as const;
/** The game portfolio's address segment: /ru/gamedev, /ru/studio/gamedev. */
export const GAME_SEGMENT = "gamedev";

/**
 * A page of either portfolio: the home page, a section's own page, or a page of one game or game case
 * (`game:{id}`, `case:{id}`; their address uses the slug).
 */
export type SitePage = "home" | "certificates" | ArchiveSection | `game:${string}` | `case:${string}`;

export function isArchiveSection(value: unknown): value is MainArchiveSection {
  return (ARCHIVE_SECTIONS as readonly unknown[]).includes(value);
}

export function isGameArchiveSection(value: unknown): value is GameArchiveSection {
  return (GAME_ARCHIVE_SECTIONS as readonly unknown[]).includes(value);
}

/** The sections a portfolio has, in their default order. */
export function sectionIds(content: Pick<Content, "portfolio">): readonly SectionId[] {
  return content.portfolio === "game" ? GAME_SECTION_IDS : SECTION_IDS;
}

/**
 * The sections of the home page in the order the editor set. Unknown and repeated ids are dropped.
 * The saved sections take the places they have in SECTION_IDS, in the saved order; a section missing
 * from it (e.g. one added to the site later) keeps its default place.
 */
export function sectionOrder(content: Pick<Content, "sectionOrder" | "portfolio">): SectionId[] {
  const ids = sectionIds(content);
  const saved: SectionId[] = [];
  for (const id of content.sectionOrder ?? []) {
    if (ids.includes(id) && !saved.includes(id)) saved.push(id);
  }
  let next = 0;
  return ids.map((id) => (saved.includes(id) ? saved[next++] : id));
}

/** Whether an item is shown on the home page too: only `featured: false` takes it off. */
export const onHome = (item: { featured?: boolean }) => item.featured !== false;

/** Whether visitors see an item at all: drafts are only in the editor. */
export const isLive = (item: { draft?: boolean }) => item.draft !== true;

/** The address segment of a game or a game case's page. */
export const slugOf = (item: { id: string; slug?: string }) => item.slug?.trim() || item.id;

/** The game or case a `game:{id}` / `case:{id}` page shows. */
export function detailOf(page: string): { kind: "game" | "case"; id: string } | null {
  const m = /^(game|case):(.+)$/.exec(page);
  return m ? { kind: m[1] as "game" | "case", id: m[2] } : null;
}

/**
 * Public URL of a page; `design` null means "whatever design the editor picked". The pages of games
 * and game cases need `content` (the game portfolio's) for their slugs.
 */
export function sitePath(
  page: SitePage,
  locale: Locale,
  design: Design | null = null,
  portfolio: Portfolio = "main",
  content?: Pick<Content, "games" | "gameCases">,
): string {
  const root = `/${locale}${design ? `/${design}` : ""}${portfolio === "game" ? `/${GAME_SEGMENT}` : ""}`;
  if (page === "home") return root;
  const detail = detailOf(page);
  if (detail) {
    const list: { id: string; slug?: string }[] = (detail.kind === "game" ? content?.games : content?.gameCases) ?? [];
    const item = list.find((x) => x.id === detail.id);
    return `${root}/${detail.kind === "game" ? "games" : "cases"}/${item ? slugOf(item) : detail.id}`;
  }
  return `${root}/${page}`;
}

/* ─────────── Files with a version per language (certificates, downloads) ─────────── */

/**
 * What a visitor in `locale` gets: the version in their language, else the main one,
 * else the version in the nearest other language. `lang` is the language of the version
 * used, null for the main one.
 */
function pickVersion<V>(
  main: V,
  versions: Partial<Record<Locale, V>> | undefined,
  locale: Locale,
  has: (v: V) => boolean,
): V & { lang: Locale | null } {
  const own = versions?.[locale];
  if (own && has(own)) return { ...own, lang: locale };
  if (has(main) || !versions) return { ...main, lang: null };
  for (const l of fallbackOrder(locale).slice(1)) {
    const v = versions[l];
    if (v && has(v)) return { ...v, lang: l };
  }
  return { ...main, lang: null };
}

export const hasCertificateFile = (v: CertificateVersion | undefined) => !!(v && (v.image || v.file));
export const hasDownloadFile = (v: DownloadVersion | undefined) => !!(v && (v.file || v.url.trim()));

/** The picture (and PDF) of a certificate a visitor in `locale` sees. */
export function certificateFor(cert: Certificate, locale: Locale) {
  const v = pickVersion<CertificateVersion>(
    { image: cert.image, file: cert.file ?? null },
    cert.versions,
    locale,
    hasCertificateFile,
  );
  return { image: v.image, file: v.file ?? null, lang: v.lang };
}

/** The file (or link) of a download a visitor in `locale` gets. */
export function downloadFor(item: DownloadItem, locale: Locale) {
  const v = pickVersion<DownloadVersion>({ file: item.file, url: item.url }, item.versions, locale, hasDownloadFile);
  return { file: v.file, url: v.url.trim(), lang: v.lang };
}

export const hasCover = (v: { cover: string | null } | undefined) => !!v?.cover;

/** The cover of a publication (or a case study) a visitor in `locale` sees. */
export function coverFor(p: Pick<Publication, "cover" | "versions">, locale: Locale) {
  const v = pickVersion({ cover: p.cover }, p.versions, locale, hasCover);
  return { cover: v.cover, lang: v.lang };
}

/** Reads a nested value by path, e.g. ["experience", 0, "role"]. */
export function getAt<T = unknown>(obj: unknown, path: Path): T {
  let cur: unknown = obj;
  for (const key of path) {
    if (cur == null) return undefined as T;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  return cur as T;
}

/** Returns a copy of `obj` with the value at `path` replaced (structural sharing). */
export function setAt<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [key, ...rest] = path;
  const base = (obj ?? (typeof key === "number" ? [] : {})) as Record<string | number, unknown>;
  const copy = (Array.isArray(base) ? [...base] : { ...base }) as Record<string | number, unknown>;
  copy[key] = setAt(base[key], rest, value);
  return copy as T;
}

/** This month as YYYY-MM: the date of an update. */
export const thisMonth = () => new Date().toISOString().slice(0, 7);

/**
 * Each published edit moves the "updated" date to this month, unless the edit set the date itself
 * (a correction by hand) or the date was removed (then it stays hidden until set again). Each
 * portfolio has its own date, moved by the edits of that portfolio only.
 */
export function stampUpdated<C extends Pick<Content, "updated" | "game">>(next: C, before: Pick<Content, "updated" | "game">): C {
  const month = thisMonth();
  const stamp = <X extends { updated?: string }>(n: X, b: X | undefined, changed: boolean): X =>
    !changed || !b?.updated || n.updated !== b.updated || n.updated === month ? n : { ...n, updated: month };
  const without = (c: Pick<Content, "updated" | "game">) => JSON.stringify({ ...c, game: undefined, updated: undefined });
  let out: C = stamp(next, before as C, without(next) !== without(before));
  if (next.game) {
    const game = stamp(next.game, before.game, JSON.stringify(next.game) !== JSON.stringify(before.game));
    if (game !== next.game) out = { ...out, game } as C;
  }
  return out;
}

export function uid(prefix = "id"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Every "/uploads/..." path the content refers to. */
export function collectUploads(content: Content): Set<string> {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      if (v.startsWith("/uploads/")) found.add(v);
    } else if (Array.isArray(v)) {
      v.forEach(walk);
    } else if (v && typeof v === "object") {
      Object.values(v).forEach(walk);
    }
  };
  walk(content);
  return found;
}

/** Cheap structural check before accepting content from the admin panel. */
export function looksLikeContent(value: unknown): value is Content {
  if (!value || typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.hero === "object" &&
    typeof c.sections === "object" &&
    Array.isArray(c.experience) &&
    typeof c.publications === "object" &&
    Array.isArray(c.education) &&
    typeof c.certificates === "object" &&
    Array.isArray(c.achievements) &&
    Array.isArray(c.recommendations) &&
    Array.isArray(c.contacts) &&
    Array.isArray(c.downloads) &&
    typeof c.ui === "object"
  );
}

/** "Interviewing · Field Reporting" → ["Interviewing", "Field Reporting"]: tags typed in one line. */
export function splitTags(line: string): string[] {
  return line
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function contactHref(type: string, value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (type === "email") return v.startsWith("mailto:") ? v : `mailto:${v}`;
  if (type === "phone") return v.startsWith("tel:") ? v : `tel:${v.replace(/[^\d+]/g, "")}`;
  if (/^https?:\/\//i.test(v) || v.startsWith("/")) return v;
  return `https://${v}`;
}

/** "https://www.linkedin.com/in/example/" → "linkedin.com/in/example" */
export function prettyValue(type: string, value: string): string {
  const v = value.trim();
  if (type === "email" || type === "phone") return v.replace(/^(mailto|tel):/, "");
  return v.replace(/^https?:\/\//i, "").replace(/^www\./, "").replace(/\/$/, "");
}
