import type { Metadata } from "next";
import { LOCALES, t } from "@/lib/i18n";
import type { Content, Locale } from "@/lib/types";

/**
 * The site's public address, for absolute links in search results and link previews: SITE_URL if
 * set, else the production domain Vercel reports, else the current one.
 */
export const SITE_URL =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://rovenskaia.online");

const OG_LOCALE: Record<Locale, string> = { ru: "ru_RU", en: "en_US", ko: "ko_KR" };

/** The preview picture of a language (1200×630, src/app/og/[file]/route.tsx). */
export const ogImagePath = (locale: Locale) => `/og/${locale}.png`;

/**
 * Title, description, canonical address, the other languages and the link preview (Open Graph,
 * Twitter / X) of a page. `path` is the page after the language: "" for the home page, "/publications"…
 * Every design shows the same page, so search engines and previews get the plain address.
 */
export function pageMetadata(
  c: Content,
  locale: Locale,
  path: string,
  { title, description, type = "website" }: { title: string; description?: string; type?: "website" | "profile" },
): Metadata {
  const url = `/${locale}${path}`;
  const image = { url: ogImagePath(locale), width: 1200, height: 630, alt: t(c.meta.title, locale) };
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}${path}`])),
    },
    openGraph: {
      type,
      url,
      siteName: t(c.hero.name, locale),
      title,
      description,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
