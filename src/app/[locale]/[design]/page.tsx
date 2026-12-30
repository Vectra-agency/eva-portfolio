import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { isLocale, t } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { getSiteContent, pageDesign } from "@/lib/server/site-content";
import { pageMetadata } from "@/lib/server/seo";
import { SiteProvider } from "@/components/site/SiteContext";
import { HomePage } from "@/components/site/Pages";
import { avatarUrl } from "@/components/site/portrait-engine";

export async function generateMetadata({ params }: PageProps<"/[locale]/[design]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const c = await getSiteContent();
  return pageMetadata(c, locale, "", {
    title: t(c.meta.title, locale),
    description: t(c.meta.description, locale),
    type: "profile",
  });
}

export default async function Page({ params }: PageProps<"/[locale]/[design]">) {
  const { locale, design } = await params;
  const resolved = await pageDesign(design);
  if (!resolved) notFound();
  const content = await getSiteContent();
  // The studio's avatar is the biggest thing on its first screen: fetch it before the page asks for it,
  // in the size its engine uses (640 on phones).
  if (resolved.design === "studio" && (content.studio?.portrait ?? "avatar") === "avatar") {
    preload(avatarUrl("rest", 640), { as: "image", fetchPriority: "high", media: "(max-width: 759px)" });
    preload(avatarUrl("rest"), { as: "image", fetchPriority: "high", media: "(min-width: 760px)" });
  }
  return (
    <SiteProvider
      content={content}
      locale={locale as Locale}
      page="home"
      design={resolved.design}
      urlDesign={resolved.named}
    >
      <HomePage />
    </SiteProvider>
  );
}
