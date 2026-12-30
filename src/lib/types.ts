export const LOCALES = ["ru", "en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];

/** Localized string: one value per language, any of them may be missing. */
export type L = Partial<Record<Locale, string>>;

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
export type SectionId = (typeof SECTION_IDS)[number];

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
export type ArchiveSection = (typeof ARCHIVE_SECTIONS)[number];

export interface SectionMeta {
  title: L;
  nav: L;
  hidden?: boolean;
}

export interface Category {
  id: string;
  label: L;
}

export interface ExperienceItem {
  id: string;
  org: L;
  role: L;
  period: L;
  description: L;
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
}

/** Files in some languages, e.g. an article as DOCX or PDF: `{ "ru": "/uploads/files/…" }`. */
export type LocaleFiles = Partial<Record<Locale, string>>;

/** A publication's cover for one language. */
export interface PublicationVersion {
  cover: string | null;
}

export interface Publication {
  id: string;
  category: string;
  title: L;
  outlet: L;
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  description: L;
  cover: string | null;
  /** Its own cover for some languages, shown to their visitors instead of the main one. */
  versions?: Partial<Record<Locale, PublicationVersion>>;
  /** Link to the original publication in each language. */
  links: Partial<Record<Locale, string>>;
  /** The article as a file (DOCX, PDF) in some languages, downloaded from the card. */
  files?: LocaleFiles;
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
}

/**
 * A case study: unlike a publication it tells how the work was done — the task, the research,
 * the sources, her own part and the result.
 */
export interface CaseStudy {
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
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
}

export interface EducationItem {
  id: string;
  title: L;
  place: L;
  period: string;
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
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
  /** Its own version for some languages, shown to their visitors instead of the main one. */
  versions?: Partial<Record<Locale, CertificateVersion>>;
  featured: boolean;
}

export interface Achievement {
  id: string;
  title: L;
  description: L;
  year: string;
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
}

/** An award: a prize, an honour, a place in a competition. The same fields as an achievement. */
export type Award = Achievement;

export interface Recommendation {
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
  "other",
] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export interface Contact {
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

export interface DownloadItem extends DownloadVersion {
  id: string;
  title: L;
  format: string;
  kind: "file" | "certificates-zip";
  /** Its own file for some languages, downloaded by their visitors instead of the main one. */
  versions?: Partial<Record<Locale, DownloadVersion>>;
  /** false: only on the section's own page, not on the home page. */
  featured?: boolean;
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
] as const;
export type UiKey = (typeof UI_KEYS)[number];

export interface Content {
  /** Visual design of the whole site, chosen in the admin panel. */
  design?: Design;
  /** Designs visitors can switch between (header switch; each one also has its own link). */
  designSwitch?: Partial<Record<Design, boolean>>;
  /** Options of the "studio" design: the hero shows the animated avatar or her own photo. */
  studio?: { portrait?: "avatar" | "photo" };
  meta: { title: L; description: L };
  /** When the portfolio was last updated (YYYY-MM), shown at the top of the home page. */
  updated?: string;
  /** `greeting` is the giant first-screen heading of the "studio" design. */
  hero: { eyebrow: L; name: L; title: L; tags: L; greeting?: L; photo: string | null };
  sections: Record<SectionId, SectionMeta>;
  /** Order of the sections on the home page; missing ones keep their place from SECTION_IDS. */
  sectionOrder?: SectionId[];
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
