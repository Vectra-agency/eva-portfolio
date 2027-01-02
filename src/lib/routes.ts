import { isLive, sectionSlug, slugOf } from "./content";
import type { Content } from "./types";

/**
 * The page addresses that exist besides the built-in ones, from the content: those of the created
 * sections of each portfolio and of the games and game cases visitors can open (not drafts). The proxy
 * sends anything else straight to the 404 page.
 */
export function contentSlugs(content: Content) {
  const custom = (list: Content["customSections"]) => new Set((list ?? []).map((x) => sectionSlug(x, list)));
  // A page opens by its slug and, so that earlier links keep working, by its id.
  const pages = (list: { id: string; slug?: string; draft?: boolean }[] | undefined) =>
    new Set((list ?? []).filter(isLive).flatMap((x) => [slugOf(x), x.id]));
  return {
    mainCustom: custom(content.customSections),
    gameCustom: custom(content.game?.customSections),
    games: pages(content.game?.games),
    cases: pages(content.game?.gameCases),
  };
}
