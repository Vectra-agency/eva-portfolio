import { SHARED_KEYS, type Content, type GameContent, type Path, type Portfolio } from "./types";

/*
 * The game portfolio lives in content.game. The pages and the editor work with a "view" of it shaped
 * like the whole content (hero, sections, experience…), so every section renders and edits the same
 * way in both portfolios; edits made through the view go to content.game (see scopePath).
 */

const EMPTY_GAME: GameContent = {
  meta: { title: {}, description: {} },
  hero: { eyebrow: {}, name: {}, title: {}, tags: {}, photo: null },
  sections: {},
  experience: [],
  publications: { categories: [], items: [] },
  education: [],
  certificates: { title: {}, archiveLink: {}, themes: [], items: [] },
  awards: [],
  contacts: [],
  downloads: [],
  footer: { text: {} },
};

/** The content a page of `portfolio` works with: the whole content, or the game portfolio's view of it. */
export function portfolioView(content: Content, portfolio: Portfolio): Content {
  if (portfolio === "main") return content;
  const game = content.game ?? EMPTY_GAME;
  // The game portfolio's own wording of an interface string wins, language by language.
  const ui = { ...content.ui };
  for (const [key, value] of Object.entries(game.ui ?? {})) {
    ui[key as keyof typeof ui] = { ...ui[key as keyof typeof ui], ...value };
  }
  return {
    ...game,
    cases: game.cases ?? [],
    achievements: game.achievements ?? [],
    recommendations: game.recommendations ?? [],
    about: game.about ?? { bio: {}, skills: {}, tools: {} },
    games: game.games ?? [],
    gameCases: game.gameCases ?? [],
    design: content.design,
    designSwitch: content.designSwitch,
    studio: content.studio,
    ui,
    portfolio: "game",
  };
}

/** Where an edit made on a page of `portfolio` goes in the whole content. */
export function scopePath(path: Path, portfolio: Portfolio): Path {
  if (portfolio === "main" || (SHARED_KEYS as readonly unknown[]).includes(path[0])) return path;
  return ["game", ...path];
}

/** Whether visitors are offered the game portfolio (the switch at the top of the pages). */
export const gameOffered = (content: Pick<Content, "game">) => !!content.game && !content.game.hidden;
