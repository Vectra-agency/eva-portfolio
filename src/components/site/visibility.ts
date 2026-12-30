import { t } from "@/lib/i18n";
import { certificateFor, downloadFor, hasCertificateFile, hasDownloadFile, sectionOrder } from "@/lib/content";
import type { Content, Locale, SectionId } from "@/lib/types";

/** Whether a section has anything to show to visitors (empty sections are hidden automatically). */
export function sectionHasContent(c: Content, id: SectionId, locale: Locale): boolean {
  switch (id) {
    case "experience":
      return c.experience.some((x) => t(x.org, locale) || t(x.role, locale));
    case "publications":
      return c.publications.items.some((p) => t(p.title, locale));
    case "cases":
      return (c.cases ?? []).some((x) => t(x.title, locale));
    case "education":
      return (
        c.education.some((e) => t(e.title, locale)) ||
        c.certificates.items.some((x) => x.featured && hasCertificateFile(certificateFor(x, locale)))
      );
    case "achievements":
      return c.achievements.some((a) => t(a.title, locale));
    case "awards":
      return (c.awards ?? []).some((a) => t(a.title, locale));
    case "recommendations":
      return c.recommendations.some((r) => t(r.title, locale));
    case "contacts":
      return c.contacts.some((x) => x.value.trim());
    case "downloads":
      return c.downloads.some((d) =>
        d.kind === "certificates-zip"
          ? c.certificates.items.some((x) => hasCertificateFile(certificateFor(x, locale)))
          : hasDownloadFile(downloadFor(d, locale)),
      );
  }
}

export function isSectionVisible(c: Content, id: SectionId, locale: Locale): boolean {
  return !c.sections[id]?.hidden && sectionHasContent(c, id, locale);
}

/**
 * The home page's sections in their order, numbered as on the page: 01 is the first screen, and
 * sections hidden from visitors get "—" and don't take a number.
 */
export function numberedSections(c: Content, locale: Locale): { id: SectionId; number: string; visible: boolean }[] {
  let n = 1;
  return sectionOrder(c).map((id) => {
    const visible = isSectionVisible(c, id, locale);
    return { id, number: visible ? String(++n).padStart(2, "0") : "—", visible };
  });
}
