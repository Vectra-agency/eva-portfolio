"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { designOf, sitePath, type SitePage } from "@/lib/content";
import { portfolioView, scopePath } from "@/lib/portfolio";
import type { Content, Design, Locale, Path, Portfolio } from "@/lib/types";

export type Page = SitePage;
/** `media`: videos (MP4, WebM), which may be large and go up in parts. */
export type UploadKind = "photo" | "covers" | "certificates" | "files" | "media";

export type FieldSpec =
  | { type: "text"; key: string; label: string; placeholder?: string; hint?: string }
  | { type: "month"; key: string; label: string }
  | { type: "select"; key: string; label: string; options: { value: string; label: string }[] }
  | { type: "checkbox"; key: string; label: string }
  /** A text in every language at once (RU, EN, KO), e.g. the name of a tab. */
  | { type: "l10n"; key: string; label: string; placeholder?: string; hint?: string }
  /** Several values out of a list (the ids of related cases). */
  | { type: "multi"; key: string; label: string; options: { value: string; label: string }[]; hint?: string }
  /** `pdf`: a certificate, which may also be a PDF (its first page becomes the picture). */
  | { type: "image"; key: string; label: string; kind: UploadKind; pdf?: boolean; hint?: string }
  | { type: "file"; key: string; label: string; hint?: string }
  /** Own versions per language (`versions` of a certificate, a download or a publication's cover). */
  | { type: "versions"; key: string; label: string; of: "certificate" | "download" | "cover"; hint?: string }
  | { type: "links"; key: string; label: string }
  /** A file per language (`files` of a publication or a case: the article as DOCX or PDF). */
  | { type: "localeFiles"; key: string; label: string; hint?: string }
  | { type: "note"; key: string; label?: string; text: string; code?: string[] };

export interface SettingsSpec {
  title: string;
  path: Path;
  fields: (content: Content) => FieldSpec[];
}

/** Only present inside the admin panel. */
export interface EditApi {
  update(path: Path, value: unknown): void;
  /** Sets the text for the language currently being edited. */
  setText(path: Path, value: string): void;
  listAdd(path: Path, item: unknown, index?: number): void;
  listRemove(path: Path, index: number, confirmText?: string): void;
  /** Moves the item at `from` to position `to` (the others keep their order). */
  listMove(path: Path, from: number, to: number): void;
  /** Uploads a file; `onProgress` (0–1) follows a large one that goes up in parts. */
  upload(file: File, kind: UploadKind, onProgress?: (share: number) => void): Promise<string>;
  openSettings(spec: SettingsSpec): void;
  setLocale(locale: Locale): void;
  /** Opens a page of the editor; `portfolio` switches to the other portfolio. */
  goto(page: Page, hash?: string, portfolio?: Portfolio): void;
  notify(text: string, kind?: "info" | "error"): void;
}

interface SiteContextValue {
  /** The content of this page's portfolio (see lib/portfolio.ts). */
  content: Content;
  /** The whole content, both portfolios. */
  root: Content;
  portfolio: Portfolio;
  locale: Locale;
  page: Page;
  /** The design this page is rendered in. */
  design: Design;
  /** The design written in the URL (/ru/studio), null on /ru: links keep it so visitors stay on it. */
  urlDesign: Design | null;
  edit: EditApi | null;
  /** Resolves an uploaded file path to a URL the browser can load. */
  asset(path: string | null | undefined): string;
  href(page: Page, locale?: Locale, design?: Design | null, portfolio?: Portfolio): string;
}

const Ctx = createContext<SiteContextValue | null>(null);

export function useSite(): SiteContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSite outside SiteProvider");
  return v;
}

export const pageHref = sitePath;

/** The editor's operations on a page of `portfolio`: paths are relative to its content (scopePath). */
function scoped(edit: EditApi, portfolio: Portfolio): EditApi {
  if (portfolio === "main") return edit;
  const at = (path: Path) => scopePath(path, portfolio);
  return {
    ...edit,
    update: (path, value) => edit.update(at(path), value),
    setText: (path, value) => edit.setText(at(path), value),
    listAdd: (path, item, index) => edit.listAdd(at(path), item, index),
    listRemove: (path, index, confirmText) => edit.listRemove(at(path), index, confirmText),
    listMove: (path, from, to) => edit.listMove(at(path), from, to),
  };
}

export function SiteProvider({
  content: root,
  portfolio = "main",
  locale,
  page,
  design,
  urlDesign = null,
  edit = null,
  asset,
  children,
}: {
  /** The whole content. */
  content: Content;
  portfolio?: Portfolio;
  locale: Locale;
  page: Page;
  design?: Design;
  urlDesign?: Design | null;
  edit?: EditApi | null;
  asset?: (path: string | null | undefined) => string;
  children: ReactNode;
}) {
  const content = useMemo(() => portfolioView(root, portfolio), [root, portfolio]);
  const scopedEdit = useMemo(() => (edit ? scoped(edit, portfolio) : null), [edit, portfolio]);
  const value = useMemo<SiteContextValue>(
    () => ({
      content,
      root,
      portfolio,
      locale,
      page,
      design: design ?? designOf(root),
      urlDesign,
      edit: scopedEdit,
      asset: asset ?? ((p) => p ?? ""),
      href: (target, l = locale, d = urlDesign, p = portfolio) =>
        sitePath(target, l, d, p, p === portfolio ? content : portfolioView(root, p)),
    }),
    [content, root, portfolio, locale, page, design, urlDesign, scopedEdit, asset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
