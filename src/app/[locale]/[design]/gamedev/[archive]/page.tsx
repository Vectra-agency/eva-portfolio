import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, t } from "@/lib/i18n";
import { isGameArchiveSection } from "@/lib/content";
import { GAME_ARCHIVE_SECTIONS, type Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { getGameContent, titled } from "@/lib/server/game-pages";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { ArchivePage, CustomArchivePage } from "@/components/site/Pages";
import { customSlugs, customTitle, findCustom } from "@/lib/server/custom-pages";

export const instant = false;

/** A section's own page in the game portfolio: /ru/gamedev/games, /ru/gamedev/cases…, /ru/gamedev/{slug}. */
export async function generateStaticParams() {
  return [...GAME_ARCHIVE_SECTIONS, ...customSlugs(await getGameContent())].map((archive) => ({ archive }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/gamedev/[archive]">): Promise<Metadata> {
  const { locale, archive } = await params;
  if (!isLocale(locale)) return {};
  const c = await getGameContent();
  if (!isGameArchiveSection(archive)) {
    const custom = findCustom(c, archive, locale);
    if (!custom) return {};
    return pageMetadata(c, locale, `/${archive}`, {
      title: titled(c, locale, customTitle(custom, locale)),
      description: t(custom.intro, locale) || t(c.meta.description, locale),
    });
  }
  const title = t(c.ui[`${archive}Title`], locale) || t(c.sections[archive]?.title, locale);
  return pageMetadata(c, locale, `/${archive}`, {
    title: titled(c, locale, title),
    description: t(c.ui[`${archive}Intro`], locale) || t(c.meta.description, locale),
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/gamedev/[archive]">) {
  const { locale, design, archive } = await params;
  const resolved = await pageDesign(design);
  if (!resolved || !isLocale(locale)) notFound();
  const content = await getSiteContent();
  if (!isGameArchiveSection(archive)) {
    const custom = findCustom(await getGameContent(), archive, locale);
    if (!custom) notFound();
    return (
      <SiteProvider content={content} portfolio="game" locale={locale} page={`custom:${custom.id}`} design={resolved.design} urlDesign={resolved.named}>
        <CustomArchivePage id={custom.id} />
      </SiteProvider>
    );
  }
  if (content.game?.sections[archive]?.hidden) notFound();
  return (
    <SiteProvider content={content} portfolio="game" locale={locale as Locale} page={archive} design={resolved.design} urlDesign={resolved.named}>
      <ArchivePage section={archive} />
    </SiteProvider>
  );
}
