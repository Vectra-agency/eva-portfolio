import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { findBySlug, getGameContent, slugParams, titled } from "@/lib/server/game-pages";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { GamePage } from "@/components/site/Pages";

export const instant = false;

/** The page of one game: /ru/gamedev/games/{slug}. */
export async function generateStaticParams() {
  return slugParams((await getGameContent()).games);
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/gamedev/games/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const c = await getGameContent();
  const item = findBySlug(c.games, slug);
  if (!item) return {};
  return pageMetadata(c, locale, `/games/${slug}`, {
    title: titled(c, locale, t(item.title, locale)),
    description: t(item.summary, locale) || t(c.meta.description, locale),
    picture: item.cover,
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/gamedev/games/[slug]">) {
  const { locale, design, slug } = await params;
  const resolved = await pageDesign(design);
  if (!resolved) notFound();
  const content = await getSiteContent();
  const item = findBySlug((await getGameContent()).games, slug);
  if (!item) notFound();
  return (
    <SiteProvider
      content={content}
      portfolio="game"
      locale={locale as Locale}
      page={`game:${item.id}`}
      design={resolved.design}
      urlDesign={resolved.named}
    >
      <GamePage id={item.id} />
    </SiteProvider>
  );
}
