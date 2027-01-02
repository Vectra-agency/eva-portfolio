"use client";

import { t } from "@/lib/i18n";
import type { ArchiveSection, SectionId } from "@/lib/types";
import { AddButton, T } from "@/components/edit/Editable";
import { CertGrid, newCertificate, useZipDownload } from "./Certificates";
import { BackLink, PageShell } from "./Chrome";
import { About, GameList, Games } from "./Games";
import { GameCaseList, GameCases } from "./GameCases";
import { Hero } from "./Hero";
import { DownloadIcon } from "./Icons";
import {
  Achievements,
  ArchiveLink,
  Awards,
  CaseList,
  Cases,
  CertificatesSection,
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
import { numberedSections, visibleCertificates } from "./visibility";
import { certificateFor, customIdOf, hasCertificateFile, isLive, uid } from "@/lib/content";
import { AddSectionButton, CustomSectionBlock } from "./CustomSections";
import { Marquee, StudioHero } from "./Studio";

type SectionComponent = (p: { number: string }) => React.ReactNode;

/** The sections of each portfolio's home page; "cases" of the game one are pages of their own. */
const SECTION_COMPONENTS: Record<SectionId, SectionComponent> = {
  about: About,
  experience: Experience,
  games: Games,
  publications: Publications,
  cases: Cases,
  education: Education,
  certificates: CertificatesSection,
  achievements: Achievements,
  awards: Awards,
  recommendations: Recommendations,
  contacts: Contacts,
  downloads: Downloads,
};

export function HomePage() {
  const { content, locale, design } = useSite();
  const game = content.portfolio === "game";

  // In the order set in the editor. Numbers follow the wireframe (01 is the hero) and skip
  // sections hidden from visitors.
  const numbered = numberedSections(content, locale);

  return (
    <PageShell main="page--home">
      {design === "studio" ? (
        <>
          <StudioHero />
          <Marquee />
        </>
      ) : (
        <Hero />
      )}
      {numbered.map(({ id, number }) => {
        if (customIdOf(id)) return <CustomSectionBlock key={id} sectionKey={id} number={number} />;
        const C = game && id === "cases" ? GameCases : SECTION_COMPONENTS[id as SectionId];
        return <C key={id} number={number} />;
      })}
      <AddSectionButton />
    </PageShell>
  );
}

export function CertificatesPage() {
  const { content, locale, edit } = useSite();
  const zip = useZipDownload();
  const { themes, items } = content.certificates;
  const hasFile = (x: { cert: (typeof items)[number] }) => isLive(x.cert) && hasCertificateFile(certificateFor(x.cert, locale));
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
    <PageShell main="page--archive">
        <div className="archive-head">
          <BackLink hash={content.portfolio === "game" ? "certificates" : "education"} />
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
                {zip.busy ? t(content.ui.preparing, locale) : edit ? <T path={["ui", "downloadAll"]} /> : t(content.ui.downloadAll, locale)}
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
    </PageShell>
  );
}

/** The list on a section's own page: every item, including the ones taken off the home page. */
const ARCHIVE_LISTS: Record<ArchiveSection, (p: { game: boolean }) => React.ReactNode> = {
  experience: () => <ExperienceList all />,
  games: () => <GameList all />,
  publications: () => <PublicationList all />,
  cases: ({ game }) => (game ? <GameCaseList all /> : <CaseList all />),
  education: () => <EducationArchive />,
  achievements: () => <RecordList section="achievements" all />,
  awards: () => <RecordList section="awards" all />,
  downloads: () => <DownloadList all />,
};

/** Shown in the editor while the page has no heading yet. */
const ARCHIVE_TITLES: Record<ArchiveSection, string> = {
  experience: "Весь опыт работы",
  games: "Все игры",
  publications: "Все публикации",
  cases: "Все кейсы",
  education: "Всё образование",
  achievements: "Все достижения",
  awards: "Все награды",
  downloads: "Все файлы",
};

function EducationArchive() {
  const { content, locale, edit } = useSite();
  const certs = visibleCertificates(content, locale).length > 0;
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
  const List = ARCHIVE_LISTS[section];
  // Until the page has a heading of its own, visitors see the section's.
  const title =
    edit || t(content.ui[`${section}Title`], locale) ? ["ui", `${section}Title`] : ["sections", section, "title"];

  return (
    <PageShell main={`page--archive page--${section}`}>
        <div className="archive-head">
          <BackLink hash={section} />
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
          <List game={content.portfolio === "game"} />
        </div>
    </PageShell>
  );
}

export { GamePage } from "./Games";
export { CustomArchivePage } from "./CustomSections";
export { GameCasePage } from "./GameCases";
