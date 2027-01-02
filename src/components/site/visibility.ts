import { t } from "@/lib/i18n";
import { certificateFor, customIdOf, downloadFor, hasCertificateFile, hasDownloadFile, isLive, sectionOrder } from "@/lib/content";
import type { Content, CustomSection, Locale, SectionId, SectionKey } from "@/lib/types";

/** The certificates visitors see (drafts and ones without a picture or a PDF aren't shown). */
export function visibleCertificates(c: Content, locale: Locale) {
  return c.certificates.items.filter((x) => isLive(x) && hasCertificateFile(certificateFor(x, locale)));
}

/** Whether a section has anything to show to visitors (empty sections are hidden automatically). */
export function sectionHasContent(c: Content, id: SectionId, locale: Locale): boolean {
  const game = c.portfolio === "game";
  switch (id) {
    case "about":
      return !!(c.about && (t(c.about.bio, locale) || t(c.about.skills, locale) || t(c.about.tools, locale)));
    case "experience":
      return c.experience.some((x) => isLive(x) && (t(x.org, locale) || t(x.role, locale)));
    case "games":
      return (c.games ?? []).some((x) => isLive(x) && t(x.title, locale));
    case "publications":
      return c.publications.items.some((p) => isLive(p) && t(p.title, locale));
    case "cases":
      return game
        ? (c.gameCases ?? []).some((x) => isLive(x) && t(x.title, locale))
        : (c.cases ?? []).some((x) => isLive(x) && t(x.title, locale));
    case "education":
      return (
        c.education.some((e) => isLive(e) && t(e.title, locale)) ||
        // In the journalism portfolio the chosen certificates are part of this section.
        (!game && visibleCertificates(c, locale).some((x) => x.featured))
      );
    case "certificates":
      return visibleCertificates(c, locale).length > 0;
    case "achievements":
      return (c.achievements ?? []).some((a) => isLive(a) && t(a.title, locale));
    case "awards":
      return (c.awards ?? []).some((a) => isLive(a) && t(a.title, locale));
    case "recommendations":
      return (c.recommendations ?? []).some((r) => isLive(r) && t(r.title, locale));
    case "contacts":
      return c.contacts.some((x) => isLive(x) && x.value.trim());
    case "downloads":
      return c.downloads.some(
        (d) =>
          isLive(d) &&
          (d.kind === "certificates-zip"
            ? visibleCertificates(c, locale).length > 0
            : hasDownloadFile(downloadFor(d, locale))),
      );
  }
}

/** A section the owner created, by its key or id, with its place in `customSections`. */
export function customSectionOf(c: Content, key: string): { section: CustomSection; index: number } | null {
  const id = customIdOf(key) ?? key;
  const index = (c.customSections ?? []).findIndex((x) => x.id === id);
  return index < 0 ? null : { section: c.customSections![index], index };
}

/** Whether a created section has a card for visitors (with no card it is hidden, and has no page). */
export function customHasContent(section: CustomSection, locale: Locale): boolean {
  return section.items.some((x) => isLive(x) && t(x.title, locale));
}

export function isSectionVisible(c: Content, key: SectionKey, locale: Locale): boolean {
  if (customIdOf(key)) {
    const found = customSectionOf(c, key);
    return !!found && !found.section.hidden && customHasContent(found.section, locale);
  }
  const id = key as SectionId;
  return !c.sections[id]?.hidden && sectionHasContent(c, id, locale);
}

/**
 * The home page's sections in their order, numbered as on the page: 01 is the first screen, and
 * sections hidden from visitors get "—" and don't take a number.
 */
export function numberedSections(c: Content, locale: Locale): { id: SectionKey; number: string; visible: boolean }[] {
  let n = 1;
  return sectionOrder(c).map((id) => {
    const visible = isSectionVisible(c, id, locale);
    return { id, number: visible ? String(++n).padStart(2, "0") : "—", visible };
  });
}
