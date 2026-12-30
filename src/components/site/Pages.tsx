"use client";

import { useEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import type { ArchiveSection, SectionId } from "@/lib/types";
import { AddButton, T } from "@/components/edit/Editable";
import { CertGrid, newCertificate, useZipDownload } from "./Certificates";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { ArrowLeftIcon, ArrowUpIcon, DownloadIcon } from "./Icons";
import {
  Achievements,
  ArchiveLink,
  Awards,
  CaseList,
  Cases,
  Contacts,
  DownloadList,
  Downloads,
  Education,
  EducationList,
  Experience,
  ExperienceList,
  PublicationList,
  Publications,
  Recommendations,
  RecordList,
} from "./Sections";
import { useSite } from "./SiteContext";
import { numberedSections } from "./visibility";
import { certificateFor, hasCertificateFile, uid } from "@/lib/content";
import { Marquee, StudioHero } from "./Studio";

/**
 * Fades blocks in as they scroll into view, and ones added later (e.g. after filtering). Nothing is
 * hidden before the script runs, and what is on screen by then stays as it is: the page is readable
 * at once, only blocks further down wait for their turn.
 */
function useReveal() {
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

function Footer() {
  const { locale, content } = useSite();
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <T path={["footer", "text"]} as="p" className="site-footer__text" />
        <a href="#top" className="site-footer__top">
          {t(content.ui.toTop, locale)} <ArrowUpIcon />
        </a>
      </div>
    </footer>
  );
}

const SECTION_COMPONENTS: Record<SectionId, (p: { number: string }) => React.ReactNode> = {
  experience: Experience,
  publications: Publications,
  cases: Cases,
  education: Education,
  achievements: Achievements,
  awards: Awards,
  recommendations: Recommendations,
  contacts: Contacts,
  downloads: Downloads,
};

export function HomePage() {
  const { content, locale, design, edit } = useSite();
  const root = useReveal();

  // In the order set in the editor. Numbers follow the wireframe (01 is the hero) and skip
  // sections hidden from visitors.
  const numbered = numberedSections(content, locale);

  return (
    <div ref={root} className={`site${edit ? " is-editing" : ""}`} id="top">
      <Header />
      <main className="page page--home" key={locale}>
        {design === "studio" ? (
          <>
            <StudioHero />
            <Marquee />
          </>
        ) : (
          <Hero />
        )}
        {numbered.map(({ id, number }) => {
          const C = SECTION_COMPONENTS[id];
          return <C key={id} number={number} />;
        })}
      </main>
      <Footer />
    </div>
  );
}

/** "Back to home" at the top of an archive page: to the section it came from. */
function BackLink({ section }: { section: SectionId }) {
  const { content, locale, edit, href } = useSite();
  return edit ? (
    <button type="button" className="back-link" onClick={() => edit.goto("home", section)}>
      <ArrowLeftIcon /> <T path={["ui", "backHome"]} />
    </button>
  ) : (
    <a href={`${href("home")}#${section}`} className="back-link">
      <ArrowLeftIcon /> {t(content.ui.backHome, locale)}
    </a>
  );
}

export function CertificatesPage() {
  const { content, locale, edit } = useSite();
  const root = useReveal();
  const zip = useZipDownload();
  const { themes, items } = content.certificates;
  const hasFile = (x: { cert: (typeof items)[number] }) => hasCertificateFile(certificateFor(x.cert, locale));
  const indexed = items.map((cert, index) => ({ cert, index })).filter((x) => edit || hasFile(x));
  const known = new Set(themes.map((th) => th.id));
  const orphans = indexed.filter((x) => !known.has(x.cert.theme));
  const groups = themes
    .map((theme, ti) => ({ theme, ti, list: indexed.filter((x) => x.cert.theme === theme.id) }))
    .filter((g) => edit || g.list.length > 0);

  const removeTheme = (ti: number) => {
    if (!edit) return;
    const theme = themes[ti];
    const used = items.some((c) => c.theme === theme.id);
    if (!confirm(`Удалить тему «${t(theme.label, "ru")}»?${used ? " Сертификаты из неё попадут в «Без темы»." : ""}`)) return;
    edit.listRemove(["certificates", "themes"], ti);
  };

  // The editor's arrows swap a topic with the one above or below it; the page follows it.
  const moveTheme = (ti: number, d: -1 | 1) => {
    if (!edit) return;
    const id = themes[ti].id;
    edit.listMove(["certificates", "themes"], ti, ti + d);
    requestAnimationFrame(() =>
      document.getElementById(`theme-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  return (
    <div ref={root} className={`site${edit ? " is-editing" : ""}`} id="top">
      <Header />
      <main className="page page--archive" key={locale}>
        <div className="archive-head">
          <BackLink section="education" />
          <T path={["ui", "archiveTitle"]} as="h1" className="archive-head__title" />
          <T path={["ui", "archiveIntro"]} as="p" className="archive-head__intro" multiline />
          <div className="archive-head__bar">
            <nav className="archive-themes" aria-label="Topics">
              {groups.map(({ theme, list }) => (
                <a key={theme.id} href={`#theme-${theme.id}`} className="chip">
                  {t(theme.label, locale) || "—"} <span className="chip__count">{list.length}</span>
                </a>
              ))}
            </nav>
            {indexed.some(hasFile) && (
              <button type="button" className="btn-outline" onClick={zip.run} disabled={zip.busy}>
                <DownloadIcon />
                {zip.busy ? t(content.ui.preparing, locale) : t(content.ui.downloadAll, locale)}
              </button>
            )}
          </div>
        </div>

        {groups.map(({ theme, ti, list }) => (
          <section key={theme.id} id={`theme-${theme.id}`} className="archive-group">
            <header className="archive-group__head" data-reveal>
              <T
                path={["certificates", "themes", ti, "label"]}
                as="h2"
                className="archive-group__title"
                placeholder="Название темы"
              />
              <span className="archive-group__count">{String(list.length).padStart(2, "0")}</span>
              {edit && (
                <span className="ed-group-order" role="group" aria-label="Место темы на странице">
                  <button
                    type="button"
                    className="ed-btn ed-btn--ghost"
                    disabled={ti === 0}
                    onClick={() => moveTheme(ti, -1)}
                    title="Поменять местами с темой выше"
                  >
                    ↑ Выше
                  </button>
                  <button
                    type="button"
                    className="ed-btn ed-btn--ghost"
                    disabled={ti === themes.length - 1}
                    onClick={() => moveTheme(ti, 1)}
                    title="Поменять местами с темой ниже"
                  >
                    ↓ Ниже
                  </button>
                </span>
              )}
              {edit && (
                <button type="button" className="ed-x" title="Удалить тему" onClick={() => removeTheme(ti)}>
                  ✕
                </button>
              )}
            </header>
            <CertGrid
              items={list}
              className="cert-grid--archive"
              addLabel="Сертификат в эту тему"
              onAdd={() => edit?.listAdd(["certificates", "items"], newCertificate(theme.id, false))}
            />
          </section>
        ))}

        {orphans.length > 0 && (
          <section className="archive-group">
            <header className="archive-group__head">
              <h2 className="archive-group__title">{edit ? "Без темы" : "—"}</h2>
            </header>
            <CertGrid items={orphans} className="cert-grid--archive" />
          </section>
        )}

        <AddButton
          label="Тема"
          onClick={() => edit?.listAdd(["certificates", "themes"], { id: uid("theme"), label: {} })}
        />
      </main>
      <Footer />
    </div>
  );
}

/** The list on a section's own page: every item, including the ones taken off the home page. */
const ARCHIVE_LISTS: Record<ArchiveSection, () => React.ReactNode> = {
  experience: () => <ExperienceList all />,
  publications: () => <PublicationList all />,
  cases: () => <CaseList all />,
  education: () => <EducationArchive />,
  achievements: () => <RecordList section="achievements" all />,
  awards: () => <RecordList section="awards" all />,
  downloads: () => <DownloadList all />,
};

/** Shown in the editor while the page has no heading yet. */
const ARCHIVE_TITLES: Record<ArchiveSection, string> = {
  experience: "Весь опыт работы",
  publications: "Все публикации",
  cases: "Все кейсы",
  education: "Всё образование",
  achievements: "Все достижения",
  awards: "Все награды",
  downloads: "Все файлы",
};

function EducationArchive() {
  const { content, locale, edit } = useSite();
  const certs = content.certificates.items.some((x) => hasCertificateFile(certificateFor(x, locale)));
  return (
    <>
      <EducationList all />
      {(edit || certs) && <ArchiveLink page="certificates" label={["certificates", "archiveLink"]} />}
    </>
  );
}

/** A section's own page (/ru/experience…): all its items, the home page shows the featured ones. */
export function ArchivePage({ section }: { section: ArchiveSection }) {
  const { content, locale, edit } = useSite();
  const root = useReveal();
  const List = ARCHIVE_LISTS[section];
  // Until the page has a heading of its own, visitors see the section's.
  const title =
    edit || t(content.ui[`${section}Title`], locale) ? ["ui", `${section}Title`] : ["sections", section, "title"];

  return (
    <div ref={root} className={`site${edit ? " is-editing" : ""}`} id="top">
      <Header />
      <main className={`page page--archive page--${section}`} key={locale}>
        <div className="archive-head">
          <BackLink section={section} />
          <T path={title} as="h1" className="archive-head__title" placeholder={ARCHIVE_TITLES[section]} />
          <T
            path={["ui", `${section}Intro`]}
            as="p"
            className="archive-head__intro"
            multiline
            placeholder="Вступление (необязательно)"
          />
        </div>
        <div className={`archive-list archive-list--${section}`}>
          <List />
        </div>
      </main>
      <Footer />
    </div>
  );
}
