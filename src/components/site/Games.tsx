"use client";

import { formatMonth, t } from "@/lib/i18n";
import { isLive, onHome, thisMonth, uid } from "@/lib/content";
import { GAME_LINK_TYPES, GAME_STATUSES, type Game, type GameLinkType, type GameStatus, type L, type Path, type UiKey } from "@/lib/types";
import { AddButton, DraftBadge, EditableImage, Img, ItemTools, Raw, T } from "@/components/edit/Editable";
import { BackLink, PageLink, PageShell } from "./Chrome";
import { GameCaseMini } from "./GameCases";
import { ArrowUpRightIcon, ChevronIcon, GamepadIcon, PlatformIcon, QuoteIcon, TrophyIcon } from "./Icons";
import { AttachmentList, EditableVideo, Gallery, MaterialList, TagLine, hasVideo } from "./Media";
import { Section } from "./Section";
import { EmptyNote, FeaturedTools, MoreLink, OffHomeBadge, style, useFeatured } from "./Sections";
import { useSite } from "./SiteContext";
import { gameSettings } from "./specs";

const noVideo = () => ({ mp4: null, webm: null, poster: null, url: "" });

export function newGame(featured: boolean): Game {
  return {
    id: uid("game"),
    slug: "",
    title: {},
    summary: {},
    description: {},
    role: {},
    genre: {},
    mechanics: {},
    platforms: {},
    released: thisMonth(),
    status: "development",
    cover: null,
    poster: null,
    trailer: noVideo(),
    trailerVertical: noVideo(),
    gameplay: noVideo(),
    gallery: [],
    links: [],
    pressKit: [],
    awards: [],
    reviews: [],
    updates: [],
    cases: [],
    featured,
  };
}

export const STATUS_LABELS: Record<GameStatus, UiKey> = {
  released: "statusReleased",
  earlyAccess: "statusEarlyAccess",
  development: "statusDevelopment",
  prototype: "statusPrototype",
  concept: "statusConcept",
};

/** "Released", "In development"…: a small badge. */
export function StatusBadge({ status, className = "" }: { status: GameStatus; className?: string }) {
  const { content, locale } = useSite();
  const label = t(content.ui[STATUS_LABELS[status]], locale);
  if (!label) return null;
  return <span className={`game-status game-status--${status} ${className}`}>{label}</span>;
}

/* ───────────────────────── About me ───────────────────────── */

export function About({ number }: { number: string }) {
  const { content, locale, edit } = useSite();
  const about = content.about;
  const groups: [UiKey, keyof NonNullable<typeof about>, string][] = [
    ["aboutSkills", "skills", "Навыки через « · »: геймдизайн, нарратив, левел-дизайн…"],
    ["aboutTools", "tools", "Инструменты через « · »: Unity, Unreal Engine, Figma…"],
  ];
  return (
    <Section id="about" number={number}>
      <div className="about" data-reveal>
        <T
          path={["about", "bio"]}
          as="p"
          className="about__bio"
          multiline
          placeholder="Биография: кто вы в геймдеве, чем занимаетесь, что вас вдохновляет"
        />
        <div className="about__groups">
          {groups.map(([label, key, placeholder]) =>
            edit || t(about?.[key], locale) ? (
              <div key={key} className="about__group">
                <T path={["ui", label]} as="h3" className="about__label" />
                <TagLine path={["about", key]} className="about__tags" placeholder={placeholder} />
              </div>
            ) : null,
          )}
        </div>
      </div>
    </Section>
  );
}

/* ───────────────────────── Games: cards ───────────────────────── */

function GameCard({ g, index, order, style: s }: { g: Game; index: number; order: number[]; style?: React.CSSProperties }) {
  const { content, locale, edit, href } = useSite();
  const base = ["games", index];
  const page = `game:${g.id}` as const;
  const title = t(g.title, locale);
  const year = /^\d{4}/.exec(g.released ?? "")?.[0];
  const empty = (
    <div className="game-card__empty">
      <GamepadIcon />
    </div>
  );

  return (
    <article className={`game-card${edit ? " ed-item" : ""}`} data-reveal style={s}>
      <div className="game-card__media">
        {edit ? (
          <EditableImage path={[...base, "cover"]} kind="covers" alt="" className="game-card__cover" empty={empty} />
        ) : (
          <a href={href(page)} className="game-card__cover" tabIndex={-1} aria-hidden="true">
            {g.cover ? <Img src={g.cover} alt="" /> : empty}
          </a>
        )}
        <StatusBadge status={g.status} className="game-card__status" />
      </div>
      <div className="game-card__body">
        <p className="game-card__meta">
          <T path={[...base, "genre"]} placeholder="Жанр" />
          {year && <span>{year}</span>}
        </p>
        <h3 className="game-card__title">
          {edit ? <T path={[...base, "title"]} placeholder="Название игры" /> : <PageLink page={page}>{title}</PageLink>}
        </h3>
        <T path={[...base, "summary"]} as="p" className="game-card__summary" multiline placeholder="Коротко об игре: 1–2 предложения" />
        <TagLine path={[...base, "platforms"]} className="game-card__tags" placeholder="Платформы через « · »" hint="Платформы: разделяйте точкой «·»" />
        <MaterialList path={[...base, "materials"]} addLabel="Материал" />
        {edit ? (
          <span className="game-card__more-edit">
            <T path={["ui", "gameMore"]} className="game-card__more-label" />
            <PageLink page={page} className="game-card__more">
              Открыть страницу игры <ChevronIcon />
            </PageLink>
          </span>
        ) : (
          <PageLink page={page} className="game-card__more">
            {t(content.ui.gameMore, locale)} <ChevronIcon />
          </PageLink>
        )}
        {edit && (!onHome(g) || g.draft) && (
          <span className="pub__badges">
            <OffHomeBadge item={g} />
            <DraftBadge item={g} />
          </span>
        )}
      </div>
      <FeaturedTools
        section="games"
        listPath={["games"]}
        item={g}
        index={index}
        length={(content.games ?? []).length}
        order={order}
        settings={gameSettings(base)}
        what="игру"
      />
    </article>
  );
}

export function GameList({ all = false }: { all?: boolean }) {
  const { content, locale, edit } = useSite();
  const list = content.games ?? [];
  const { items, order, more } = useFeatured(list, all, (g) => !!t(g.title, locale));
  return (
    <>
      <div className="games">
        {items.map(({ x, index }, i) => (
          <GameCard key={x.id} g={x} index={index} order={order} style={style(i % 3)} />
        ))}
      </div>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Игра" onClick={() => edit?.listAdd(["games"], newGame(!all))} />
      {!all && <MoreLink section="games" more={more} />}
    </>
  );
}

export function Games({ number }: { number: string }) {
  return (
    <Section id="games" number={number}>
      <GameList />
    </Section>
  );
}

/* ───────────────────────── A game's page ───────────────────────── */

const PLATFORM_NAMES: Record<GameLinkType, string> = {
  steam: "Steam",
  itch: "itch.io",
  googleplay: "Google Play",
  appstore: "App Store",
  rustore: "RuStore",
  vkplay: "VK Play",
  web: "",
  other: "",
};

/** Where to play it: a button per store or platform. */
function GameLinks({ path }: { path: Path }) {
  const { content, locale, edit } = useSite();
  const game = content.games?.[path[1] as number];
  const list = game?.links ?? [];
  const name = (type: GameLinkType, label: L) =>
    t(label, locale) || PLATFORM_NAMES[type] || t(content.ui.gamePlay, locale) || "↗";
  const shown = list.map((x, index) => ({ x, index })).filter(({ x }) => edit || x.url.trim());
  if (!edit && shown.length === 0) return null;
  return (
    <div className="game-links">
      {shown.map(({ x, index }) =>
        edit ? (
          <div key={x.id} className="game-link ed-item">
            <PlatformIcon type={x.type} />
            <select
              value={x.type}
              onChange={(e) => edit.update([...path, index, "type"], e.target.value)}
              aria-label="Площадка"
            >
              {GAME_LINK_TYPES.map((type) => (
                <option key={type} value={type}>
                  {PLATFORM_NAMES[type] || (type === "web" ? "Браузер / сайт" : "Другое")}
                </option>
              ))}
            </select>
            <T path={[...path, index, "label"]} className="game-link__label" placeholder={PLATFORM_NAMES[x.type] || "Текст кнопки"} />
            <input
              type="url"
              value={x.url}
              placeholder="https://…"
              onChange={(e) => edit.update([...path, index, "url"], e.target.value)}
            />
            <ItemTools listPath={path} index={index} length={list.length} what="ссылку" />
          </div>
        ) : (
          <a key={x.id} className="game-link" href={x.url} target="_blank" rel="noopener noreferrer">
            <PlatformIcon type={x.type} />
            <span>{name(x.type, x.label)}</span>
            <ArrowUpRightIcon />
          </a>
        ),
      )}
      <AddButton label="Площадка" onClick={() => edit?.listAdd(path, { id: uid("link"), type: "itch", label: {}, url: "" })} />
    </div>
  );
}

/** A part of a game's page with its heading; visitors don't see it while it's empty. */
function GameBlock({
  label,
  show,
  className = "",
  children,
}: {
  label: UiKey;
  show: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { edit } = useSite();
  if (!edit && !show) return null;
  return (
    <section className={`game-block ${className}`}>
      <T path={["ui", label]} as="h2" className="game-block__title" />
      {children}
    </section>
  );
}

function Facts({ g, base }: { g: Game; base: Path }) {
  const { content, locale, edit } = useSite();
  const rows: { label: UiKey; show: boolean; node: React.ReactNode }[] = [
    { label: "gameRole", show: !!t(g.role, locale), node: <T path={[...base, "role"]} placeholder="Ваша роль: геймдизайнер, нарратив…" /> },
    { label: "gameGenre", show: !!t(g.genre, locale), node: <T path={[...base, "genre"]} placeholder="Жанр" /> },
    {
      label: "gameMechanics",
      show: !!t(g.mechanics, locale),
      node: <TagLine path={[...base, "mechanics"]} className="facts__tags" placeholder="Механики через « · »" />,
    },
    {
      label: "gamePlatforms",
      show: !!t(g.platforms, locale),
      node: <TagLine path={[...base, "platforms"]} className="facts__tags" placeholder="Платформы через « · »" />,
    },
    {
      label: "gameReleased",
      show: !!g.released,
      node: edit ? (
        <input
          type="month"
          className="ed-inline-input"
          value={(g.released ?? "").slice(0, 7)}
          onChange={(e) => edit.update([...base, "released"], e.target.value)}
          aria-label="Дата выпуска"
        />
      ) : (
        <time dateTime={g.released}>{formatMonth(g.released, locale)}</time>
      ),
    },
    {
      label: "gameStatus",
      show: true,
      node: edit ? (
        <select
          className="ed-inline-input"
          value={g.status}
          onChange={(e) => edit.update([...base, "status"], e.target.value)}
          aria-label="Статус"
        >
          {GAME_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(content.ui[STATUS_LABELS[s]], "ru")}
            </option>
          ))}
        </select>
      ) : (
        <StatusBadge status={g.status} />
      ),
    },
  ];
  return (
    <dl className="facts">
      {rows
        .filter((r) => edit || r.show)
        .map((r) => (
          <div key={r.label} className="facts__row">
            <T path={["ui", r.label]} as="dt" className="facts__label" />
            <dd className="facts__value">{r.node}</dd>
          </div>
        ))}
    </dl>
  );
}

export function GamePage({ id }: { id: string }) {
  const { content, locale, edit } = useSite();
  const games = content.games ?? [];
  const index = games.findIndex((g) => g.id === id);
  const g = games[index];
  if (!g) {
    return (
      <PageShell main="page--game">
        <BackLink hash="games" />
        <p className="muted">Игра не найдена: возможно, её удалили.</p>
      </PageShell>
    );
  }
  const base: Path = ["games", index];
  const title = t(g.title, locale);
  const cases = content.gameCases ?? [];
  const related = cases.filter((c) => (g.cases ?? []).includes(c.id) || c.game === g.id).filter((c) => edit || (isLive(c) && t(c.title, locale)));

  return (
    <PageShell main="page--game">
      <BackLink hash="games" label={["ui", "backToGames"]} />
      {edit && g.draft && <p className="ed-note">Черновик: посетители не видят эту игру, пока вы её не покажете (глаз в карточке).</p>}

      <header className="game-hero">
        {(edit || g.cover) && (
          <EditableImage
            path={[...base, "cover"]}
            kind="covers"
            alt={title}
            className="game-hero__cover"
            priority={{ sizes: "(max-width: 760px) 100vw, 1280px" }}
            empty={
              <div className="game-hero__empty">
                <GamepadIcon /> Горизонтальная обложка 16:9
              </div>
            }
          />
        )}
        <div className={`game-hero__row${edit || g.poster ? " has-poster" : ""}`}>
          {(edit || g.poster) && (
            <EditableImage
              path={[...base, "poster"]}
              kind="covers"
              alt=""
              className="game-hero__poster"
              empty={<div className="game-hero__empty game-hero__empty--poster">Вертикальная обложка 2:3</div>}
            />
          )}
          <div className="game-hero__info">
            <p className="game-hero__eyebrow">
              <StatusBadge status={g.status} />
              {g.released && <span>{formatMonth(g.released, locale)}</span>}
              <T path={[...base, "genre"]} placeholder="Жанр" />
            </p>
            <T path={[...base, "title"]} as="h1" className="game-hero__title" placeholder="Название игры" />
            <T path={[...base, "summary"]} as="p" className="game-hero__summary" multiline placeholder="Коротко об игре" />
            <GameLinks path={[...base, "links"]} />
          </div>
        </div>
      </header>

      <section className="game-block game-block--about">
        <T path={[...base, "description"]} as="div" className="game-desc" multiline placeholder="Описание: о чём игра, как в неё играют, чем она особенная" />
        <Facts g={g} base={base} />
      </section>

      <GameBlock label="gameTrailer" show={hasVideo(g.trailer) || hasVideo(g.trailerVertical)} className="game-block--videos">
        <div className={`game-videos${hasVideo(g.trailerVertical) || edit ? " has-vertical" : ""}`}>
          <EditableVideo path={[...base, "trailer"]} ratio="16 / 9" label="Трейлер 16:9" title={title} />
          {(edit || hasVideo(g.trailerVertical)) && (
            <div className="game-videos__vertical">
              <EditableVideo path={[...base, "trailerVertical"]} ratio="9 / 16" label="Вертикальный трейлер 9:16" title={title} />
              <T path={["ui", "gameTrailerVertical"]} as="p" className="game-videos__cap" />
            </div>
          )}
        </div>
      </GameBlock>

      <GameBlock label="gameGameplay" show={hasVideo(g.gameplay)}>
        <EditableVideo path={[...base, "gameplay"]} ratio="16 / 9" label="Геймплей без монтажа" title={title} />
      </GameBlock>

      <GameBlock label="gameGallery" show={g.gallery.some((x) => x.image)}>
        <Gallery path={[...base, "gallery"]} addLabel="Скриншоты и промо" what="изображение" />
      </GameBlock>

      <GameBlock label="gameMaterials" show={(g.materials ?? []).some((x) => x.file || x.url?.trim() || Object.values(x.versions ?? {}).some((v) => v?.file || v?.url?.trim()))}>
        <MaterialList path={[...base, "materials"]} variant="rows" addLabel="Материал (файл, изображение, видео)" />
      </GameBlock>

      <GameBlock label="gamePressKit" show={g.pressKit.some((x) => x.file || x.url.trim() || Object.values(x.versions ?? {}).some((v) => v?.file || v?.url?.trim()))}>
        <AttachmentList path={[...base, "pressKit"]} addLabel="Файл пресс-кита (PDF, ZIP, изображения, видео)" />
      </GameBlock>

      <GameBlock label="gameAwards" show={g.awards.some((a) => t(a.title, locale))}>
        <ul className="rows game-awards">
          {g.awards.map((a, i) =>
            edit || t(a.title, locale) ? (
              <li key={a.id} className={`row${edit ? " ed-item" : ""}`}>
                <span className="row__icon">
                  <TrophyIcon />
                </span>
                <div className="row__main">
                  {a.url && !edit ? (
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="row__title">
                      {t(a.title, locale)} <ArrowUpRightIcon />
                    </a>
                  ) : (
                    <T path={[...base, "awards", i, "title"]} as="h3" className="row__title" placeholder="Награда или номинация" />
                  )}
                  {edit && (
                    <input
                      type="url"
                      className="ed-inline-input"
                      value={a.url}
                      placeholder="Ссылка (необязательно)"
                      onChange={(e) => edit.update([...base, "awards", i, "url"], e.target.value)}
                    />
                  )}
                </div>
                <Raw path={[...base, "awards", i, "year"]} className="row__aside" placeholder="Год" />
                <ItemTools listPath={[...base, "awards"]} index={i} length={g.awards.length} what="награду" />
              </li>
            ) : null,
          )}
        </ul>
        <AddButton label="Награда" onClick={() => edit?.listAdd([...base, "awards"], { id: uid("gaward"), title: {}, year: "", url: "" })} />
      </GameBlock>

      <GameBlock label="gameReviews" show={g.reviews.some((r) => !!t(r.text, locale))}>
        <div className="quotes">
          {g.reviews.map((r, i) =>
            edit || t(r.text, locale) ? (
              <figure key={r.id} className={`quote${edit ? " ed-item" : ""}`}>
                <QuoteIcon />
                <T path={[...base, "reviews", i, "text"]} as="blockquote" className="quote__text" multiline placeholder="Текст отзыва" />
                <figcaption className="quote__by">
                  <T path={[...base, "reviews", i, "author"]} className="quote__author" placeholder="Автор" />
                  {r.url && !edit ? (
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="quote__source">
                      {t(r.source, locale) || "↗"} <ArrowUpRightIcon />
                    </a>
                  ) : (
                    <T path={[...base, "reviews", i, "source"]} className="quote__source" placeholder="Издание или площадка" />
                  )}
                </figcaption>
                {edit && (
                  <input
                    type="url"
                    className="ed-inline-input"
                    value={r.url}
                    placeholder="Ссылка на отзыв (необязательно)"
                    onChange={(e) => edit.update([...base, "reviews", i, "url"], e.target.value)}
                  />
                )}
                <ItemTools listPath={[...base, "reviews"]} index={i} length={g.reviews.length} what="отзыв" />
              </figure>
            ) : null,
          )}
        </div>
        <AddButton
          label="Отзыв"
          onClick={() => edit?.listAdd([...base, "reviews"], { id: uid("review"), text: {}, author: {}, source: {}, url: "" })}
        />
      </GameBlock>

      <GameBlock label="gameUpdates" show={g.updates.some((u) => t(u.title, locale) || t(u.text, locale))}>
        <ol className="updates">
          {g.updates.map((u, i) =>
            edit || t(u.title, locale) || t(u.text, locale) ? (
              <li key={u.id} className={`update${edit ? " ed-item" : ""}`}>
                {edit ? (
                  <input
                    type="month"
                    className="ed-inline-input update__date"
                    value={(u.date ?? "").slice(0, 7)}
                    onChange={(e) => edit.update([...base, "updates", i, "date"], e.target.value)}
                    aria-label="Дата"
                  />
                ) : (
                  u.date && <time className="update__date" dateTime={u.date}>{formatMonth(u.date, locale)}</time>
                )}
                <T path={[...base, "updates", i, "title"]} as="h3" className="update__title" placeholder="Что нового: версия, патч, событие" />
                <T path={[...base, "updates", i, "text"]} as="p" className="update__text" multiline placeholder="Подробности (необязательно)" />
                <ItemTools listPath={[...base, "updates"]} index={i} length={g.updates.length} what="обновление" />
              </li>
            ) : null,
          )}
        </ol>
        <AddButton
          label="Обновление"
          onClick={() => edit?.listAdd([...base, "updates"], { id: uid("upd"), date: thisMonth(), title: {}, text: {} }, 0)}
        />
      </GameBlock>

      <GameBlock label="gameCases" show={related.length > 0}>
        {edit && (
          <div className="ed-rel">
            <span className="ed-rel__label">Связанные кейсы:</span>
            {cases.length === 0 && <span className="ed-hint">Кейсов пока нет — добавьте их в разделе «Кейсы» на главной.</span>}
            {cases.map((c) => (
              <label key={c.id} className="ed-rel__item">
                <input
                  type="checkbox"
                  checked={(g.cases ?? []).includes(c.id)}
                  disabled={c.game === g.id}
                  onChange={(e) =>
                    edit.update(
                      [...base, "cases"],
                      e.target.checked ? [...(g.cases ?? []), c.id] : (g.cases ?? []).filter((x) => x !== c.id),
                    )
                  }
                />
                {t(c.title, "ru") || t(c.title, locale) || "Кейс без названия"}
                {c.game === g.id && <span className="ed-hint"> (в кейсе выбрана эта игра)</span>}
              </label>
            ))}
          </div>
        )}
        <div className="case-minis">
          {related.map((c) => (
            <GameCaseMini key={c.id} c={c} />
          ))}
        </div>
      </GameBlock>
    </PageShell>
  );
}
