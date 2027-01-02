"use client";

import { useState } from "react";
import { LOCALES, LOCALE_LABELS, formatMonth, t } from "@/lib/i18n";
import {
  certificateFor,
  contactHref,
  coverFor,
  downloadFor,
  getAt,
  hasCertificateFile,
  hasCover,
  hasDownloadFile,
  isLive,
  onHome,
  prettyValue,
  splitTags,
  uid,
  type SitePage,
} from "@/lib/content";
import type {
  Achievement,
  ArchiveSection,
  CaseStudy,
  Content,
  DownloadItem,
  EducationItem,
  ExperienceItem,
  L,
  Locale,
  LocaleFiles,
  Path,
  Publication,
} from "@/lib/types";
import { AddButton, DraftBadge, EditableImage, ItemTools, LocalizedImage, Raw, T } from "@/components/edit/Editable";
import { ATTACHMENT_ACCEPT, AttachmentList, FileChip, Gallery, LinkChip, MaterialList, TagLine, UrlInput, useFilePicker } from "./Media";
import { visibleCertificates } from "./visibility";
import { CertGrid, newCertificate, useZipDownload } from "./Certificates";
import {
  ArrowUpRightIcon,
  AwardIcon,
  BriefcaseIcon,
  CheckFileIcon,
  ChevronIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  GradIcon,
  TrophyIcon,
  CategoryIcon,
  ContactIcon,
} from "./Icons";
import { Section } from "./Section";
import { useSite } from "./SiteContext";
import { caseSettings, contactSettings, downloadSettings, publicationSettings, recommendationSettings } from "./specs";

export const style = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** "Full archive" link under a block of the home page: a folder, a label and an arrow. */
export function ArchiveLink({ page, label }: { page: Exclude<SitePage, "home">; label: Path }) {
  const { content, locale, edit, href } = useSite();
  if (edit) {
    return (
      <button type="button" className="archive-link" onClick={() => edit.goto(page)}>
        <FolderIcon />
        <T path={label} className="archive-link__label" />
        <ChevronIcon />
      </button>
    );
  }
  return (
    <a href={href(page)} className="archive-link">
      <FolderIcon />
      <span className="archive-link__label">{t(getAt(content, label), locale)}</span>
      <ChevronIcon />
    </a>
  );
}

/* ─────────── Favourites: the home page shows the featured items, the section's page all of them ─────────── */

/** The name of a section's own page, for the editor's hints. */
export function archiveName(content: Content, section: ArchiveSection): string {
  return t(content.ui[`${section}Title`], "ru") || t(content.sections[section]?.title, "ru");
}

/**
 * Items of a section with their position in its list: on the home page the featured ones,
 * on the section's own page (`all`) every one. Visitors don't get empty ones (`visible`).
 */
export function useFeatured<X extends { featured?: boolean; draft?: boolean }>(list: X[], all: boolean, visible: (x: X) => boolean) {
  const { edit } = useSite();
  const shown = (x: X) => !!edit || (isLive(x) && visible(x));
  const items = list.map((x, index) => ({ x, index })).filter(({ x }) => (all || onHome(x)) && shown(x));
  return {
    items,
    /** For the arrow keys on the drag handle: they step over the items this page doesn't show. */
    order: items.map((i) => i.index),
    /** The section's page has more than the home page. */
    more: !all && list.some((x) => !onHome(x) && shown(x)),
  };
}

/** Under a section on the home page: the link to its own page, once something is only there. */
export function MoreLink({ section, more }: { section: ArchiveSection; more: boolean }) {
  const { edit } = useSite();
  if (!edit && !more) return null;
  return <ArchiveLink page={section} label={["ui", `${section}Link`]} />;
}

/** The editor's tools of a featured item: the drag handle, "take off the home page / bring back", ⚙, ✕. */
export function FeaturedTools({
  section,
  listPath,
  item,
  index,
  length,
  order,
  settings,
  transfer,
  what,
}: {
  section: ArchiveSection;
  listPath: Path;
  item: { featured?: boolean; draft?: boolean };
  index: number;
  length: number;
  order: number[];
  settings?: Parameters<typeof ItemTools>[0]["settings"];
  transfer?: Parameters<typeof ItemTools>[0]["transfer"];
  what: string;
}) {
  const { content } = useSite();
  return (
    <ItemTools
      listPath={listPath}
      index={index}
      length={length}
      order={order}
      archive={{ featured: onHome(item), page: archiveName(content, section) }}
      settings={settings}
      transfer={transfer}
      what={what}
      draft={!!item.draft}
    />
  );
}

export function OffHomeBadge({ item, className }: { item: { featured?: boolean }; className?: string }) {
  const { edit } = useSite();
  if (!edit || onHome(item)) return null;
  return <span className={["ed-badge", className].filter(Boolean).join(" ")}>не на главной</span>;
}

/** On a section's own page with nothing in it. */
export function EmptyNote({ show }: { show: boolean }) {
  const { edit } = useSite();
  return !edit && show ? <T path={["ui", "empty"]} as="p" className="muted archive-empty" /> : null;
}

/* ───────────────────────── 02 Experience ───────────────────────── */

/**
 * The extra fields of the game portfolio (results, a logo, links and documents…): shown there, and in
 * the journalism one only once filled in.
 */
function useRich() {
  const { content } = useSite();
  return content.portfolio === "game";
}

export function ExperienceList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const rich = useRich();
  const list = content.experience;
  const { items, order, more } = useFeatured(list, all, (x) => !!(t(x.org, locale) || t(x.role, locale)));
  const add = (): ExperienceItem => ({
    id: uid("exp"),
    org: {},
    role: {},
    period: {},
    description: {},
    ...(all && { featured: false }),
  });
  return (
    <>
      <ol className="xp">
        {items.map(({ x, index }, i) => (
          <li
            key={x.id}
            className={`xp__item${edit ? " ed-item" : ""}${x.logo || (edit && rich) ? " xp__item--logo" : ""}`}
            data-reveal
            style={style(i)}
          >
            {(x.logo || (edit && rich)) && (
              <EditableImage
                path={["experience", index, "logo"]}
                kind="covers"
                alt=""
                className="xp__logo"
                empty={<span className="xp__logo-empty">Лого</span>}
              />
            )}
            <div className="xp__head">
              <T path={["experience", index, "org"]} as="h3" className="xp__org" placeholder="Организация или проект" />
              <T path={["experience", index, "period"]} className="xp__period" placeholder="Период" />
            </div>
            <T path={["experience", index, "role"]} as="p" className="xp__role" placeholder="Должность или роль" />
            <T
              path={["experience", index, "description"]}
              as="p"
              className="xp__desc"
              multiline
              placeholder="Описание работы (необязательно)"
            />
            {(rich || t(x.results, locale)) && (
              <div className="xp__results">
                {(edit || t(x.results, locale)) && <T path={["ui", "results"]} as="span" className="xp__label" />}
                <T
                  path={["experience", index, "results"]}
                  as="p"
                  className="xp__desc"
                  multiline
                  placeholder="Результаты: цифры, запуски, награды (необязательно)"
                />
              </div>
            )}
            {(edit || x.url || x.files?.length) && (
              <div className="xp__links">
                <LinkChip url={x.url} label={prettyValue("website", x.url ?? "") || "↗"} />
                {rich && <UrlInput path={["experience", index, "url"]} placeholder="Ссылка на проект или компанию" />}
                <AttachmentList path={["experience", index, "files"]} addLabel="Файл (документ, изображение, видео)" what="материал" />
              </div>
            )}
            <OffHomeBadge item={x} className="xp__badge" />
            <DraftBadge item={x} />
            <FeaturedTools
              section="experience"
              listPath={["experience"]}
              item={x}
              index={index}
              length={list.length}
              order={order}
              what="место работы"
            />
          </li>
        ))}
      </ol>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Место работы" onClick={() => edit?.listAdd(["experience"], add())} />
      {!all && <MoreLink section="experience" more={more} />}
    </>
  );
}

export function Experience({ number }: { number: string }) {
  return (
    <Section id="experience" number={number}>
      <ExperienceList />
    </Section>
  );
}

/* ───────────────────────── 03 Publications ───────────────────────── */

function PublicationCard({
  p,
  index,
  order,
  style: s,
}: {
  p: Publication;
  index: number;
  order: number[];
  style?: React.CSSProperties;
}) {
  const { content, locale, edit } = useSite();
  const rich = useRich();
  const base = ["publications", "items", index];
  const catIndex = content.publications.categories.findIndex((c) => c.id === p.category);
  const cat = content.publications.categories[catIndex];
  const links = LOCALES.filter((l) => p.links?.[l]);
  const primary = p.links?.[locale] || (links[0] && p.links[links[0]]) || "";
  // The cover in this language, or the main one.
  const cover = coverFor(p, locale);
  const ownCovers = edit ? LOCALES.filter((l) => hasCover(p.versions?.[l])) : [];

  return (
    <article className={`pub${edit ? " ed-item" : ""}`} data-reveal style={s}>
      <LocalizedImage
        base={base}
        field="cover"
        kind="covers"
        shown={{ src: cover.cover, lang: cover.lang }}
        alt=""
        className="pub__cover"
        empty={
          <div className="pub__cover-empty">
            <CategoryIcon index={Math.max(catIndex, 0)} />
          </div>
        }
      />
      <div className="pub__body">
        <p className="pub__meta">
          {cat && <span>{t(cat.label, locale)}</span>}
          <T path={[...base, "outlet"]} placeholder="Издание или площадка" />
          {p.date && <span>{formatMonth(p.date, locale)}</span>}
          {p.language && !edit && <span>{p.language}</span>}
        </p>
        {(rich || t(p.author, locale)) && (
          <p className="pub__author">
            {(edit || t(p.author, locale)) && <T path={["ui", "author"]} className="pub__author-label" />}{" "}
            <T path={[...base, "author"]} placeholder="Автор (необязательно)" />
          </p>
        )}
        <h3 className="pub__title">
          {edit || !primary ? (
            <T path={[...base, "title"]} placeholder="Заголовок публикации" />
          ) : (
            <a href={primary} target="_blank" rel="noopener noreferrer" className="pub__link">
              {t(p.title, locale)}
            </a>
          )}
        </h3>
        <T path={[...base, "description"]} as="p" className="pub__desc" multiline placeholder="Краткое описание" />
        <MaterialLinks links={p.links} files={p.files} title={p.title} />
        <MaterialList path={[...base, "materials"]} addLabel="Материал" />
        {(edit && (!onHome(p) || p.draft)) || ownCovers.length > 0 ? (
          <span className="pub__badges">
            <OffHomeBadge item={p} />
            <DraftBadge item={p} />
            {ownCovers.length > 0 && (
              <span className="ed-badge" title="У этих языков своя обложка">
                свои обложки: {ownCovers.map((l) => l.toUpperCase()).join(" · ")}
              </span>
            )}
          </span>
        ) : null}
      </div>
      <FeaturedTools
        section="publications"
        listPath={["publications", "items"]}
        item={p}
        index={index}
        length={content.publications.items.length}
        order={order}
        settings={publicationSettings(base)}
        what="публикацию"
      />
    </article>
  );
}

type Indexed<X> = { x: X; index: number };

/**
 * The page of all publications groups them by outlet, from the outlets given in the publications
 * themselves: a new outlet makes a new group. Outlets match whatever the case or spacing, in the first
 * language filled in; groups come in the order of their first publication, each keeping the list's
 * order; publications without an outlet go last.
 */
function byOutlet(list: Indexed<Publication>[], locale: Locale) {
  const groups = new Map<string, Indexed<Publication>[]>();
  for (const item of list) {
    const name = LOCALES.map((l) => item.x.outlet?.[l]?.trim()).find(Boolean) ?? "";
    const key = name.toLowerCase().replace(/\s+/g, " ");
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups]
    .sort(([a], [b]) => Number(a === "") - Number(b === ""))
    .map(([key, items]) => {
      // The name as written in the visitor's language, if a publication of the group has it.
      const named = items.find((i) => i.x.outlet?.[locale]?.trim()) ?? items[0];
      return { key, name: key ? t(named.x.outlet, locale) : "", items };
    });
}

export function PublicationList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const { categories, items } = content.publications;
  const [active, setActive] = useState<string>("all");
  const { items: indexed, more } = useFeatured(items, all, (p) => !!t(p.title, locale));
  const shown = active === "all" ? indexed : indexed.filter((x) => x.x.category === active);
  const groups = all ? byOutlet(shown, locale) : [];
  // For the arrow keys on the drag handle: the order the cards are shown in.
  const order = all ? groups.flatMap((g) => g.items.map((x) => x.index)) : shown.map((x) => x.index);
  const count = (id: string) => indexed.filter((x) => x.x.category === id).length;

  const removeCategory = (i: number) => {
    if (!edit) return;
    const cat = categories[i];
    const used = items.some((p) => p.category === cat.id);
    const rest = categories.filter((_, j) => j !== i);
    if (used && rest.length === 0) {
      edit.notify("Нельзя удалить последнюю рубрику, пока в ней есть публикации", "error");
      return;
    }
    const msg = used
      ? `Удалить рубрику «${t(cat.label, "ru")}»? Её публикации перейдут в «${t(rest[0].label, "ru")}».`
      : `Удалить рубрику «${t(cat.label, "ru")}»?`;
    if (!confirm(msg)) return;
    if (used) {
      edit.update(
        ["publications", "items"],
        items.map((p) => (p.category === cat.id ? { ...p, category: rest[0].id } : p)),
      );
    }
    edit.listRemove(["publications", "categories"], i);
    if (active === cat.id) setActive("all");
  };

  const add = (): Publication => ({
    id: uid("pub"),
    category: active !== "all" ? active : (categories[0]?.id ?? ""),
    title: {},
    outlet: {},
    date: new Date().toISOString().slice(0, 7),
    description: {},
    cover: null,
    links: {},
    ...(all && { featured: false }),
  });

  return (
    <>
      <div className="filters" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={active === "all"}
          className={`filter${active === "all" ? " is-active" : ""}`}
          onClick={() => setActive("all")}
        >
          <T path={["ui", "all"]} className="filter__label" />
          <span className="filter__count">{indexed.length}</span>
        </button>
        {categories.map((c, i) => {
          const n = count(c.id);
          if (!edit && n === 0) return null;
          return (
            <div key={c.id} className={`filter-wrap${edit ? " ed-item" : ""}`}>
              <button
                type="button"
                role="tab"
                aria-selected={active === c.id}
                className={`filter${active === c.id ? " is-active" : ""}`}
                onClick={() => setActive(c.id)}
              >
                <CategoryIcon index={i} />
                <T path={["publications", "categories", i, "label"]} className="filter__label" placeholder="Рубрика" />
                <span className="filter__count">{n}</span>
              </button>
              {edit && (
                <button type="button" className="ed-x" title="Удалить рубрику" onClick={() => removeCategory(i)}>
                  ✕
                </button>
              )}
            </div>
          );
        })}
        <AddButton
          label="Рубрика"
          onClick={() => edit?.listAdd(["publications", "categories"], { id: uid("cat"), label: {} })}
        />
      </div>

      {all && shown.length > 0 ? (
        // The genre above filters every group; a group left empty isn't shown.
        <div className="pub-groups" key={active}>
          {groups.map(({ key, name, items: list }) => (
            <section key={key || "-"} className="pub-group" aria-label={name || t(content.ui.otherOutlets, locale)}>
              {(key || groups.length > 1) && (
                <header className="archive-group__head pub-group__head" data-reveal>
                  {name || !edit ? (
                    <h2 className="archive-group__title pub-group__title">{name || t(content.ui.otherOutlets, locale)}</h2>
                  ) : (
                    <T path={["ui", "otherOutlets"]} as="h2" className="archive-group__title pub-group__title" />
                  )}
                  <span className="archive-group__count">{String(list.length).padStart(2, "0")}</span>
                </header>
              )}
              <div className="pubs">
                {list.map(({ x, index }, i) => (
                  <PublicationCard key={x.id} p={x} index={index} order={order} style={style(i % 3)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="pubs" key={active}>
          {shown.map(({ x, index }, i) => (
            <PublicationCard key={x.id} p={x} index={index} order={order} style={style(i % 3)} />
          ))}
          {shown.length === 0 && <T path={["ui", "empty"]} as="p" className="muted pubs__empty" />}
        </div>
      )}
      <AddButton label="Публикация" onClick={() => edit?.listAdd(["publications", "items"], add(), 0)} />
      {!all && <MoreLink section="publications" more={more} />}
    </>
  );
}

export function Publications({ number }: { number: string }) {
  return (
    <Section id="publications" number={number}>
      <PublicationList />
    </Section>
  );
}

/**
 * Under a publication or a case: its link in each language (↗) and its file in each language (↓,
 * e.g. the article as DOCX), the visitor's language highlighted.
 */
function MaterialLinks({ links, files, title }: { links?: Partial<Record<Locale, string>>; files?: LocaleFiles; title: L }) {
  const { content, locale, edit, asset } = useSite();
  const withLink = LOCALES.filter((l) => links?.[l]);
  const withFile = LOCALES.filter((l) => files?.[l]);
  if (withLink.length === 0 && withFile.length === 0) {
    return edit ? <span className="ed-hint">Добавьте ссылки или файлы в ⚙ настройках</span> : null;
  }
  const off = (e: React.MouseEvent) => edit && e.preventDefault();
  return (
    <div className="pub__langs">
      {withLink.map((l) => (
        <a
          key={l}
          href={links![l]}
          target="_blank"
          rel="noopener noreferrer"
          hrefLang={l}
          className={`chip${l === locale ? " is-current" : ""}`}
          onClick={off}
        >
          {LOCALE_LABELS[l]} <ArrowUpRightIcon />
        </a>
      ))}
      {withFile.map((l) => {
        const file = files![l]!;
        const ext = (file.split(".").pop() ?? "").toLowerCase();
        return (
          <a
            key={`file-${l}`}
            href={asset(file)}
            download={`${t(title, l) || "article"}.${ext}`}
            hrefLang={l}
            className={`chip chip--file${l === locale ? " is-current" : ""}`}
            title={`${t(content.ui.download, locale)} ${ext.toUpperCase()}`}
            onClick={off}
          >
            {LOCALE_LABELS[l]} <span className="chip__ext">{ext.toUpperCase()}</span> <DownloadIcon />
          </a>
        );
      })}
    </div>
  );
}

/* ───────────────────────── Case studies ───────────────────────── */

/** The parts of a case, with their heading (an interface string) and the editor's prompt. */
const CASE_PARTS = [
  ["task", "caseTask", "Задача: что нужно было сделать и для кого"],
  ["research", "caseResearch", "Исследование: как изучали тему"],
  ["sources", "caseSources", "Источники: люди, документы, данные"],
  ["contribution", "caseContribution", "Личный вклад: что сделали именно вы"],
  ["result", "caseResult", "Результат: что получилось, отклик, цифры"],
] as const;

export function newCase(featured: boolean): CaseStudy {
  return {
    id: uid("case"),
    title: {},
    outlet: {},
    date: new Date().toISOString().slice(0, 7),
    summary: {},
    skills: {},
    task: {},
    research: {},
    sources: {},
    contribution: {},
    result: {},
    cover: null,
    links: {},
    featured,
  };
}

/**
 * A case: the cover, title, summary and skills always; the parts (task, research…) once the visitor
 * presses "Expand". The editor opens with them shown, so they can be filled in.
 */
function CaseCard({ c, index, order, style: s }: { c: CaseStudy; index: number; order: number[]; style?: React.CSSProperties }) {
  const { content, locale, edit } = useSite();
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? !!edit;
  const base = ["cases", index];
  const cover = coverFor(c, locale);
  const primary = c.links?.[locale] || Object.values(c.links ?? {}).find(Boolean) || "";
  const parts = CASE_PARTS.filter(([key]) => edit || t(c[key], locale));
  const skills = splitTags(t(c.skills, locale));
  const ownCovers = edit ? LOCALES.filter((l) => hasCover(c.versions?.[l])) : [];
  const moreId = `${c.id}-parts`;

  return (
    <article className={`case${edit ? " ed-item" : ""}${!edit && !cover.cover ? " case--text" : ""}`} data-reveal style={s}>
      {(edit || cover.cover) && (
        <LocalizedImage
          base={base}
          field="cover"
          kind="covers"
          shown={{ src: cover.cover, lang: cover.lang }}
          alt=""
          className="case__cover"
          empty={
            <div className="case__cover-empty">
              <BriefcaseIcon />
            </div>
          }
        />
      )}
      <div className="case__body">
        <p className="case__meta">
          <T path={[...base, "outlet"]} placeholder="Где опубликовано или для кого" />
          {c.date && <span>{formatMonth(c.date, locale)}</span>}
        </p>
        <h3 className="case__title">
          {edit || !primary ? (
            <T path={[...base, "title"]} placeholder="Название кейса" />
          ) : (
            <a href={primary} target="_blank" rel="noopener noreferrer" className="case__link">
              {t(c.title, locale)}
            </a>
          )}
        </h3>
        <T path={[...base, "summary"]} as="p" className="case__summary" multiline placeholder="Коротко: о чём кейс" />
        {edit ? (
          <div className="case__skills">
            <T path={[...base, "skills"]} placeholder="Компетенции через « · »" />
            <span className="ed-hint">Профессиональные компетенции: разделяйте точкой «·»</span>
          </div>
        ) : (
          skills.length > 0 && (
            <ul className="case__skills">
              {skills.map((skill, i) => (
                <li key={i}>{skill}</li>
              ))}
            </ul>
          )
        )}
        <MaterialLinks links={c.links} files={c.files} title={c.title} />
        <MaterialList path={[...base, "materials"]} addLabel="Материал" />
        {(edit && (!onHome(c) || c.draft)) || ownCovers.length > 0 ? (
          <span className="pub__badges">
            <OffHomeBadge item={c} />
            <DraftBadge item={c} />
            {ownCovers.length > 0 && (
              <span className="ed-badge" title="У этих языков своя обложка">
                свои обложки: {ownCovers.map((l) => l.toUpperCase()).join(" · ")}
              </span>
            )}
          </span>
        ) : null}
        {parts.length > 0 && (
          <>
            <button
              type="button"
              className={`case__toggle${open ? " is-open" : ""}`}
              aria-expanded={open}
              aria-controls={moreId}
              onClick={() => setToggled(!open)}
              title={edit ? "Стрелка открывает и закрывает части кейса; текст кнопки можно поправить" : undefined}
            >
              {edit ? (
                <T path={["ui", open ? "caseLess" : "caseMore"]} placeholder={open ? "Свернуть" : "Развернуть"} />
              ) : (
                <span>{t(content.ui[open ? "caseLess" : "caseMore"], locale)}</span>
              )}
              <ChevronIcon />
            </button>
            <div className="case__more" id={moreId} hidden={!open}>
              <dl className="case__parts">
                {parts.map(([key, label, prompt]) => (
                  <div key={key} className="case__part">
                    <T path={["ui", label]} as="dt" className="case__label" />
                    <T path={[...base, key]} as="dd" className="case__text" multiline placeholder={prompt} />
                  </div>
                ))}
              </dl>
            </div>
          </>
        )}
      </div>
      <FeaturedTools
        section="cases"
        listPath={["cases"]}
        item={c}
        index={index}
        length={(content.cases ?? []).length}
        order={order}
        settings={caseSettings(base)}
        what="кейс"
      />
    </article>
  );
}

export function CaseList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const list = content.cases ?? [];
  const { items, order, more } = useFeatured(list, all, (c) => !!t(c.title, locale));
  return (
    <>
      <div className="cases">
        {items.map(({ x, index }, i) => (
          <CaseCard key={x.id} c={x} index={index} order={order} style={style(i)} />
        ))}
      </div>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Кейс" onClick={() => edit?.listAdd(["cases"], newCase(!all))} />
      {!all && <MoreLink section="cases" more={more} />}
    </>
  );
}

export function Cases({ number }: { number: string }) {
  return (
    <Section id="cases" number={number}>
      <CaseList />
    </Section>
  );
}

/* ───────────────────────── 04 Education + certificates ───────────────────────── */

export function EducationList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const rich = useRich();
  const list = content.education;
  const { items, order, more } = useFeatured(list, all, (e) => !!t(e.title, locale));
  const add = (): EducationItem => ({ id: uid("edu"), title: {}, place: {}, period: "", ...(all && { featured: false }) });
  return (
    <>
      <ul className="rows">
        {items.map(({ x, index }, i) => (
          <li key={x.id} className={`row${edit ? " ed-item" : ""}`} data-reveal style={style(i)}>
            <span className="row__icon">
              <GradIcon />
            </span>
            <div className="row__main">
              <T path={["education", index, "title"]} as="h3" className="row__title" placeholder={rich ? "Курс или направление" : "Направление"} />
              <T
                path={["education", index, "place"]}
                as="p"
                className="row__sub"
                placeholder={rich ? "Учебное заведение или площадка" : "Где учились"}
              />
              {(rich || t(x.program, locale)) && (
                <T path={["education", index, "program"]} as="p" className="row__sub row__program" multiline placeholder="Программа (необязательно)" />
              )}
              {(rich || t(x.skills, locale)) && (
                <TagLine path={["education", index, "skills"]} className="row__tags" placeholder="Полученные навыки через « · »" />
              )}
              {(rich || x.url || x.file) && (
                <div className="row__links">
                  <FileChip file={x.file} label={t(content.ui.documents, locale) || "PDF"} />
                  <LinkChip url={x.url} label={prettyValue("website", x.url ?? "")} />
                  {edit && <EducationFileButton index={index} file={x.file ?? null} />}
                  <UrlInput path={["education", index, "url"]} placeholder="Ссылка на курс" />
                </div>
              )}
              <MaterialList path={["education", index, "materials"]} addLabel="Материал" className="row__materials" />
              <OffHomeBadge item={x} />
              <DraftBadge item={x} />
            </div>
            <Raw path={["education", index, "period"]} className="row__aside" placeholder="Годы" />
            <FeaturedTools
              section="education"
              listPath={["education"]}
              item={x}
              index={index}
              length={list.length}
              order={order}
              what="запись об образовании"
            />
          </li>
        ))}
      </ul>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Образование" onClick={() => edit?.listAdd(["education"], add())} />
      {!all && <MoreLink section="education" more={more} />}
    </>
  );
}

/** The diploma or certificate of completion of a course. */
function EducationFileButton({ index, file }: { index: number; file: string | null }) {
  const { edit } = useSite();
  const picker = useFilePicker(ATTACHMENT_ACCEPT);
  if (!edit) return null;
  return (
    <>
      <button
        type="button"
        className="ed-btn"
        disabled={picker.busy}
        onClick={() => picker.open(async (f, progress) => edit.update(["education", index, "file"], await edit.upload(f, "files", progress)))}
      >
        {picker.busy ? "Загрузка…" : file ? "Заменить документ" : "+ Документ о завершении"}
      </button>
      {file && (
        <button type="button" className="ed-btn" onClick={() => edit.update(["education", index, "file"], null)}>
          Убрать документ
        </button>
      )}
      {picker.element}
    </>
  );
}

/** The chosen certificates of the home page (`featured`), with the link to all of them. */
function FeaturedCertificates() {
  const { content, locale, edit } = useSite();
  const featured = content.certificates.items
    .map((cert, index) => ({ cert, index }))
    .filter((x) => x.cert.featured && (edit || (isLive(x.cert) && hasCertificateFile(certificateFor(x.cert, locale)))));
  if (featured.length === 0 && !edit) return null;
  return (
    <div className="certs-card" data-reveal>
      <div className="certs-card__head">
        <T path={["certificates", "title"]} as="h3" className="certs-card__title" />
      </div>
      <CertGrid
        items={featured}
        addLabel="Сертификат"
        onAdd={() =>
          edit?.listAdd(["certificates", "items"], newCertificate(content.certificates.themes[0]?.id ?? "", true), 0)
        }
      />
      <ArchiveLink page="certificates" label={["certificates", "archiveLink"]} />
    </div>
  );
}

/** The game portfolio's certificates: a section of their own (the journalism one shows them under education). */
export function CertificatesSection({ number }: { number: string }) {
  return (
    <Section id="certificates" number={number}>
      <FeaturedCertificates />
    </Section>
  );
}

export function Education({ number }: { number: string }) {
  const { content } = useSite();
  return (
    <Section id="education" number={number}>
      <EducationList />
      {content.portfolio !== "game" && <FeaturedCertificates />}
    </Section>
  );
}

/* ───────────────────────── 05 Achievements, 06 Awards ───────────────────────── */

/** Achievements and awards are lists of the same records; an item can be moved from one to the other. */
type RecordSection = "achievements" | "awards";

const RECORDS: Record<
  RecordSection,
  { icon: () => React.ReactNode; placeholder: string; add: string; what: string; other: RecordSection; to: string }
> = {
  achievements: {
    icon: () => <TrophyIcon />,
    placeholder: "Достижение",
    add: "Достижение",
    what: "достижение",
    other: "awards",
    to: "Награды",
  },
  awards: {
    icon: () => <AwardIcon />,
    placeholder: "Награда",
    add: "Награда",
    what: "награду",
    other: "achievements",
    to: "Достижения",
  },
};

/** The diploma of an award or an achievement. */
function RecordFileButton({ section, index, file }: { section: RecordSection; index: number; file: string | null }) {
  const { edit } = useSite();
  const picker = useFilePicker(ATTACHMENT_ACCEPT);
  if (!edit) return null;
  return (
    <>
      <button
        type="button"
        className="ed-btn"
        disabled={picker.busy}
        onClick={() => picker.open(async (f, progress) => edit.update([section, index, "file"], await edit.upload(f, "files", progress)))}
      >
        {picker.busy ? "Загрузка…" : file ? "Заменить диплом" : "+ Диплом / сертификат"}
      </button>
      {file && (
        <button type="button" className="ed-btn" onClick={() => edit.update([section, index, "file"], null)}>
          Убрать
        </button>
      )}
      {picker.element}
    </>
  );
}

export function newRecord(prefix: string, featured: boolean): Achievement {
  return { id: uid(prefix), title: {}, description: {}, year: "", featured };
}

export function RecordList({ section, all = false }: { section: RecordSection; all?: boolean }) {
  const { content, locale, edit } = useSite();
  const rich = useRich();
  const list: Achievement[] = content[section] ?? [];
  const spec = RECORDS[section];
  const { items, order, more } = useFeatured(list, all, (a) => !!t(a.title, locale));

  const transfer = (x: Achievement, index: number) => ({
    title: `Перенести в раздел «${spec.to}»`,
    run: () => {
      if (!edit) return;
      edit.listRemove([section], index);
      edit.listAdd([spec.other], x, 0);
      edit.notify(`Перенесено в раздел «${spec.to}» — в начало списка`);
    },
  });

  return (
    <>
      <ul className="rows rows--large">
        {items.map(({ x, index }, i) => (
          <li key={x.id} className={`row${edit ? " ed-item" : ""}`} data-reveal style={style(i)}>
            <span className="row__icon">{spec.icon()}</span>
            <div className="row__main">
              <T path={[section, index, "title"]} as="h3" className="row__title" placeholder={spec.placeholder} />
              {(rich || t(x.organizer, locale) || t(x.place, locale)) && (
                <p className="row__sub row__facts">
                  <T path={[section, index, "organizer"]} placeholder="Организатор" />
                  <T path={[section, index, "place"]} className="row__place" placeholder="Место или номинация" />
                </p>
              )}
              <T
                path={[section, index, "description"]}
                as="p"
                className="row__sub"
                multiline
                placeholder="Подробности (необязательно)"
              />
              {(rich || x.file || x.url) && (
                <div className="row__links">
                  <FileChip file={x.file} label={t(content.ui.documents, locale) || "PDF"} />
                  <LinkChip url={x.url} label={t(content.ui.officialPage, locale) || "↗"} />
                  {edit && <RecordFileButton section={section} index={index} file={x.file ?? null} />}
                  <UrlInput path={[section, index, "url"]} placeholder="Официальная ссылка" />
                </div>
              )}
              {(rich || (x.photos?.length ?? 0) > 0) && (
                <Gallery path={[section, index, "photos"]} className="gallery--small" addLabel="Фото" what="фото" />
              )}
              <MaterialList path={[section, index, "materials"]} addLabel="Материал" className="row__materials" />
              <OffHomeBadge item={x} />
              <DraftBadge item={x} />
            </div>
            <Raw path={[section, index, "year"]} className="row__aside" placeholder="Год" />
            <FeaturedTools
              section={section}
              listPath={[section]}
              item={x}
              index={index}
              length={list.length}
              order={order}
              transfer={transfer(x, index)}
              what={spec.what}
            />
          </li>
        ))}
      </ul>
      <EmptyNote show={all && items.length === 0} />
      <AddButton
        label={spec.add}
        onClick={() => edit?.listAdd([section], newRecord(section === "awards" ? "award" : "ach", !all))}
      />
      {!all && <MoreLink section={section} more={more} />}
    </>
  );
}

export function Achievements({ number }: { number: string }) {
  return (
    <Section id="achievements" number={number}>
      <RecordList section="achievements" />
    </Section>
  );
}

export function Awards({ number }: { number: string }) {
  return (
    <Section id="awards" number={number}>
      <RecordList section="awards" />
    </Section>
  );
}

/* ───────────────────────── 07 Recommendations ───────────────────────── */

export function Recommendations({ number }: { number: string }) {
  const { content, locale, edit, asset } = useSite();
  const list = content.recommendations;
  return (
    <Section id="recommendations" number={number}>
      <ul className="rows">
        {list.map((r, i) => {
          if (!edit && !isLive(r)) return null;
          const link = r.file ? asset(r.file) : r.url.trim();
          return (
            <li key={r.id} className={`row${edit ? " ed-item" : ""}`} data-reveal style={style(i)}>
              <span className="row__icon">
                <CheckFileIcon />
              </span>
              <div className="row__main">
                <T path={["recommendations", i, "title"]} as="h3" className="row__title" placeholder="Документ" />
                <T
                  path={["recommendations", i, "description"]}
                  as="p"
                  className="row__sub"
                  multiline
                  placeholder="Описание"
                />
              </div>
              {link && !edit && (
                <a href={link} target="_blank" rel="noopener noreferrer" className="row__action">
                  {t(content.ui.read, locale)} <ArrowUpRightIcon />
                </a>
              )}
              {link && edit && (
                <span className="row__action">
                  <T path={["ui", "read"]} /> <ArrowUpRightIcon />
                </span>
              )}
              <ItemTools
                listPath={["recommendations"]}
                index={i}
                length={list.length}
                settings={recommendationSettings(["recommendations", i])}
                what="документ"
                draft={!!r.draft}
              />
            </li>
          );
        })}
      </ul>
      <AddButton
        label="Документ"
        onClick={() =>
          edit?.listAdd(["recommendations"], { id: uid("rec"), title: {}, description: {}, file: null, url: "" })
        }
      />
    </Section>
  );
}

/* ───────────────────────── 08 Contacts ───────────────────────── */

export function Contacts({ number }: { number: string }) {
  const { content, edit } = useSite();
  const list = content.contacts;
  return (
    <Section id="contacts" number={number}>
      <ul className="contacts">
        {list.map((c, i) => {
          if (!edit && (!c.value.trim() || !isLive(c))) return null;
          const href = contactHref(c.type, c.value);
          const external = !href.startsWith("mailto:") && !href.startsWith("tel:");
          const inner = (
            <>
              <span className="contact__icon">
                <ContactIcon type={c.type} />
              </span>
              <span className="contact__text">
                <T path={["contacts", i, "label"]} className="contact__label" placeholder="Подпись" />
                <span className="contact__value">{prettyValue(c.type, c.value) || "—"}</span>
              </span>
              <ArrowUpRightIcon className="icon contact__arrow" />
            </>
          );
          return (
            <li key={c.id} className={edit ? "ed-item" : ""} data-reveal style={style(i)}>
              {edit ? (
                <div className="contact">{inner}</div>
              ) : (
                <a
                  className="contact"
                  href={href}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  {inner}
                </a>
              )}
              <DraftBadge item={c} />
              <ItemTools
                listPath={["contacts"]}
                index={i}
                length={list.length}
                settings={contactSettings(["contacts", i])}
                what="контакт"
                draft={!!c.draft}
              />
            </li>
          );
        })}
      </ul>
      <AddButton
        label="Контакт"
        onClick={() => edit?.listAdd(["contacts"], { id: uid("contact"), type: "website", label: {}, value: "" })}
      />
    </Section>
  );
}

/* ───────────────────────── 09 Downloads ───────────────────────── */

export function DownloadList({ all = false }: { all?: boolean }) {
  const { content, locale, edit, asset } = useSite();
  const list = content.downloads;
  const zip = useZipDownload();
  const hasCerts = visibleCertificates(content, locale).length > 0;
  const visible = (d: DownloadItem) =>
    d.kind === "certificates-zip" ? hasCerts : hasDownloadFile(downloadFor(d, locale));
  const { items, order, more } = useFeatured(list, all, visible);
  const add = (): DownloadItem => ({
    id: uid("dl"),
    title: {},
    format: "PDF",
    kind: "file",
    file: null,
    url: "",
    ...(all && { featured: false }),
  });

  return (
    <>
      <ul className="downloads">
        {items.map(({ x: d, index }, i) => {
          const isZip = d.kind === "certificates-zip";
          // The file in this language, or the main one.
          const shown = downloadFor(d, locale);
          const link = shown.file ? asset(shown.file) : shown.url;
          const ext = (shown.file ?? shown.url).split("?")[0].split(".").pop();
          const own = edit && !isZip ? LOCALES.filter((l) => hasDownloadFile(d.versions?.[l])) : [];
          const inner = (
            <>
              <span className="dl__icon">
                <FileIcon />
              </span>
              <span className="dl__main">
                <T path={["downloads", index, "title"]} className="dl__title" placeholder="Название файла" />
                <span className="dl__format">
                  {isZip && zip.busy ? t(content.ui.preparing, locale) : d.format}
                </span>
              </span>
              <span className="dl__action">
                <DownloadIcon />
              </span>
            </>
          );
          let node;
          if (edit) {
            node = (
              <div className="dl">
                {inner}
                {!isZip && !link && <span className="ed-badge">нет файла — скрыто на сайте</span>}
                <OffHomeBadge item={d} />
                <DraftBadge item={d} />
                {own.length > 0 && (
                  <span className="ed-badge" title="У этих языков свой файл">
                    свои файлы: {own.map((l) => l.toUpperCase()).join(" · ")}
                  </span>
                )}
              </div>
            );
          } else if (isZip) {
            node = (
              <button type="button" className="dl" onClick={zip.run} aria-busy={zip.busy}>
                {inner}
              </button>
            );
          } else if (shown.file) {
            node = (
              <a className="dl" href={link} download={`${t(d.title, locale) || "file"}.${ext}`}>
                {inner}
              </a>
            );
          } else {
            node = (
              <a className="dl" href={link} target="_blank" rel="noopener noreferrer">
                {inner}
              </a>
            );
          }
          return (
            <li key={d.id} className={edit ? "ed-item" : ""} data-reveal style={style(i)}>
              {node}
              <FeaturedTools
                section="downloads"
                listPath={["downloads"]}
                item={d}
                index={index}
                length={list.length}
                order={order}
                settings={downloadSettings(["downloads", index])}
                what="файл"
              />
            </li>
          );
        })}
      </ul>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Файл" onClick={() => edit?.listAdd(["downloads"], add())} />
      {!all && <MoreLink section="downloads" more={more} />}
    </>
  );
}

export function Downloads({ number }: { number: string }) {
  return (
    <Section id="downloads" number={number}>
      <DownloadList />
    </Section>
  );
}
