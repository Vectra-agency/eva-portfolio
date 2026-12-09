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
  onHome,
  prettyValue,
  uid,
  type SitePage,
} from "@/lib/content";
import type {
  Achievement,
  ArchiveSection,
  Content,
  DownloadItem,
  EducationItem,
  ExperienceItem,
  Path,
  Publication,
} from "@/lib/types";
import { AddButton, ItemTools, LocalizedImage, Raw, T } from "@/components/edit/Editable";
import { CertGrid, newCertificate, useZipDownload } from "./Certificates";
import {
  ArrowUpRightIcon,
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
import { contactSettings, downloadSettings, publicationSettings, recommendationSettings } from "./specs";

const style = (i: number) => ({ "--i": i }) as React.CSSProperties;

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
  return t(content.ui[`${section}Title`], "ru") || t(content.sections[section].title, "ru");
}

/**
 * Items of a section with their position in its list: on the home page the featured ones,
 * on the section's own page (`all`) every one. Visitors don't get empty ones (`visible`).
 */
function useFeatured<X extends { featured?: boolean }>(list: X[], all: boolean, visible: (x: X) => boolean) {
  const { edit } = useSite();
  const shown = (x: X) => !!edit || visible(x);
  const items = list.map((x, index) => ({ x, index })).filter(({ x }) => (all || onHome(x)) && shown(x));
  return {
    items,
    /** For ↑ ↓: they step over the items this page doesn't show. */
    order: items.map((i) => i.index),
    /** The section's page has more than the home page. */
    more: !all && list.some((x) => !onHome(x) && shown(x)),
  };
}

/** Under a section on the home page: the link to its own page, once something is only there. */
function MoreLink({ section, more }: { section: ArchiveSection; more: boolean }) {
  const { edit } = useSite();
  if (!edit && !more) return null;
  return <ArchiveLink page={section} label={["ui", `${section}Link`]} />;
}

/** The editor's tools of a featured item: ↑ ↓, "take off the home page / bring back", ⚙, ✕. */
function FeaturedTools({
  section,
  listPath,
  item,
  index,
  length,
  order,
  settings,
  what,
}: {
  section: ArchiveSection;
  listPath: Path;
  item: { featured?: boolean };
  index: number;
  length: number;
  order: number[];
  settings?: Parameters<typeof ItemTools>[0]["settings"];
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
      what={what}
    />
  );
}

function OffHomeBadge({ item, className }: { item: { featured?: boolean }; className?: string }) {
  const { edit } = useSite();
  if (!edit || onHome(item)) return null;
  return <span className={["ed-badge", className].filter(Boolean).join(" ")}>не на главной</span>;
}

/** On a section's own page with nothing in it. */
function EmptyNote({ show }: { show: boolean }) {
  const { edit } = useSite();
  return !edit && show ? <T path={["ui", "empty"]} as="p" className="muted archive-empty" /> : null;
}

/* ───────────────────────── 02 Experience ───────────────────────── */

export function ExperienceList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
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
          <li key={x.id} className={`xp__item${edit ? " ed-item" : ""}`} data-reveal style={style(i)}>
            <div className="xp__head">
              <T path={["experience", index, "org"]} as="h3" className="xp__org" placeholder="Организация" />
              <T path={["experience", index, "period"]} className="xp__period" placeholder="Период" />
            </div>
            <T path={["experience", index, "role"]} as="p" className="xp__role" placeholder="Должность" />
            <T
              path={["experience", index, "description"]}
              as="p"
              className="xp__desc"
              multiline
              placeholder="Описание (необязательно)"
            />
            <OffHomeBadge item={x} className="xp__badge" />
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
          <T path={[...base, "outlet"]} placeholder="Издание" />
          {p.date && <span>{formatMonth(p.date, locale)}</span>}
        </p>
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
        {links.length > 0 && (
          <div className="pub__langs">
            {links.map((l) => (
              <a
                key={l}
                href={p.links[l]}
                target="_blank"
                rel="noopener noreferrer"
                hrefLang={l}
                className={`chip${l === locale ? " is-current" : ""}`}
                onClick={(e) => edit && e.preventDefault()}
              >
                {LOCALE_LABELS[l]} <ArrowUpRightIcon />
              </a>
            ))}
          </div>
        )}
        {edit && links.length === 0 && <span className="ed-hint">Добавьте ссылки в ⚙ настройках</span>}
        {(edit && !onHome(p)) || ownCovers.length > 0 ? (
          <span className="pub__badges">
            <OffHomeBadge item={p} />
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

export function PublicationList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const { categories, items } = content.publications;
  const [active, setActive] = useState<string>("all");
  const { items: indexed, more } = useFeatured(items, all, (p) => !!t(p.title, locale));
  const shown = active === "all" ? indexed : indexed.filter((x) => x.x.category === active);
  const order = shown.map((x) => x.index);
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

      <div className="pubs" key={active}>
        {shown.map(({ x, index }, i) => (
          <PublicationCard key={x.id} p={x} index={index} order={order} style={style(i % 3)} />
        ))}
        {shown.length === 0 && <T path={["ui", "empty"]} as="p" className="muted pubs__empty" />}
      </div>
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

/* ───────────────────────── 04 Education + certificates ───────────────────────── */

export function EducationList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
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
              <T path={["education", index, "title"]} as="h3" className="row__title" placeholder="Направление" />
              <T path={["education", index, "place"]} as="p" className="row__sub" placeholder="Где учились" />
              <OffHomeBadge item={x} />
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

export function Education({ number }: { number: string }) {
  const { content, locale, edit } = useSite();
  const featured = content.certificates.items
    .map((cert, index) => ({ cert, index }))
    .filter((x) => x.cert.featured && (edit || hasCertificateFile(certificateFor(x.cert, locale))));

  return (
    <Section id="education" number={number}>
      <EducationList />
      {(featured.length > 0 || edit) && (
        <div className="certs-card" data-reveal>
          <div className="certs-card__head">
            <T path={["certificates", "title"]} as="h3" className="certs-card__title" />
          </div>
          <CertGrid
            items={featured}
            addLabel="Сертификат"
            onAdd={() =>
              edit?.listAdd(
                ["certificates", "items"],
                newCertificate(content.certificates.themes[0]?.id ?? "", true),
                0,
              )
            }
          />
          <ArchiveLink page="certificates" label={["certificates", "archiveLink"]} />
        </div>
      )}
    </Section>
  );
}

/* ───────────────────────── 05 Achievements ───────────────────────── */

export function newAchievement(featured: boolean): Achievement {
  return { id: uid("ach"), title: {}, description: {}, year: "", featured };
}

export function AchievementList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const list = content.achievements;
  const { items, order, more } = useFeatured(list, all, (a) => !!t(a.title, locale));
  return (
    <>
      <ul className="rows rows--large">
        {items.map(({ x, index }, i) => (
          <li key={x.id} className={`row${edit ? " ed-item" : ""}`} data-reveal style={style(i)}>
            <span className="row__icon">
              <TrophyIcon />
            </span>
            <div className="row__main">
              <T path={["achievements", index, "title"]} as="h3" className="row__title" placeholder="Достижение" />
              <T
                path={["achievements", index, "description"]}
                as="p"
                className="row__sub"
                multiline
                placeholder="Подробности (необязательно)"
              />
              <OffHomeBadge item={x} />
            </div>
            <Raw path={["achievements", index, "year"]} className="row__aside" placeholder="Год" />
            <FeaturedTools
              section="achievements"
              listPath={["achievements"]}
              item={x}
              index={index}
              length={list.length}
              order={order}
              what="достижение"
            />
          </li>
        ))}
      </ul>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Достижение" onClick={() => edit?.listAdd(["achievements"], newAchievement(!all))} />
      {!all && <MoreLink section="achievements" more={more} />}
    </>
  );
}

export function Achievements({ number }: { number: string }) {
  return (
    <Section id="achievements" number={number}>
      <AchievementList />
    </Section>
  );
}

/* ───────────────────────── 06 Recommendations ───────────────────────── */

export function Recommendations({ number }: { number: string }) {
  const { content, locale, edit, asset } = useSite();
  const list = content.recommendations;
  return (
    <Section id="recommendations" number={number}>
      <ul className="rows">
        {list.map((r, i) => {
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
              <ItemTools
                listPath={["recommendations"]}
                index={i}
                length={list.length}
                settings={recommendationSettings(["recommendations", i])}
                what="документ"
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

/* ───────────────────────── 07 Contacts ───────────────────────── */

export function Contacts({ number }: { number: string }) {
  const { content, edit } = useSite();
  const list = content.contacts;
  return (
    <Section id="contacts" number={number}>
      <ul className="contacts">
        {list.map((c, i) => {
          if (!edit && !c.value.trim()) return null;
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
              <ItemTools
                listPath={["contacts"]}
                index={i}
                length={list.length}
                settings={contactSettings(["contacts", i])}
                what="контакт"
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

/* ───────────────────────── 08 Downloads ───────────────────────── */

export function DownloadList({ all = false }: { all?: boolean }) {
  const { content, locale, edit, asset } = useSite();
  const list = content.downloads;
  const zip = useZipDownload();
  const hasCerts = content.certificates.items.some((x) => hasCertificateFile(certificateFor(x, locale)));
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
