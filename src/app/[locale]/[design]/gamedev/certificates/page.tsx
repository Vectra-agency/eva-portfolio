import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { getGameContent, titled } from "@/lib/server/game-pages";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { CertificatesPage } from "@/components/site/Pages";

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/gamedev/certificates">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const c = await getGameContent();
  return pageMetadata(c, locale, "/certificates", {
    title: titled(c, locale, t(c.ui.archiveTitle, locale)),
    description: t(c.ui.archiveIntro, locale) || t(c.meta.description, locale),
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/gamedev/certificates">) {
  const { locale, design } = await params;
  const resolved = await pageDesign(design);
  if (!resolved) notFound();
  return (
    <SiteProvider content={await getSiteContent()} portfolio="game" locale={locale as Locale} page="certificates" design={resolved.design} urlDesign={resolved.named}>
      <CertificatesPage />
    </SiteProvider>
  );
}
