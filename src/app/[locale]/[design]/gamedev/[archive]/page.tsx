import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, t } from "@/lib/i18n";
import { isGameArchiveSection } from "@/lib/content";
import { GAME_ARCHIVE_SECTIONS, type Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { getGameContent, titled } from "@/lib/server/game-pages";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { ArchivePage } from "@/components/site/Pages";

export const instant = false;

/** A section's own page in the game portfolio: /ru/gamedev/games, /ru/gamedev/cases… */
export function generateStaticParams() {
  return GAME_ARCHIVE_SECTIONS.map((archive) => ({ archive }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/gamedev/[archive]">): Promise<Metadata> {
  const { locale, archive } = await params;
  if (!isLocale(locale) || !isGameArchiveSection(archive)) return {};
  const c = await getGameContent();
  const title = t(c.ui[`${archive}Title`], locale) || t(c.sections[archive]?.title, locale);
  return pageMetadata(c, locale, `/${archive}`, {
    title: titled(c, locale, title),
    description: t(c.ui[`${archive}Intro`], locale) || t(c.meta.description, locale),
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/gamedev/[archive]">) {
  const { locale, design, archive } = await params;
  const resolved = await pageDesign(design);
  if (!resolved || !isGameArchiveSection(archive)) notFound();
  const content = await getSiteContent();
  if (content.game?.sections[archive]?.hidden) notFound();
  return (
    <SiteProvider content={content} portfolio="game" locale={locale as Locale} page={archive} design={resolved.design} urlDesign={resolved.named}>
      <ArchivePage section={archive} />
    </SiteProvider>
  );
}
