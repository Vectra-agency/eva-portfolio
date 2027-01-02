import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { cacheLife } from "next/cache";
import sharp from "sharp";
import { LOCALES, isLocale, t } from "@/lib/i18n";
import { splitTags } from "@/lib/content";
import { portfolioView } from "@/lib/portfolio";
import { getSiteContent } from "@/lib/server/site-content";
import { SITE_URL } from "@/lib/server/seo";

/*
 * The link preview of each language (og:image / twitter:image), 1200×630: /og/ru.png, /og/en.png,
 * /og/ko.png, and of the game portfolio: /og/game-ru.png… A card in the style of the minimal design:
 * her photo, name, role and topics. Made at build time from the content, so it follows what the editor
 * publishes.
 */

const SIZE = { width: 1200, height: 630 };
const PHOTO = { width: 336, height: 442 };

export function generateStaticParams() {
  return LOCALES.flatMap((l) => [{ file: `${l}.png` }, { file: `game-${l}.png` }]);
}

/**
 * Noto Sans KR (Latin, Cyrillic and Korean in one face), only the letters the card uses. Google Fonts
 * sends TrueType to a client that doesn't ask for WOFF2, which is what the image renderer reads.
 */
async function font(weight: 400 | 700, text: string): Promise<ArrayBuffer | null> {
  "use cache";
  cacheLife("max");
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(text)}`,
    ).then((r) => (r.ok ? r.text() : ""));
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

/**
 * Her photo from the site's files, cropped to the card's frame, as a JPEG data URL: the renderer
 * doesn't read WebP, the format uploads are usually in.
 */
async function photo(src: string | null): Promise<string | null> {
  "use cache";
  cacheLife("max");
  if (!src?.startsWith("/uploads/")) return null;
  try {
    const file = path.join(process.cwd(), "public", path.normalize(src).replace(/^(\.\.[/\\])+/, ""));
    const jpeg = await sharp(await readFile(file))
      .resize(PHOTO.width * 2, PHOTO.height * 2, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(_req: Request, { params }: RouteContext<"/og/[file]">) {
  const { file } = await params;
  const game = file.startsWith("game-");
  const locale = file.replace(/^game-/, "").replace(/\.png$/, "");
  if (!file.endsWith(".png") || !isLocale(locale)) return new Response("Not found", { status: 404 });

  const c = portfolioView(await getSiteContent(), game ? "game" : "main");
  const name = t(c.hero.name, locale);
  const eyebrow = t(c.hero.eyebrow, locale);
  const title = t(c.hero.title, locale);
  const tags = splitTags(t(c.hero.tags, locale)).slice(0, 6);
  const site = `${new URL(SITE_URL).host}${game ? "/gamedev" : ""}`;
  const languages = LOCALES.map((l) => l.toUpperCase()).join(" · ");
  const text = [name, eyebrow, title, ...tags, site, languages, "·"].join(" ");
  const [regular, bold, picture] = await Promise.all([font(400, text), font(700, text), photo(c.hero.photo)]);
  const fonts = [
    ...(regular ? [{ name: "Noto Sans KR", data: regular, weight: 400 as const, style: "normal" as const }] : []),
    ...(bold ? [{ name: "Noto Sans KR", data: bold, weight: 700 as const, style: "normal" as const }] : []),
  ];
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 40,
          background: "#f0f1f3",
          fontFamily: "Noto Sans KR",
          color: "#202124",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            gap: 52,
            padding: 52,
            background: "#ffffff",
            border: "2px solid #d9dadd",
            borderRadius: 36,
          }}
        >
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture} alt="" {...PHOTO} style={{ ...PHOTO, objectFit: "cover", borderRadius: 22 }} />
          ) : (
            <div
              style={{
                ...PHOTO,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 22,
                background: "#f0f1f3",
                color: "#5f6368",
                fontSize: 110,
                fontWeight: 700,
              }}
            >
              {initials}
            </div>
          )}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
            <div style={{ display: "flex", fontSize: 26, color: "#5f6368" }}>{eyebrow}</div>
            <div style={{ display: "flex", marginTop: 26, fontSize: 68, fontWeight: 700, lineHeight: 1.08 }}>{name}</div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 34, fontWeight: 700, lineHeight: 1.25, color: "#3c4043" }}>
              {title}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", columnGap: 12, marginTop: 24, fontSize: 24, lineHeight: 1.5, color: "#5f6368" }}>
              {tags.map((tag, i) => (
                // The dot follows a topic, so a wrapped line never starts with one.
                <span key={i} style={{ display: "flex" }}>
                  {tag}
                  {i < tags.length - 1 && <span style={{ marginLeft: 12, color: "#b9bbbf" }}>·</span>}
                </span>
              ))}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "auto",
                paddingTop: 22,
                borderTop: "2px solid #e2e3e5",
                fontSize: 24,
                color: "#5f6368",
              }}
            >
              <span style={{ display: "flex", color: "#202124", fontWeight: 700 }}>{site}</span>
              <span style={{ display: "flex" }}>{languages}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...SIZE, fonts: fonts.length ? fonts : undefined },
  );
}
