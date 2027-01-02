"use client";

import { formatMonth, t } from "@/lib/i18n";
import { isLive, onHome, splitTags, thisMonth, uid } from "@/lib/content";
import type { CaseBlock, CaseBlockType, GameCase, L, Path, TableRow } from "@/lib/types";
import { AddButton, DraftBadge, EditableImage, Img, ItemTools, Raw, T } from "@/components/edit/Editable";
import { BackLink, PageLink, PageShell } from "./Chrome";
import {
  ArrowUpRightIcon,
  BriefcaseIcon,
  ChartIcon,
  ChevronIcon,
  FileIcon,
  GamepadIcon,
  ImageIcon,
  LinkIcon,
  QuoteIcon,
  TableIcon,
  TextIcon,
  VideoIcon,
} from "./Icons";
import { AttachmentList, EditableVideo, Gallery, MaterialList, TagLine, hasVideo } from "./Media";
import { Section } from "./Section";
import { EmptyNote, FeaturedTools, MoreLink, OffHomeBadge, style, useFeatured } from "./Sections";
import { useSite } from "./SiteContext";
import { gameCaseSettings } from "./specs";

/* ───────────────────────── Blocks ───────────────────────── */

/** What a new case starts with: the usual parts of a game case, each one optional. */
const PRESET: [CaseBlockType, L][] = [
  ["text", { ru: "Задача", en: "Challenge", ko: "과제" }],
  ["text", { ru: "Концепция", en: "Concept", ko: "콘셉트" }],
  ["text", { ru: "Процесс", en: "Process", ko: "과정" }],
  ["text", { ru: "Тестирование", en: "Playtesting", ko: "테스트" }],
  ["text", { ru: "Результаты", en: "Results", ko: "결과" }],
  ["stats", { ru: "Статистика", en: "Numbers", ko: "통계" }],
  ["quotes", { ru: "Отзывы", en: "Feedback", ko: "피드백" }],
];

const BLOCK_TYPES: { type: CaseBlockType; label: string; icon: React.ReactNode }[] = [
  { type: "text", label: "Текст", icon: <TextIcon /> },
  { type: "images", label: "Фото", icon: <ImageIcon /> },
  { type: "video", label: "Видео", icon: <VideoIcon /> },
  { type: "table", label: "Таблица", icon: <TableIcon /> },
  { type: "stats", label: "Цифры", icon: <ChartIcon /> },
  { type: "links", label: "Ссылки", icon: <LinkIcon /> },
  { type: "files", label: "PDF и файлы", icon: <FileIcon /> },
  { type: "quotes", label: "Отзывы", icon: <QuoteIcon /> },
];

const cell = (): L => ({});
const row = (n: number): TableRow => ({ id: uid("row"), cells: Array.from({ length: n }, cell) });

export function newBlock(type: CaseBlockType, heading: L = {}): CaseBlock {
  const id = uid("block");
  switch (type) {
    case "text":
      return { id, type, heading, text: {} };
    case "images":
      return { id, type, heading, images: [] };
    case "video":
      return { id, type, heading, video: { mp4: null, webm: null, poster: null, url: "" }, caption: {} };
    case "table":
      return { id, type, heading, rows: [row(3), row(3)] };
    case "stats":
      return { id, type, heading, items: [] };
    case "links":
      return { id, type, heading, items: [] };
    case "files":
      return { id, type, heading, files: [] };
    case "quotes":
      return { id, type, heading, items: [] };
  }
}

export function newGameCase(featured: boolean): GameCase {
  return {
    id: uid("gcase"),
    slug: "",
    title: {},
    summary: {},
    skills: {},
    date: thisMonth(),
    cover: null,
    game: "",
    blocks: PRESET.map(([type, heading]) => newBlock(type, heading)),
    featured,
  };
}

/** Whether a block has anything for visitors. */
function blockFilled(b: CaseBlock, has: (v: L | undefined) => boolean): boolean {
  switch (b.type) {
    case "text":
      return has(b.text);
    case "images":
      return b.images.some((x) => x.image);
    case "video":
      return hasVideo(b.video);
    case "table":
      return b.rows.some((r) => r.cells.some(has));
    case "stats":
      return b.items.some((x) => x.value.trim() || has(x.label));
    case "links":
      return b.items.some((x) => x.url.trim());
    case "files":
      return b.files.some((x) => x.file || x.url.trim() || Object.values(x.versions ?? {}).some((v) => v?.file || v?.url?.trim()));
    case "quotes":
      return b.items.some((x) => has(x.text));
  }
}

function TableBlock({ path, rows }: { path: Path; rows: TableRow[] }) {
  const { locale, edit } = useSite();
  const cols = Math.max(1, ...rows.map((r) => r.cells.length));
  if (!edit) {
    const filled = rows.filter((r) => r.cells.some((c) => t(c, locale)));
    if (filled.length === 0) return null;
    const [head, ...body] = filled;
    const cells = (r: TableRow) => Array.from({ length: cols }, (_, i) => t(r.cells[i], locale));
    return (
      <div className="case-table">
        <table>
          <thead>
            <tr>
              {cells(head).map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((r) => (
              <tr key={r.id}>
                {cells(r).map((c, i) => (
                  <td key={i}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const setRows = (next: TableRow[]) => edit.update(path, next);
  return (
    <div className="case-table case-table--edit">
      <table>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={r.id}>
              {Array.from({ length: cols }, (_, ci) => {
                const Tag = ri === 0 ? "th" : "td";
                return (
                  <Tag key={ci}>
                    <T path={[...path, ri, "cells", ci]} placeholder={ri === 0 ? "Заголовок" : "—"} />
                  </Tag>
                );
              })}
              <td className="case-table__tool">
                <button
                  type="button"
                  className="ed-x"
                  title="Удалить строку"
                  disabled={rows.length < 2}
                  onClick={() => setRows(rows.filter((_, i) => i !== ri))}
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="case-table__bar">
        <button type="button" className="ed-btn" onClick={() => setRows([...rows, row(cols)])}>
          + Строка
        </button>
        <button
          type="button"
          className="ed-btn"
          onClick={() => setRows(rows.map((r) => ({ ...r, cells: [...Array.from({ length: cols }, (_, i) => r.cells[i] ?? cell()), cell()] })))}
        >
          + Столбец
        </button>
        <button
          type="button"
          className="ed-btn"
          disabled={cols < 2}
          onClick={() => setRows(rows.map((r) => ({ ...r, cells: r.cells.slice(0, cols - 1) })))}
        >
          − Последний столбец
        </button>
        <span className="ed-hint">Первая строка — заголовки столбцов.</span>
      </div>
    </div>
  );
}

function BlockBody({ b, path, title }: { b: CaseBlock; path: Path; title: string }) {
  const { locale, edit } = useSite();
  switch (b.type) {
    case "text":
      return <T path={[...path, "text"]} as="div" className="case-block__text" multiline placeholder="Текст блока" />;
    case "images":
      return <Gallery path={[...path, "images"]} className="gallery--case" addLabel="Фото" what="фото" />;
    case "video":
      return (
        <>
          <EditableVideo path={[...path, "video"]} ratio="16 / 9" label="Видео" title={t(b.heading, locale) || title} />
          <T path={[...path, "caption"]} as="p" className="case-block__caption" placeholder="Подпись к видео (необязательно)" />
        </>
      );
    case "table":
      return <TableBlock path={[...path, "rows"]} rows={b.rows} />;
    case "stats":
      return (
        <>
          <ul className="stats">
            {b.items.map((x, i) =>
              edit || x.value.trim() || t(x.label, locale) ? (
                <li key={x.id} className={`stat${edit ? " ed-item" : ""}`}>
                  <Raw path={[...path, "items", i, "value"]} className="stat__value" placeholder="12 000" />
                  <T path={[...path, "items", i, "label"]} className="stat__label" placeholder="что это: игроков, оценка, время…" />
                  <ItemTools listPath={[...path, "items"]} index={i} length={b.items.length} what="показатель" />
                </li>
              ) : null,
            )}
          </ul>
          <AddButton label="Показатель" onClick={() => edit?.listAdd([...path, "items"], { id: uid("stat"), value: "", label: {} })} />
        </>
      );
    case "links":
      return (
        <>
          <ul className="case-links">
            {b.items.map((x, i) =>
              edit ? (
                <li key={x.id} className="case-link ed-item">
                  <LinkIcon />
                  <T path={[...path, "items", i, "label"]} placeholder="Текст ссылки" />
                  <input
                    type="url"
                    className="ed-inline-input"
                    value={x.url}
                    placeholder="https://…"
                    onChange={(e) => edit.update([...path, "items", i, "url"], e.target.value)}
                  />
                  <ItemTools listPath={[...path, "items"]} index={i} length={b.items.length} what="ссылку" />
                </li>
              ) : x.url.trim() ? (
                <li key={x.id}>
                  <a className="case-link" href={x.url} target="_blank" rel="noopener noreferrer">
                    <LinkIcon />
                    <span>{t(x.label, locale) || x.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
                    <ArrowUpRightIcon />
                  </a>
                </li>
              ) : null,
            )}
          </ul>
          <AddButton label="Ссылка" onClick={() => edit?.listAdd([...path, "items"], { id: uid("lnk"), label: {}, url: "" })} />
        </>
      );
    case "files":
      return <AttachmentList path={[...path, "files"]} addLabel="PDF или файл" />;
    case "quotes":
      return (
        <>
          <div className="quotes">
            {b.items.map((x, i) =>
              edit || t(x.text, locale) ? (
                <figure key={x.id} className={`quote${edit ? " ed-item" : ""}`}>
                  <QuoteIcon />
                  <T path={[...path, "items", i, "text"]} as="blockquote" className="quote__text" multiline placeholder="Текст отзыва" />
                  <figcaption className="quote__by">
                    <T path={[...path, "items", i, "author"]} className="quote__author" placeholder="Кто: игрок, тестировщик, издатель" />
                    <T path={[...path, "items", i, "source"]} className="quote__source" placeholder="Где: площадка, плейтест" />
                  </figcaption>
                  <ItemTools listPath={[...path, "items"]} index={i} length={b.items.length} what="отзыв" />
                </figure>
              ) : null,
            )}
          </div>
          <AddButton label="Отзыв" onClick={() => edit?.listAdd([...path, "items"], { id: uid("q"), text: {}, author: {}, source: {} })} />
        </>
      );
  }
}

/* ───────────────────────── Cards ───────────────────────── */

function CaseCover({ c, base, className }: { c: GameCase; base: Path; className: string }) {
  const { edit } = useSite();
  const empty = (
    <div className="gcase__empty">
      <BriefcaseIcon />
    </div>
  );
  if (edit) return <EditableImage path={[...base, "cover"]} kind="covers" alt="" className={className} empty={empty} />;
  return <div className={className}>{c.cover ? <Img src={c.cover} alt="" /> : empty}</div>;
}

/** The game a case is about, as a link to its page. */
function GameOf({ c }: { c: GameCase }) {
  const { content, locale, edit } = useSite();
  // A draft game has no page for visitors yet.
  const game = (content.games ?? []).find((g) => g.id === c.game && (edit || isLive(g)));
  if (!game || !t(game.title, locale)) return null;
  return (
    <PageLink page={`game:${game.id}`} className="gcase__game">
      <GamepadIcon /> {t(game.title, locale)}
    </PageLink>
  );
}

function GameCaseCard({ c, index, order, style: s }: { c: GameCase; index: number; order: number[]; style?: React.CSSProperties }) {
  const { content, locale, edit, href } = useSite();
  const base = ["gameCases", index];
  const page = `case:${c.id}` as const;
  return (
    <article className={`gcase${edit ? " ed-item" : ""}`} data-reveal style={s}>
      {edit ? (
        <CaseCover c={c} base={base} className="gcase__cover" />
      ) : (
        <a href={href(page)} className="gcase__cover-link" tabIndex={-1} aria-hidden="true">
          <CaseCover c={c} base={base} className="gcase__cover" />
        </a>
      )}
      <div className="gcase__body">
        <p className="gcase__meta">
          {c.date && <span>{formatMonth(c.date, locale)}</span>}
          {!edit && <GameOf c={c} />}
        </p>
        <h3 className="gcase__title">
          {edit ? <T path={[...base, "title"]} placeholder="Название кейса" /> : <PageLink page={page}>{t(c.title, locale)}</PageLink>}
        </h3>
        <T path={[...base, "summary"]} as="p" className="gcase__summary" multiline placeholder="Коротко: о чём кейс" />
        <TagLine path={[...base, "skills"]} className="case__skills" placeholder="Компетенции через « · »" />
        <MaterialList path={[...base, "materials"]} addLabel="Материал" />
        {edit ? (
          <span className="game-card__more-edit">
            <T path={["ui", "caseOpen"]} className="game-card__more-label" />
            <PageLink page={page} className="game-card__more">
              Открыть страницу кейса <ChevronIcon />
            </PageLink>
          </span>
        ) : (
          <PageLink page={page} className="game-card__more">
            {t(content.ui.caseOpen, locale)} <ChevronIcon />
          </PageLink>
        )}
        {edit && (!onHome(c) || c.draft) && (
          <span className="pub__badges">
            <OffHomeBadge item={c} />
            <DraftBadge item={c} />
          </span>
        )}
      </div>
      <FeaturedTools
        section="cases"
        listPath={["gameCases"]}
        item={c}
        index={index}
        length={(content.gameCases ?? []).length}
        order={order}
        settings={gameCaseSettings(base)}
        what="кейс"
      />
    </article>
  );
}

export function GameCaseList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const list = content.gameCases ?? [];
  const { items, order, more } = useFeatured(list, all, (c) => !!t(c.title, locale));
  return (
    <>
      <div className="gcases">
        {items.map(({ x, index }, i) => (
          <GameCaseCard key={x.id} c={x} index={index} order={order} style={style(i % 2)} />
        ))}
      </div>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Кейс" onClick={() => edit?.listAdd(["gameCases"], newGameCase(!all))} />
      {!all && <MoreLink section="cases" more={more} />}
    </>
  );
}

export function GameCases({ number }: { number: string }) {
  return (
    <Section id="cases" number={number}>
      <GameCaseList />
    </Section>
  );
}

/** A small card of a case, on the page of its game. */
export function GameCaseMini({ c }: { c: GameCase }) {
  const { locale } = useSite();
  return (
    <PageLink page={`case:${c.id}`} className="case-mini">
      <span className="case-mini__cover">{c.cover ? <Img src={c.cover} alt="" /> : <BriefcaseIcon />}</span>
      <span className="case-mini__text">
        <strong>{t(c.title, locale) || "Кейс без названия"}</strong>
        {t(c.summary, locale) && <span>{t(c.summary, locale)}</span>}
      </span>
      <ChevronIcon />
    </PageLink>
  );
}

/* ───────────────────────── A case's page ───────────────────────── */

export function GameCasePage({ id }: { id: string }) {
  const { content, locale, edit } = useSite();
  const list = content.gameCases ?? [];
  const index = list.findIndex((c) => c.id === id);
  const c = list[index];
  if (!c) {
    return (
      <PageShell main="page--case">
        <BackLink hash="cases" />
        <p className="muted">Кейс не найден: возможно, его удалили.</p>
      </PageShell>
    );
  }
  const base: Path = ["gameCases", index];
  const title = t(c.title, locale);
  const has = (v: L | undefined) => !!t(v, locale);
  const blocks = c.blocks.map((b, i) => ({ b, i })).filter(({ b }) => edit || blockFilled(b, has));
  const skills = splitTags(t(c.skills, locale));

  return (
    <PageShell main="page--case">
      <BackLink hash="cases" label={["ui", "backToCases"]} />
      {edit && c.draft && <p className="ed-note">Черновик: посетители не видят этот кейс, пока вы его не покажете (глаз в карточке).</p>}
      <header className="gcase-hero">
        {(edit || c.cover) && <CaseCover c={c} base={base} className="gcase-hero__cover" />}
        <p className="gcase-hero__meta">
          {c.date && <span>{formatMonth(c.date, locale)}</span>}
          <GameOf c={c} />
          {edit && (
            <select
              className="ed-inline-input"
              value={c.game}
              onChange={(e) => edit.update([...base, "game"], e.target.value)}
              aria-label="Игра"
              title="О какой игре кейс: на странице игры появится ссылка на него"
            >
              <option value="">Игра: не выбрана</option>
              {(content.games ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  Игра: {t(g.title, "ru") || t(g.title, locale) || "без названия"}
                </option>
              ))}
            </select>
          )}
        </p>
        <T path={[...base, "title"]} as="h1" className="gcase-hero__title" placeholder="Название кейса" />
        <T path={[...base, "summary"]} as="p" className="gcase-hero__summary" multiline placeholder="Коротко: о чём кейс" />
        {edit ? (
          <TagLine path={[...base, "skills"]} className="case__skills" placeholder="Компетенции через « · »" />
        ) : (
          skills.length > 0 && (
            <ul className="case__skills">
              {skills.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )
        )}
      </header>

      <div className="case-blocks">
        {blocks.map(({ b, i }) => (
          <section key={b.id} className={`case-block case-block--${b.type}${edit ? " ed-item" : ""}`} data-reveal>
            {(edit || has(b.heading)) && (
              <T path={[...base, "blocks", i, "heading"]} as="h2" className="case-block__heading" placeholder="Заголовок блока (необязательно)" />
            )}
            <BlockBody b={b} path={[...base, "blocks", i]} title={title} />
            {edit && !blockFilled(b, has) && <span className="ed-hint case-block__empty">Пустой блок не виден посетителям</span>}
            <ItemTools listPath={[...base, "blocks"]} index={i} length={c.blocks.length} what="блок" />
          </section>
        ))}
      </div>

      {edit && (
        <div className="ed-blocks-add" role="group" aria-label="Добавить блок">
          <span className="ed-blocks-add__label">Добавить блок:</span>
          {BLOCK_TYPES.map(({ type, label, icon }) => (
            <button
              key={type}
              type="button"
              className="ed-btn"
              onClick={() => {
                edit.listAdd([...base, "blocks"], newBlock(type));
                requestAnimationFrame(() => document.querySelector(".case-blocks > .case-block:last-child")?.scrollIntoView({ behavior: "smooth", block: "center" }));
              }}
            >
              {icon} {label}
            </button>
          ))}
        </div>
      )}
    </PageShell>
  );
}
