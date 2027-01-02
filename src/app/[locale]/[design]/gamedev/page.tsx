import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { isLocale, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { getGameContent } from "@/lib/server/game-pages";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { HomePage } from "@/components/site/Pages";
import { avatarUrl } from "@/components/site/portrait-engine";

/** The game portfolio's home page: /ru/gamedev, /ru/studio/gamedev. */
export async function generateMetadata({ params }: PageProps<"/[locale]/[design]/gamedev">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const c = await getGameContent();
  return pageMetadata(c, locale, "", {
    title: t(c.meta.title, locale) || t(c.hero.name, locale),
    description: t(c.meta.description, locale),
    type: "profile",
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]/gamedev">) {
  const { locale, design } = await params;
  const resolved = await pageDesign(design);
  if (!resolved) notFound();
  const content = await getSiteContent();
  if (resolved.design === "studio" && (content.studio?.portrait ?? "avatar") === "avatar") {
    preload(avatarUrl("rest", 640), { as: "image", fetchPriority: "high", media: "(max-width: 759px)" });
    preload(avatarUrl("rest"), { as: "image", fetchPriority: "high", media: "(min-width: 760px)" });
  }
  return (
    <SiteProvider content={content} portfolio="game" locale={locale as Locale} page="home" design={resolved.design} urlDesign={resolved.named}>
      <HomePage />
    </SiteProvider>
  );
}
