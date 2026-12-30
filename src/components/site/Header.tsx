"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { LANG_COOKIE, LOCALES, LOCALE_LABELS, LOCALE_NAMES, t } from "@/lib/i18n";
import { sectionOrder, switchDesigns } from "@/lib/content";
import type { Design, Locale, SectionId, UiKey } from "@/lib/types";
import { T } from "@/components/edit/Editable";
import { ChevronIcon, CloseIcon, MenuIcon } from "./Icons";
import { useSite } from "./SiteContext";
import { designSwitchSettings } from "./specs";
import { isSectionVisible, numberedSections } from "./visibility";

function rememberLocale(l: Locale) {
  document.cookie = `${LANG_COOKIE}=${l}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function LangSwitch({ className = "" }: { className?: string }) {
  const { locale, page, href, edit } = useSite();
  return (
    <div className={`lang ${className}`} role="group" aria-label="Language">
      {LOCALES.map((l) =>
        edit ? (
          <button
            key={l}
            type="button"
            className={`lang__item${l === locale ? " is-active" : ""}`}
            onClick={() => edit.setLocale(l)}
            title={LOCALE_NAMES[l]}
          >
            {LOCALE_LABELS[l]}
          </button>
        ) : (
          <Link
            key={l}
            href={href(page, l)}
            hrefLang={l}
            lang={l}
            className={`lang__item${l === locale ? " is-active" : ""}`}
            aria-current={l === locale ? "true" : undefined}
            title={LOCALE_NAMES[l]}
            onClick={() => rememberLocale(l)}
            scroll={false}
          >
            {LOCALE_LABELS[l]}
          </Link>
        ),
      )}
    </div>
  );
}

const DESIGN_LABEL: Record<Design, UiKey> = {
  minimal: "designMinimal",
  editorial: "designEditorial",
  studio: "designStudio",
};

/**
 * Links to the same page in the other designs chosen in the editor (/ru/studio, /ru/minimal…).
 * In the editor the labels are editable and the gear picks which designs are offered.
 */
export function DesignSwitch({ className = "" }: { className?: string }) {
  const { content, locale, page, design, href, edit } = useSite();
  const shown = switchDesigns(content);

  if (edit) {
    return (
      <div className={`lang design-switch ${className}`} role="group" aria-label="Design">
        {shown.length > 1 &&
          shown.map((d) => (
            <span key={d} className={`lang__item${d === design ? " is-active" : ""}`}>
              <T path={["ui", DESIGN_LABEL[d]]} />
            </span>
          ))}
        <button
          type="button"
          className="design-switch__cfg"
          title="Какие дизайны предлагать посетителям"
          onClick={() => {
            if (!content.designSwitch) edit.update(["designSwitch"], {});
            edit.openSettings(designSwitchSettings);
          }}
        >
          {shown.length > 1 ? "⚙" : "⚙ Дизайны"}
        </button>
      </div>
    );
  }

  if (shown.length < 2) return null;
  return (
    <div className={`lang design-switch ${className}`} role="group" aria-label="Design">
      {shown.map((d) => (
        // A plain link: another design is another document (fonts, colours), so it is a full page load anyway.
        <a
          key={d}
          href={href(page, locale, d)}
          className={`lang__item${d === design ? " is-active" : ""}`}
          aria-current={d === design ? "true" : undefined}
        >
          {t(content.ui[DESIGN_LABEL[d]], locale)}
        </a>
      ))}
    </div>
  );
}

/**
 * Whether the section links don't fit in one row next to the name and the switches. Then they go
 * into the menu, whatever the language, the number of sections or the window width. Measures an
 * invisible copy of the links (`probe`), as the real ones are hidden once they've moved.
 */
function useCrowded(row: RefObject<HTMLDivElement | null>, probe: RefObject<HTMLDivElement | null>, key: string) {
  const [crowded, setCrowded] = useState(false);
  useLayoutEffect(() => {
    const inner = row.current;
    const links = probe.current;
    if (!inner || !links) return;
    const shown = (el: Element) => getComputedStyle(el).display !== "none";
    const width = (el: Element) => el.getBoundingClientRect().width;
    const gapOf = (el: Element) => parseFloat(getComputedStyle(el).columnGap) || 0;
    const check = () => {
      let need = width(links);
      for (const el of Array.from(inner.children)) {
        if (el.contains(links) || el.classList.contains("site-nav") || !shown(el)) continue;
        if (el.classList.contains("site-header__end")) {
          // Without the menu button: it is there only because the links don't fit.
          const parts = Array.from(el.children).filter((c) => !c.classList.contains("menu-btn") && shown(c));
          need += gapOf(inner) + parts.reduce((sum, c) => sum + width(c), 0) + gapOf(el) * Math.max(0, parts.length - 1);
        } else {
          need += gapOf(inner) + width(el);
        }
      }
      const cs = getComputedStyle(inner);
      const room = inner.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setCrowded(need > room - 1);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(inner);
    ro.observe(links);
    document.fonts?.ready.then(check);
    document.fonts?.addEventListener("loadingdone", check);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", check);
    };
  }, [row, probe, key]);
  return crowded;
}

type NavItem = { id: SectionId; number: string; label: string };

/**
 * "Sections ▾" of the minimal design: its header has no room for a row of links, so they open as a
 * list. Esc, a click elsewhere or tabbing out closes it.
 */
function SectionsMenu({ items, href, onGo }: { items: NavItem[]; href: (id: string) => string; onGo: (e: React.MouseEvent, id: string) => void }) {
  const { content, locale, edit } = useSite();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;
  return (
    <div
      className="sections-menu"
      ref={wrap}
      onBlur={(e) => e.relatedTarget && !wrap.current?.contains(e.relatedTarget) && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        className="sections-menu__btn"
        aria-expanded={open}
        aria-controls="sections-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {edit ? <T path={["ui", "sectionsMenu"]} placeholder="Разделы" /> : t(content.ui.sectionsMenu, locale)}
        <ChevronIcon />
      </button>
      <nav id="sections-menu" className="sections-menu__panel" hidden={!open} aria-label={t(content.ui.sectionsMenu, locale)}>
        <ol>
          {items.map(({ id, number, label }) => (
            <li key={id}>
              <a
                href={href(id)}
                onClick={(e) => {
                  setOpen(false);
                  onGo(e, id);
                }}
              >
                <span className="sections-menu__num">{number}</span>
                {label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

/**
 * On a wide screen, the minimal home page lists its sections in the free space left of the column,
 * the one being read highlighted. Narrower screens use "Sections ▾" in the header instead.
 */
function SideNav({ items }: { items: NavItem[] }) {
  const { content, locale } = useSite();
  const [active, setActive] = useState<string | null>(null);
  const key = items.map((i) => i.id).join();

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-30% 0px -65% 0px" },
    );
    for (const id of key.split(",")) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [key]);

  if (items.length === 0) return null;
  return (
    <nav className="side-nav" aria-label={t(content.ui.sectionsMenu, locale)}>
      <ol>
        {items.map(({ id, number, label }) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={active === id ? "location" : undefined}>
              <span className="side-nav__num">{number}</span>
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Header() {
  const { content, locale, page, design, href, edit } = useSite();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const inner = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("menu-open", open);
    return () => document.body.classList.remove("menu-open");
  }, [open]);

  const numbers = new Map(numberedSections(content, locale).map((s) => [s.id, s.number]));
  const nav: NavItem[] = sectionOrder(content)
    .filter((id) => (edit || isSectionVisible(content, id, locale)) && t(content.sections[id]?.nav, locale))
    .map((id) => ({ id, number: numbers.get(id) ?? "—", label: t(content.sections[id]?.nav, locale) }));
  const minimal = design === "minimal";
  const crowded = useCrowded(inner, probe, `${design}|${nav.map((n) => n.label).join("|")}`);
  const homeHref = href("home");
  const sectionHref = (id: string) => (page === "home" ? `#${id}` : `${homeHref}#${id}`);

  const go = (e: React.MouseEvent, id: string) => {
    setOpen(false);
    if (edit && page !== "home") {
      e.preventDefault();
      edit.goto("home", id);
    }
  };

  return (
    <>
      <header
        className={`site-header site-header--${page}${scrolled ? " is-scrolled" : ""}${open ? " is-open" : ""}${
          crowded && !minimal ? " is-crowded" : ""
        }`}
      >
        <div className="site-header__inner" ref={inner}>
          {edit ? (
            <button type="button" className="brand" onClick={() => edit.goto("home")}>
              {t(content.hero.name, locale)}
            </button>
          ) : (
            <Link href={page === "home" ? "#top" : homeHref} className="brand" onClick={() => setOpen(false)}>
              {t(content.hero.name, locale)}
            </Link>
          )}

          {minimal && <SectionsMenu items={nav} href={sectionHref} onGo={go} />}

          <nav className="site-nav" aria-label="Sections">
            {nav.map(({ id, label }) => (
              <a key={id} href={sectionHref(id)} className="site-nav__link" onClick={(e) => go(e, id)}>
                {label}
              </a>
            ))}
          </nav>
          {!minimal && (
            // In a box of no size, so the long invisible row never widens the page.
            <div className="site-nav-probe" aria-hidden="true">
              <div className="site-nav site-nav--probe" ref={probe}>
                {nav.map(({ id, label }) => (
                  <span key={id} className="site-nav__link">
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="site-header__end">
            <DesignSwitch className="design-switch--header" />
            <LangSwitch />
            <button
              type="button"
              className="menu-btn"
              aria-expanded={open}
              aria-label={t(open ? content.ui.close : content.ui.menu, locale)}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        <div className="mobile-menu" aria-hidden={!open}>
          <nav>
            {nav.map(({ id, label }, i) => (
              <a
                key={id}
                href={sectionHref(id)}
                className="mobile-menu__link"
                style={{ "--i": i } as React.CSSProperties}
                onClick={(e) => go(e, id)}
                tabIndex={open ? 0 : -1}
              >
                {label}
              </a>
            ))}
          </nav>
          <DesignSwitch className="design-switch--menu" />
        </div>
      </header>
      {minimal && page === "home" && <SideNav items={nav} />}
    </>
  );
}
