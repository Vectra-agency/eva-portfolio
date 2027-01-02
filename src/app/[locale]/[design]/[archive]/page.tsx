import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, t } from "@/lib/i18n";
import { isArchiveSection } from "@/lib/content";
import { ARCHIVE_SECTIONS, type Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { ArchivePage, CustomArchivePage } from "@/components/site/Pages";
import { customSlugs, customTitle, findCustom } from "@/lib/server/custom-pages";

/*
 * Links to these pages are plain links (a full page load), so the page needn't render instantly on a
 * client-side navigation: without this, `archive` (not a root param) read outside <Suspense> is flagged in dev.
 */
export const instant = false;

/**
 * A section's own page with all its items: /ru/experience, /ru/publications, /ru/achievements…, and
 * those of the sections the owner created (/ru/{slug}).
 */
export async function generateStaticParams() {
  return [...ARCHIVE_SECTIONS, ...customSlugs(await getSiteContent())].map((archive) => ({ archive }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/[archive]">): Promise<Metadata> {
  const { locale, archive } = await params;
  if (!isLocale(locale)) return {};
  const c = await getSiteContent();
  if (!isArchiveSection(archive)) {
    const custom = findCustom(c, archive, locale);
    if (!custom) return {};
    return pageMetadata(c, locale, `/${archive}`, {
      title: `${customTitle(custom, locale)} — ${t(c.hero.name, locale)}`,
      description: t(custom.intro, locale) || t(c.meta.description, locale),
    });
  }
  const title = t(c.ui[`${archive}Title`], locale) || t(c.sections[archive]?.title, locale);
  return pageMetadata(c, locale, `/${archive}`, {
    title: `${title} — ${t(c.hero.name, locale)}`,
    description: t(c.ui[`${archive}Intro`], locale) || t(c.meta.description, locale),
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/[archive]">) {
  const { locale, design, archive } = await params;
  const resolved = await pageDesign(design);
  if (!resolved || !isLocale(locale)) notFound();
  const content = await getSiteContent();
  if (!isArchiveSection(archive)) {
    const custom = findCustom(content, archive, locale);
    if (!custom) notFound();
    return (
      <SiteProvider
        content={content}
        locale={locale}
        page={`custom:${custom.id}`}
        design={resolved.design}
        urlDesign={resolved.named}
      >
        <CustomArchivePage id={custom.id} />
      </SiteProvider>
    );
  }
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
