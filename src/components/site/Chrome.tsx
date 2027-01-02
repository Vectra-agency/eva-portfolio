"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { getAt } from "@/lib/content";
import { t } from "@/lib/i18n";
import type { L, Path } from "@/lib/types";
import { T } from "@/components/edit/Editable";
import { Header } from "./Header";
import { ArrowLeftIcon, ArrowUpIcon } from "./Icons";
import { useSite, type Page } from "./SiteContext";

/**
 * Fades blocks in as they scroll into view, and ones added later (e.g. after filtering). Nothing is
 * hidden before the script runs, and what is on screen by then stays as it is: the page is readable
 * at once, only blocks further down wait for their turn.
 */
export function useReveal() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.remove("reveal-wait");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const wait = (n: Element) => {
      n.classList.add("reveal-wait");
      io.observe(n);
    };
    el.querySelectorAll("[data-reveal]").forEach((n) => {
      if (n.getBoundingClientRect().top > innerHeight) wait(n);
    });
    const mo = new MutationObserver((records) => {
      for (const r of records)
        r.addedNodes.forEach((n) => {
          if (!(n instanceof Element)) return;
          if (n.matches("[data-reveal]")) wait(n);
          n.querySelectorAll("[data-reveal]").forEach(wait);
        });
    });
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return root;
}

export function Footer() {
  const { locale, content, edit } = useSite();
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <T path={["footer", "text"]} as="p" className="site-footer__text" />
        <a href="#top" className="site-footer__top" onClick={(e) => edit && e.preventDefault()}>
          {edit ? <T path={["ui", "toTop"]} /> : t(content.ui.toTop, locale)} <ArrowUpIcon />
        </a>
      </div>
    </footer>
  );
}

/**
 * Every page: the header, the page itself and the footer. `data-portfolio` lets the game portfolio
 * take its own accent colours.
 */
export function PageShell({ main, children }: { main: string; children: ReactNode }) {
  const { locale, edit, portfolio } = useSite();
  const root = useReveal();
  return (
    <div ref={root} className={`site${edit ? " is-editing" : ""}`} id="top" data-portfolio={portfolio}>
      <Header />
      <main className={`page ${main}`} key={locale}>
        {children}
      </main>
      <Footer />
    </div>
  );
}

/** "← Back" at the top of an inner page: to a place on the home page, or to another page. */
export function BackLink({ page = "home", hash, label = ["ui", "backHome"] }: { page?: Page; hash?: string; label?: Path }) {
  const { content, locale, edit, href } = useSite();
  return edit ? (
    <button type="button" className="back-link" onClick={() => edit.goto(page, hash)}>
      <ArrowLeftIcon /> <T path={label} />
    </button>
  ) : (
    <a href={`${href(page)}${hash ? `#${hash}` : ""}`} className="back-link">
      <ArrowLeftIcon /> {t(getAt<L>(content, label), locale)}
    </a>
  );
}

/** A link to another page of the site; in the editor it opens that page of the editor. */
export function PageLink({
  page,
  className,
  children,
  label,
}: {
  page: Page;
  className?: string;
  children: ReactNode;
  label?: string;
}) {
  const { edit, href } = useSite();
  if (edit) {
    return (
      <button type="button" className={className} onClick={() => edit.goto(page)} aria-label={label}>
        {children}
      </button>
    );
  }
  return (
    <a href={href(page)} className={className} aria-label={label}>
      {children}
    </a>
  );
}
