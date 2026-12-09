import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LOCALES, isLocale, t } from "@/lib/i18n";
import { isArchiveSection } from "@/lib/content";
import { ARCHIVE_SECTIONS, type Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { SiteProvider } from "@/components/site/SiteContext";
import { ArchivePage } from "@/components/site/Pages";

/*
 * Links to these pages are plain links (a full page load), so the page needn't render instantly on a
 * client-side navigation: without this, `archive` (not a root param) read outside <Suspense> is flagged in dev.
 */
export const instant = false;

/** A section's own page with all its items: /ru/experience, /ru/publications, /ru/achievements… */
export function generateStaticParams() {
  return ARCHIVE_SECTIONS.map((archive) => ({ archive }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/[archive]">): Promise<Metadata> {
  const { locale, archive } = await params;
  if (!isLocale(locale) || !isArchiveSection(archive)) return {};
  const c = await getSiteContent();
  const title = t(c.ui[`${archive}Title`], locale) || t(c.sections[archive].title, locale);
  return {
    title: `${title} — ${t(c.hero.name, locale)}`,
    description: t(c.ui[`${archive}Intro`], locale) || undefined,
    alternates: {
      canonical: `/${locale}/${archive}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/${archive}`])),
    },
  };
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/[archive]">) {
  const { locale, design, archive } = await params;
  const resolved = await pageDesign(design);
  if (!resolved || !isArchiveSection(archive)) notFound();
  const content = await getSiteContent();
  // A section hidden in the editor has no page either.
  if (content.sections[archive]?.hidden) notFound();
  return (
    <SiteProvider
      content={content}
      locale={locale as Locale}
      page={archive}
      design={resolved.design}
      urlDesign={resolved.named}
    >
      <ArchivePage section={archive} />
    </SiteProvider>
  );
}
