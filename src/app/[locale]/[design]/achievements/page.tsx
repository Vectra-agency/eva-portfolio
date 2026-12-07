import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LOCALES, isLocale, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { SiteProvider } from "@/components/site/SiteContext";
import { AchievementsPage } from "@/components/site/Pages";

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/achievements">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const c = await getSiteContent();
  return {
    title: `${t(c.ui.achievementsTitle, locale) || t(c.sections.achievements.title, locale)} — ${t(c.hero.name, locale)}`,
    description: t(c.ui.achievementsIntro, locale) || undefined,
    alternates: {
      canonical: `/${locale}/achievements`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/achievements`])),
    },
  };
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/achievements">) {
  const { locale, design } = await params;
  const resolved = await pageDesign(design);
  if (!resolved) notFound();
  return (
    <SiteProvider
      content={await getSiteContent()}
      locale={locale as Locale}
      page="achievements"
      design={resolved.design}
      urlDesign={resolved.named}
    >
      <AchievementsPage />
    </SiteProvider>
  );
}
