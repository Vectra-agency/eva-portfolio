export const LOCALES = ["ru", "en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];

/** Localized string: one value per language, any of them may be missing. */
export type L = Partial<Record<Locale, string>>;

/**
 * Two portfolios share the site: the journalism one ("main", at /ru) and the game one ("game", at
 * /ru/gamedev). Each has its own texts and lists; the design settings are common.
 */
export const PORTFOLIOS = ["main", "game"] as const;
export type Portfolio = (typeof PORTFOLIOS)[number];

/** Sections of the home page, in their default order (the editor can change it: `sectionOrder`). */
export const SECTION_IDS = [
  "experience",
  "publications",
  "cases",
  "education",
  "achievements",
  "awards",
  "recommendations",
  "contacts",
  "downloads",
] as const;
export type MainSectionId = (typeof SECTION_IDS)[number];

/** Sections of the game portfolio's home page, in their default order. */
export const GAME_SECTION_IDS = [
  "about",
  "experience",
  "games",
  "cases",
  "education",
  "certificates",
  "awards",
  "publications",
  "downloads",
  "contacts",
] as const;
export type GameSectionId = (typeof GAME_SECTION_IDS)[number];
export type SectionId = MainSectionId | GameSectionId;

/**
 * A section of a home page: a built-in one, or one the owner created (`custom:{id}`, see
 * CustomSection). `sectionOrder` lists these.
 */
export type SectionKey = SectionId | `custom:${string}`;

/**
 * Sections whose items can be taken off the home page (`featured: false`): they stay on the
 * section's own page, /{lang}/{section}, which lists all of them.
 */
export const ARCHIVE_SECTIONS = [
  "experience",
  "publications",
  "cases",
  "education",
  "achievements",
  "awards",
  "downloads",
] as const;
export type MainArchiveSection = (typeof ARCHIVE_SECTIONS)[number];

/** The same in the game portfolio: /ru/gamedev/games lists every game. */
export const GAME_ARCHIVE_SECTIONS = [
  "experience",
  "games",
  "cases",
  "education",
  "awards",
  "publications",
  "downloads",
] as const;
export type GameArchiveSection = (typeof GAME_ARCHIVE_SECTIONS)[number];
export type ArchiveSection = MainArchiveSection | GameArchiveSection;

export interface SectionMeta {
  title: L;
  nav: L;
  hidden?: boolean;
}

export interface Category {
  id: string;
  label: L;
}

/**
 * Any item of a list can be a draft: the editor shows it, visitors don't (until it's switched back).
 * `featured: false` is different: the item is only on the section's own page.
 */
export interface Listed {
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
  /** true: hidden from visitors (a draft), shown only in the editor. */
  draft?: boolean;
}

/** A file, or a link when `file` is null: one language's own version of a material. */
export interface MaterialVersion {
  file: string | null;
  url: string;
}

/**
 * A material under a card: a file (a picture, a PDF, a document, a video) or an external link, with a
 * caption in each language. Like a download, it may have its own version for some languages, shown to
 * their visitors instead of the main one.
 */
export interface Material extends MaterialVersion {
  id: string;
  title: L;
  versions?: Partial<Record<Locale, MaterialVersion>>;
  /** A video shot vertically (9:16). */
  vertical?: boolean;
}

/** A file to download or open (a diploma, a press kit ZIP), or an external link: a material. */
export type Attachment = Material;

/** A picture of a gallery (screenshots, promo art, photos from an award ceremony). */
export interface GalleryImage {
  id: string;
  image: string | null;
  caption: L;
}

/**
 * A video: uploaded files (MP4, and WebM for browsers that prefer it) with a still shown before it
 * plays, or a link (YouTube, Vimeo, VK Video, a direct file) when `mp4` and `webm` are empty.
 * Never plays by itself.
 */
export interface VideoSource {
  mp4: string | null;
  webm: string | null;
  poster: string | null;
  url: string;
}

export interface ExperienceItem extends Listed {
  id: string;
  /** The organisation or the project. */
  org: L;
  role: L;
  period: L;
  description: L;
  /** What came out of the work: numbers, launches, awards. */
  results?: L;
  logo?: string | null;
  url?: string;
  /** Supporting documents: a reference letter, a contract, a certificate of employment. */
  files?: Attachment[];
}

/** Files in some languages, e.g. an article as DOCX or PDF: `{ "ru": "/uploads/files/…" }`. */
export type LocaleFiles = Partial<Record<Locale, string>>;

/** A publication's cover for one language. */
export interface PublicationVersion {
  cover: string | null;
}

export interface Publication extends Listed {
  /** Captioned links and files under the card. */
  materials?: Material[];
  id: string;
  category: string;
  title: L;
  outlet: L;
  author?: L;
  /** The languages it was published in, as written ("EN, KO"). */
  language?: string;
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  description: L;
  cover: string | null;
  /** Its own cover for some languages, shown to their visitors instead of the main one. */
  versions?: Partial<Record<Locale, PublicationVersion>>;
  /** Link to the original publication in each language. */
  links: Partial<Record<Locale, string>>;
  /** The article as a file (DOCX, PDF, a screenshot) in some languages, downloaded from the card. */
  files?: LocaleFiles;
}

/**
 * A case study: unlike a publication it tells how the work was done — the task, the research,
 * the sources, her own part and the result.
 */
export interface CaseStudy extends Listed {
  /** Captioned links and files under the card. */
  materials?: Material[];
  id: string;
  title: L;
  /** Where it was published, or for whom. */
  outlet: L;
  /** YYYY-MM */
  date: string;
  /** One or two sentences: what the case is about. */
  summary: L;
  /** Professional skills it shows, separated by "·" as the tags of the first screen. */
  skills?: L;
  task: L;
  research: L;
  sources: L;
  contribution: L;
  result: L;
  cover: string | null;
  /** Its own cover for some languages. */
  versions?: Partial<Record<Locale, PublicationVersion>>;
  /** The published material in each language. */
  links: Partial<Record<Locale, string>>;
  files?: LocaleFiles;
}

export interface EducationItem extends Listed {
  /** Captioned links and files under the card. */
  materials?: Material[];
  id: string;
  /** The course or the field of study. */
  title: L;
  /** The school, university or platform. */
  place: L;
  period: string;
  program?: L;
  /** Skills it gave, separated by "·". */
  skills?: L;
  url?: string;
  /** The diploma or certificate of completion. */
  file?: string | null;
}

/** A certificate's picture, plus the original when it was uploaded as a PDF. */
export interface CertificateVersion {
  /** The picture shown on the site: the certificate itself, or the first page of `file`. */
  image: string | null;
  /** The original when it was uploaded as a PDF; visitors open it from the viewer. */
  file?: string | null;
}

export interface Certificate extends CertificateVersion {
  id: string;
  title: L;
  issuer: L;
  date: string;
  theme: string;
  /** Where its authenticity can be checked. */
  url?: string;
  draft?: boolean;
  /** Its own version for some languages, shown to their visitors instead of the main one. */
  versions?: Partial<Record<Locale, CertificateVersion>>;
  featured: boolean;
}

export interface Achievement extends Listed {
  /** Captioned links and files under the card. */
  materials?: Material[];
  id: string;
  title: L;
  description: L;
  /** YYYY, or a date. */
  year: string;
  organizer?: L;
  /** The place or the nomination. */
  place?: L;
  /** The diploma or certificate. */
  file?: string | null;
  photos?: GalleryImage[];
  /** The official page. */
  url?: string;
}

/** An award: a prize, an honour, a place in a competition. The same fields as an achievement. */
export type Award = Achievement;

export interface Recommendation {
  draft?: boolean;
  id: string;
  title: L;
  description: L;
  file: string | null;
  url: string;
}

export const CONTACT_TYPES = [
  "email",
  "linkedin",
  "remember",
  "telegram",
  "instagram",
  "website",
  "phone",
  "github",
  "itch",
  "steam",
  "portfolio",
  "other",
] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export interface Contact {
  draft?: boolean;
  id: string;
  type: ContactType;
  label: L;
  value: string;
}

/** An uploaded file, or an external link when `file` is null. */
export interface DownloadVersion {
  file: string | null;
  url: string;
}

export interface DownloadItem extends DownloadVersion, Listed {
  id: string;
  title: L;
  format: string;
  kind: "file" | "certificates-zip";
  /** Its own file for some languages, downloaded by their visitors instead of the main one. */
  versions?: Partial<Record<Locale, DownloadVersion>>;
}

/* ───────────────────────── Game portfolio ───────────────────────── */

export const GAME_STATUSES = ["released", "earlyAccess", "development", "prototype", "concept"] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

export const GAME_LINK_TYPES = ["steam", "itch", "googleplay", "appstore", "rustore", "vkplay", "web", "other"] as const;
export type GameLinkType = (typeof GAME_LINK_TYPES)[number];

/** Where the game can be played or bought. */
export interface GameLink {
  id: string;
  type: GameLinkType;
  /** The button's text; empty: the platform's name. */
  label: L;
  url: string;
}

export interface GameReview {
  id: string;
  text: L;
  author: L;
  /** The outlet or the platform. */
  source: L;
  url: string;
}

export interface GameUpdate {
  id: string;
  date: string;
  title: L;
  text: L;
}

export interface GameAward {
  id: string;
  title: L;
  year: string;
  url: string;
}

/** A game of hers: a card on the home page and a page of its own, /ru/gamedev/games/{slug}. */
export interface Game extends Listed {
  id: string;
  /** Captioned links and files on the card and the page. */
  materials?: Material[];
  /** The page's address (latin letters, digits, "-"); empty: the id. */
  slug: string;
  title: L;
  /** One or two sentences for the card. */
  summary: L;
  description: L;
  /** Her part in the project. */
  role: L;
  genre: L;
  /** Separated by "·". */
  mechanics: L;
  /** Separated by "·". */
  platforms: L;
  released: string;
  status: GameStatus;
  /** Horizontal cover (16:9): the card and the top of the page. */
  cover: string | null;
  /** Vertical cover (2:3), as in a store. */
  poster: string | null;
  trailer: VideoSource;
  /** The 9:16 trailer, for phones. */
  trailerVertical: VideoSource;
  /** Gameplay without editing or music. */
  gameplay: VideoSource;
  gallery: GalleryImage[];
  links: GameLink[];
  /** PDF, pictures, videos, ZIP to download. */
  pressKit: Attachment[];
  awards: GameAward[];
  reviews: GameReview[];
  updates: GameUpdate[];
  /** Ids of the case studies about it (gameCases). */
  cases: string[];
}

export const CASE_BLOCK_TYPES = ["text", "images", "video", "table", "stats", "links", "files", "quotes"] as const;
export type CaseBlockType = (typeof CASE_BLOCK_TYPES)[number];

export interface TableRow {
  id: string;
  cells: L[];
}
export interface StatItem {
  id: string;
  value: string;
  label: L;
}
export interface LinkItem {
  id: string;
  label: L;
  url: string;
}
export interface QuoteItem {
  id: string;
  text: L;
  author: L;
  source: L;
}

/** A part of a game case's page, in any number and order. Every block has an optional heading. */
export type CaseBlock = { id: string; heading: L } & (
  | { type: "text"; text: L }
  | { type: "images"; images: GalleryImage[] }
  | { type: "video"; video: VideoSource; caption: L }
  /** The first row is the header. */
  | { type: "table"; rows: TableRow[] }
  | { type: "stats"; items: StatItem[] }
  | { type: "links"; items: LinkItem[] }
  | { type: "files"; files: Attachment[] }
  | { type: "quotes"; items: QuoteItem[] }
);

/** A case of the game portfolio: a card and a page of its own, /ru/gamedev/cases/{slug}. */
export interface GameCase extends Listed {
  id: string;
  /** Captioned links and files on the card. */
  materials?: Material[];
  slug: string;
  title: L;
  summary: L;
  /** Separated by "·". */
  skills: L;
  date: string;
  cover: string | null;
  /** The game it's about (an id of `games`), or "". */
  game: string;
  blocks: CaseBlock[];
}

export const DESIGNS = ["minimal", "editorial", "studio"] as const;
export type Design = (typeof DESIGNS)[number];
export const DEFAULT_DESIGN: Design = "minimal";

export const UI_KEYS = [
  "all",
  "read",
  "download",
  "backHome",
  "archiveTitle",
  "archiveIntro",
  // The link to a section's own page ("All achievements ›"), and that page's heading and intro.
  "experienceLink",
  "experienceTitle",
  "experienceIntro",
  "publicationsLink",
  "publicationsTitle",
  "publicationsIntro",
  // On the page of all publications: the group of those with no outlet given.
  "otherOutlets",
  "casesLink",
  "casesTitle",
  "casesIntro",
  // Headings of the parts of a case study.
  "caseTask",
  "caseResearch",
  "caseSources",
  "caseContribution",
  "caseResult",
  // The button that opens and closes the parts of a case.
  "caseMore",
  "caseLess",
  "educationLink",
  "educationTitle",
  "educationIntro",
  "achievementsLink",
  "achievementsTitle",
  "achievementsIntro",
  "awardsLink",
  "awardsTitle",
  "awardsIntro",
  "downloadsLink",
  "downloadsTitle",
  "downloadsIntro",
  "downloadAll",
  // "Updated · December 2026" at the top of the home page.
  "updated",
  "preparing",
  "empty",
  "menu",
  "close",
  // The "Sections" menu of the minimal design.
  "sectionsMenu",
  "toTop",
  "contactMe",
  // The two buttons on the first screen of the minimal design: to the résumés and to the contacts.
  "heroResume",
  "heroContact",
  "designMinimal",
  "designEditorial",
  "designStudio",
  // The switch between the two portfolios at the top of every page.
  "portfolioMain",
  "portfolioGame",
  // Game portfolio: "About me", games and their pages, case pages.
  "aboutSkills",
  "aboutTools",
  "gamesLink",
  "gamesTitle",
  "gamesIntro",
  "gameMore",
  "gameRole",
  "gameGenre",
  "gameMechanics",
  "gamePlatforms",
  "gameReleased",
  "gameStatus",
  "statusReleased",
  "statusEarlyAccess",
  "statusDevelopment",
  "statusPrototype",
  "statusConcept",
  "gameTrailer",
  "gameTrailerVertical",
  "gameGameplay",
  "gameGallery",
  "gamePlay",
  "gamePressKit",
  "gameAwards",
  "gameReviews",
  "gameUpdates",
  "gameCases",
  "backToGames",
  "backToCases",
  "caseOpen",
  "caseGame",
  "results",
  "documents",
  "verify",
  "officialPage",
  "program",
  "skillsGained",
  "author",
  "watchVideo",
  // Materials under cards: what a material is called when it has no caption; the game page's block.
  "materialLink",
  "materialFile",
  "materialImage",
  "materialVideo",
  "gameMaterials",
] as const;
export type UiKey = (typeof UI_KEYS)[number];

/** A card of a section the owner created. */
export interface CustomItem extends Listed {
  id: string;
  /** Its category (an id of the section's `categories`); none: only under "All". */
  category?: string;
  title: L;
  /** The small line above the title: a kind of work, a client, a platform. */
  subtitle: L;
  /** YYYY-MM, or empty. */
  date: string;
  description: L;
  /** Separated by "·". */
  tags: L;
  cover: string | null;
  /** Its own cover for some languages. */
  versions?: Partial<Record<Locale, PublicationVersion>>;
  materials: Material[];
}

/**
 * A section the owner created in the editor, in either portfolio: a block of cards on the home page
 * (the featured ones), its own page with all of them (/ru/{slug}, /ru/gamedev/{slug}) and a menu item.
 */
export interface CustomSection {
  id: string;
  /** Its page's address and its anchor on the home page: latin letters, digits, "-". */
  slug: string;
  title: L;
  /** The menu item; empty: not in the menu. */
  nav: L;
  /** A line under the title, on the home page and on its own page. */
  intro: L;
  /** The link from the home page to its own page ("All digital projects"). */
  link: L;
  /** The heading of its own page; empty: the title. */
  pageTitle: L;
  hidden?: boolean;
  /** Filter tabs over the cards, like the categories of the publications; none: no tabs. */
  categories?: Category[];
  items: CustomItem[];
}

/** "About me" of the game portfolio, under its first screen. */
export interface About {
  bio: L;
  /** Separated by "·". */
  skills: L;
  /** Engines, editors, languages; separated by "·". */
  tools: L;
}

/** Settings common to both portfolios. */
export const SHARED_KEYS = ["design", "designSwitch", "studio"] as const;

/** Interface strings common to both portfolios: the names of the two tabs of the portfolio switch. */
export const SHARED_UI_KEYS = ["portfolioMain", "portfolioGame"] as const;

/**
 * The game portfolio (content.game): the same parts as the journalism one, its own section list, plus
 * "About me", the games and the case pages. `ui` holds only the strings it words differently.
 */
export interface GameContent
  extends Omit<Content, (typeof SHARED_KEYS)[number] | "game" | "portfolio" | "ui" | "cases" | "achievements" | "recommendations"> {
  /** true: not offered to visitors yet (no switch, not indexed); its pages open only by direct link. */
  hidden?: boolean;
  ui?: Partial<Record<UiKey, L>>;
  cases?: CaseStudy[];
  achievements?: Achievement[];
  recommendations?: Recommendation[];
}

export interface Content {
  /** Visual design of the whole site, chosen in the admin panel. */
  design?: Design;
  /** Designs visitors can switch between (header switch; each one also has its own link). */
  designSwitch?: Partial<Record<Design, boolean>>;
  /** Options of the "studio" design: the hero shows the animated avatar or her own photo. */
  studio?: { portrait?: "avatar" | "photo" };
  /** The game portfolio. */
  game?: GameContent;
  /**
   * Which portfolio this is: set on the view of the game portfolio the pages work with (see
   * lib/portfolio.ts), never saved.
   */
  portfolio?: Portfolio;
  /** Game portfolio only. */
  about?: About;
  games?: Game[];
  gameCases?: GameCase[];
  /** Game portfolio only: see GameContent. */
  hidden?: boolean;
  meta: { title: L; description: L };
  /** When the portfolio was last updated (YYYY-MM), shown at the top of the home page. */
  updated?: string;
  /** `greeting` is the giant first-screen heading of the "studio" design. */
  hero: { eyebrow: L; name: L; title: L; tags: L; greeting?: L; photo: string | null };
  sections: Partial<Record<SectionId, SectionMeta>>;
  /** Order of the sections on the home page; missing ones keep their place from SECTION_IDS. */
  sectionOrder?: SectionKey[];
  /** Sections the owner created, placed by `sectionOrder`. */
  customSections?: CustomSection[];
  experience: ExperienceItem[];
  publications: { categories: Category[]; items: Publication[] };
  cases: CaseStudy[];
  education: EducationItem[];
  certificates: { title: L; archiveLink: L; themes: Category[]; items: Certificate[] };
  achievements: Achievement[];
  awards: Award[];
  recommendations: Recommendation[];
  contacts: Contact[];
  downloads: DownloadItem[];
  footer: { text: L };
  ui: Record<UiKey, L>;
}

export type Path = (string | number)[];
