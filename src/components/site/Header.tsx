"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { LANG_COOKIE, LOCALES, LOCALE_LABELS, LOCALE_NAMES, t } from "@/lib/i18n";
import { getAt, sectionOrder, switchDesigns } from "@/lib/content";
import { gameOffered } from "@/lib/portfolio";
import type { Design, L, Locale, Portfolio, UiKey } from "@/lib/types";
import { T } from "@/components/edit/Editable";
import { ChevronIcon, CloseIcon, GamepadIcon, MenuIcon, PenIcon } from "./Icons";
import { useSite } from "./SiteContext";
import { designSwitchSettings, portfolioSwitchSettings } from "./specs";
import { sectionInfo } from "./Section";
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

const PORTFOLIO_TABS: { id: Portfolio; label: UiKey; icon: React.ReactNode }[] = [
  { id: "main", label: "portfolioMain", icon: <PenIcon /> },
  { id: "game", label: "portfolioGame", icon: <GamepadIcon /> },
];

/**
 * The two portfolios as two tabs at the very top of every page, the current one highlighted. Visitors
 * get it once the game portfolio is switched on in the editor (on its own pages it is always there, to
 * get back). In the editor it also switches the portfolio being edited; the tabs' names are common to
 * both portfolios (the current one is edited in place, all languages at once under ⚙).
 */
export function PortfolioSwitch() {
  const { root, portfolio, locale, urlDesign, href, edit } = useSite();
  const offered = gameOffered(root);
  if (!edit && !offered && portfolio === "main") return null;
  const hidden = !!root.game?.hidden;
  const second = t(root.ui.portfolioGame, "ru") || "второе портфолио";

  return (
    <div className="portfolio-switch">
      <nav className="portfolio-switch__tabs" aria-label="Portfolio">
        {PORTFOLIO_TABS.map(({ id, label, icon }) => {
          const active = id === portfolio;
          const text = t(root.ui[label], locale);
          const cls = `portfolio-switch__tab portfolio-switch__tab--${id}${active ? " is-active" : ""}`;
          return edit ? (
            <button
              key={id}
              type="button"
              className={cls}
              aria-pressed={active}
              onClick={() => !active && edit.goto("home", undefined, id)}
              title={active ? "Это портфолио сейчас редактируется" : "Перейти к редактированию этого портфолио"}
            >
              {icon}
              {active ? <T path={["ui", label]} placeholder="Название вкладки" /> : <span>{text}</span>}
            </button>
          ) : (
            <a key={id} href={href("home", locale, urlDesign, id)} className={cls} aria-current={active ? "page" : undefined}>
              {icon}
              <span>{text}</span>
            </a>
          );
        })}
      </nav>
      {edit && (
        <div className="portfolio-switch__edit">
          <button
            type="button"
            className="portfolio-switch__cfg"
            onClick={() => edit.openSettings(portfolioSwitchSettings)}
            title="Названия вкладок на русском, английском и корейском"
          >
            ⚙ Названия вкладок (RU / EN / KO)
          </button>
          <button
            type="button"
            className={`portfolio-switch__vis${hidden ? " is-off" : ""}`}
            onClick={() => {
              edit.update(portfolio === "game" ? ["hidden"] : ["game", "hidden"], hidden ? undefined : true);
              edit.notify(
                hidden
                  ? `После публикации посетители увидят переключатель и «${second}»`
                  : `«${second}» скрыто от посетителей: переключателя не будет, страницы открываются только по прямой ссылке`,
              );
            }}
            title="Показывать ли второе портфолио посетителям"
          >
            {hidden ? `◌ «${second}» скрыто от посетителей — показать` : `◉ «${second}» видно посетителям — скрыть`}
          </button>
        </div>
      )}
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

/** A menu item: the section (`key`), its anchor on the home page, its number and its menu label. */
type NavItem = { key: string; id: string; number: string; label: string };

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
          {items.map(({ key, id, number, label }) => (
            <li key={key}>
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
        {items.map(({ key, id, number, label }) => (
          <li key={key}>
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
    .map((key) => ({ key, info: sectionInfo(content, key) }))
    .map(({ key, info }) => ({ key, anchor: info.anchor, label: t(getAt<L>(content, info.nav), locale) }))
    .filter(({ key, label }) => (edit || isSectionVisible(content, key, locale)) && label)
    .map(({ key, anchor, label }) => ({ key, id: anchor, number: numbers.get(key) ?? "—", label }));
  const minimal = design === "minimal";
  const crowded = useCrowded(inner, probe, `${design}|${nav.map((n) => n.label).join("|")}`);
  const homeHref = href("home");
  const sectionHref = (id: string) => (page === "home" ? `#${id}` : `${homeHref}#${id}`);
  // "home", an archive, or "game" / "case" for the pages of games and cases.
  const pageKind = page.includes(":") ? page.split(":")[0] : page;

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
        className={`site-header site-header--${pageKind}${scrolled ? " is-scrolled" : ""}${open ? " is-open" : ""}${
          crowded && !minimal ? " is-crowded" : ""
        }`}
      >
        <PortfolioSwitch />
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
            {nav.map(({ key, id, label }) => (
              <a key={key} href={sectionHref(id)} className="site-nav__link" onClick={(e) => go(e, id)}>
                {label}
              </a>
            ))}
          </nav>
          {!minimal && (
            // In a box of no size, so the long invisible row never widens the page.
            <div className="site-nav-probe" aria-hidden="true">
              <div className="site-nav site-nav--probe" ref={probe}>
                {nav.map(({ key, label }) => (
                  <span key={key} className="site-nav__link">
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
            {nav.map(({ key, id, label }, i) => (
              <a
                key={key}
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
