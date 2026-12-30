import { Cormorant_Garamond, Inter, Kanit, Montserrat } from "next/font/google";
import type { Design } from "./types";

export const display = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

export const sans = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
  display: "swap",
});

/**
 * "Studio" design: Kanit (Latin) with Montserrat covering Cyrillic, served from the site itself so
 * nothing holds the first paint. Not preloaded: the other designs share the layout and don't use them.
 */
export const kanit = Kanit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "700", "800", "900"],
  variable: "--font-kanit",
  display: "swap",
  preload: false,
});

export const montserrat = Montserrat({
  subsets: ["latin", "cyrillic"],
  variable: "--font-montserrat",
  display: "swap",
  preload: false,
});

export const fontClasses = `${display.variable} ${sans.variable} ${kanit.variable} ${montserrat.variable}`;

/**
 * Kanit alone, without the Arial-based fallback next/font puts after it: Kanit has no Cyrillic, and
 * Cyrillic must fall through to Montserrat, not to that Arial (studio.css; set on <html>).
 */
export const fontVars = { "--font-kanit-face": kanit.style.fontFamily.split(",")[0] } as React.CSSProperties;

/** Korean faces are large, so they're loaded from Google Fonts only where Korean text appears. */
export const KOREAN_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;900&family=Noto+Serif+KR:wght@400;500;600&display=swap";

/**
 * Adds a stylesheet without holding the first paint: text shows in the fallback font at once and
 * switches when the font arrives (a <link> in the head would block rendering until it loads).
 */
export function lateStylesheet(href: string) {
  return `(function(){var l=document.createElement("link");l.rel="stylesheet";l.href=${JSON.stringify(href)};document.head.appendChild(l)})()`;
}

export const THEME_COLOR: Record<Design, string> = {
  minimal: "#ffffff",
  editorial: "#f5f1ea",
  studio: "#0c0c0c",
};
