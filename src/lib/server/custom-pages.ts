import "server-only";
import { t } from "@/lib/i18n";
import { sectionSlug } from "@/lib/content";
import type { Content, CustomSection, Locale } from "@/lib/types";
import { customHasContent } from "@/components/site/visibility";

/** The addresses of a portfolio's created sections, for prerendering their pages. */
export const customSlugs = (c: Content) => (c.customSections ?? []).map((x) => sectionSlug(x, c.customSections));

/**
 * The created section a page address names. Visitors get no page for a hidden section, or one with no
 * card for them yet.
 */
export function findCustom(c: Content, slug: string, locale: Locale): CustomSection | undefined {
  const section = (c.customSections ?? []).find((x) => sectionSlug(x, c.customSections) === slug);
  return section && !section.hidden && customHasContent(section, locale) ? section : undefined;
}

export const customTitle = (s: CustomSection, locale: Locale) => t(s.pageTitle, locale) || t(s.title, locale);
