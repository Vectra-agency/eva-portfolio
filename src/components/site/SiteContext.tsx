"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { designOf, sitePath, type SitePage } from "@/lib/content";
import type { Content, Design, Locale, Path } from "@/lib/types";

export type Page = SitePage;
export type UploadKind = "photo" | "covers" | "certificates" | "files";

export type FieldSpec =
  | { type: "text"; key: string; label: string; placeholder?: string; hint?: string }
  | { type: "month"; key: string; label: string }
  | { type: "select"; key: string; label: string; options: { value: string; label: string }[] }
  | { type: "checkbox"; key: string; label: string }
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
  upload(file: File, kind: UploadKind): Promise<string>;
  openSettings(spec: SettingsSpec): void;
  setLocale(locale: Locale): void;
  goto(page: Page, hash?: string): void;
  notify(text: string, kind?: "info" | "error"): void;
}

interface SiteContextValue {
  content: Content;
  locale: Locale;
  page: Page;
  /** The design this page is rendered in. */
  design: Design;
  /** The design written in the URL (/ru/studio), null on /ru: links keep it so visitors stay on it. */
  urlDesign: Design | null;
  edit: EditApi | null;
  /** Resolves an uploaded file path to a URL the browser can load. */
  asset(path: string | null | undefined): string;
  href(page: Page, locale?: Locale, design?: Design | null): string;
}

const Ctx = createContext<SiteContextValue | null>(null);

export function useSite(): SiteContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSite outside SiteProvider");
  return v;
}

export const pageHref = sitePath;

export function SiteProvider({
  content,
  locale,
  page,
  design,
  urlDesign = null,
  edit = null,
  asset,
  children,
}: {
  content: Content;
  locale: Locale;
  page: Page;
  design?: Design;
  urlDesign?: Design | null;
  edit?: EditApi | null;
  asset?: (path: string | null | undefined) => string;
  children: ReactNode;
}) {
  const value = useMemo<SiteContextValue>(
    () => ({
      content,
      locale,
      page,
      design: design ?? designOf(content),
      urlDesign,
      edit,
      asset: asset ?? ((p) => p ?? ""),
      href: (target, l = locale, d = urlDesign) => sitePath(target, l, d),
    }),
    [content, locale, page, design, urlDesign, edit, asset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
