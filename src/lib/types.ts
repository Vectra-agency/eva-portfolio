export const LOCALES = ["ru", "en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];

/** Localized string: one value per language, any of them may be missing. */
export type L = Partial<Record<Locale, string>>;

export const SECTION_IDS = [
  "experience",
  "publications",
  "education",
  "achievements",
  "recommendations",
  "contacts",
  "downloads",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/**
 * Sections whose items can be taken off the home page (`featured: false`): they stay on the
 * section's own page, /{lang}/{section}, which lists all of them.
 */
export const ARCHIVE_SECTIONS = ["experience", "publications", "education", "achievements", "downloads"] as const;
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
  "educationLink",
  "educationTitle",
  "educationIntro",
  "achievementsLink",
  "achievementsTitle",
  "achievementsIntro",
  "downloadsLink",
  "downloadsTitle",
  "downloadsIntro",
  "downloadAll",
  "preparing",
  "empty",
  "menu",
  "close",
  "toTop",
  "contactMe",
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
  /** `greeting` is the giant first-screen heading of the "studio" design. */
  hero: { eyebrow: L; name: L; title: L; tags: L; greeting?: L; photo: string | null };
  sections: Record<SectionId, SectionMeta>;
  experience: ExperienceItem[];
  publications: { categories: Category[]; items: Publication[] };
  education: EducationItem[];
  certificates: { title: L; archiveLink: L; themes: Category[]; items: Certificate[] };
  achievements: Achievement[];
  recommendations: Recommendation[];
  contacts: Contact[];
  downloads: DownloadItem[];
  footer: { text: L };
  ui: Record<UiKey, L>;
}

export type Path = (string | number)[];
