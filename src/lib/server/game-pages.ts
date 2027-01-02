import "server-only";
import { t } from "@/lib/i18n";
import { isLive, slugOf } from "@/lib/content";
import { portfolioView } from "@/lib/portfolio";
import type { Content, Locale } from "@/lib/types";
import { getSiteContent } from "./site-content";

/** The game portfolio's view of the content (lib/portfolio.ts). */
export async function getGameContent(): Promise<Content> {
  return portfolioView(await getSiteContent(), "game");
}

/**
 * A game or a game case by the slug of its address. Drafts have no page for visitors. An address made
 * from the id still opens after a slug is given, so links sent earlier keep working.
 */
export function findBySlug<X extends { id: string; slug?: string; draft?: boolean }>(list: X[] | undefined, slug: string): X | undefined {
  const live = (list ?? []).filter(isLive);
  return live.find((x) => slugOf(x) === slug) ?? live.find((x) => x.id === slug);
}

/** Slugs to prerender; Cache Components needs at least one, so an empty list gets a placeholder (a 404). */
export function slugParams(list: { id: string; slug?: string; draft?: boolean }[] | undefined) {
  const slugs = (list ?? []).filter(isLive).map((x) => ({ slug: slugOf(x) }));
  return slugs.length ? slugs : [{ slug: "-" }];
}

/** "Game title — Eva Rovenskaia". */
export const titled = (c: Content, locale: Locale, title: string) =>
  [title, t(c.hero.name, locale)].filter(Boolean).join(" — ");
