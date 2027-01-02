"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { LOCALES, LOCALE_NAMES, t } from "@/lib/i18n";
import { getAt, sectionOrder } from "@/lib/content";
import { UI_KEYS, type Content, type L, type Path, type UiKey } from "@/lib/types";
import { useSite } from "@/components/site/SiteContext";
import { sectionInfo } from "@/components/site/Section";

/*
 * "Аа Надписи": every visible text of the portfolio being edited in one place, each in RU, EN and KO
 * separately — interface strings (buttons, labels, headings of pages), section titles and menu items,
 * the first screen, the footer, the page title for search engines. Most of them can also be edited in
 * place on the page; here are the ones that can't (shown only to visitors, in a lightbox, in a tooltip).
 */

type Only = "main" | "game";
interface Entry {
  path: Path;
  label: string;
  only?: Only;
}
interface Group {
  title: string;
  entries: Entry[];
}

const UI_LABELS: Partial<Record<UiKey, [group: string, label: string, only?: Only]>> = {
  portfolioMain: ["Переключатели", "Переключатель портфолио: первая вкладка (общая для обоих портфолио)"],
  portfolioGame: ["Переключатели", "Переключатель портфолио: вторая вкладка (общая для обоих портфолио)"],
  designMinimal: ["Переключатели", "Переключатель дизайна: «Минимал»"],
  designStudio: ["Переключатели", "Переключатель дизайна: «Студия»"],
  designEditorial: ["Переключатели", "Переключатель дизайна: «Журнал»"],

  sectionsMenu: ["Шапка, меню и подвал", "Меню «Разделы» (дизайн «Минимал»)"],
  menu: ["Шапка, меню и подвал", "Кнопка меню ☰ (для экранного диктора)"],
  close: ["Шапка, меню и подвал", "«Закрыть» (меню, просмотр картинок; для экранного диктора)"],
  toTop: ["Шапка, меню и подвал", "«Наверх» — ссылка в подвале"],

  updated: ["Первый экран", "«Обновлено» — перед датой обновления"],
  heroResume: ["Первый экран", "Кнопка к файлам для скачивания (дизайн «Минимал»)"],
  heroContact: ["Первый экран", "Кнопка к контактам (дизайн «Минимал»)"],
  contactMe: ["Первый экран", "Кнопка «Связаться» (дизайн «Студия»)"],

  aboutSkills: ["Обо мне", "Заголовок навыков", "game"],
  aboutTools: ["Обо мне", "Заголовок инструментов", "game"],

  backHome: ["Страницы разделов", "«На главную» — ссылка вверху страницы раздела"],
  empty: ["Страницы разделов", "Текст на странице раздела, где пока ничего нет"],
  experienceLink: ["Страницы разделов", "Опыт: ссылка «Весь опыт» под разделом"],
  experienceTitle: ["Страницы разделов", "Опыт: заголовок страницы"],
  experienceIntro: ["Страницы разделов", "Опыт: вступление страницы"],
  gamesLink: ["Страницы разделов", "Игры: ссылка «Все игры» под разделом", "game"],
  gamesTitle: ["Страницы разделов", "Игры: заголовок страницы", "game"],
  gamesIntro: ["Страницы разделов", "Игры: вступление страницы", "game"],
  publicationsLink: ["Страницы разделов", "Публикации: ссылка «Все публикации» под разделом"],
  publicationsTitle: ["Страницы разделов", "Публикации: заголовок страницы"],
  publicationsIntro: ["Страницы разделов", "Публикации: вступление страницы"],
  otherOutlets: ["Страницы разделов", "Публикации: группа без издания"],
  casesLink: ["Страницы разделов", "Кейсы: ссылка «Все кейсы» под разделом"],
  casesTitle: ["Страницы разделов", "Кейсы: заголовок страницы"],
  casesIntro: ["Страницы разделов", "Кейсы: вступление страницы"],
  educationLink: ["Страницы разделов", "Образование: ссылка «Всё образование» под разделом"],
  educationTitle: ["Страницы разделов", "Образование: заголовок страницы"],
  educationIntro: ["Страницы разделов", "Образование: вступление страницы"],
  archiveTitle: ["Страницы разделов", "Сертификаты: заголовок архива"],
  archiveIntro: ["Страницы разделов", "Сертификаты: вступление архива"],
  downloadAll: ["Страницы разделов", "Сертификаты: кнопка «Скачать все (ZIP)»"],
  preparing: ["Страницы разделов", "Пока собирается ZIP: «Готовим…»"],
  achievementsLink: ["Страницы разделов", "Достижения: ссылка «Все достижения» под разделом", "main"],
  achievementsTitle: ["Страницы разделов", "Достижения: заголовок страницы", "main"],
  achievementsIntro: ["Страницы разделов", "Достижения: вступление страницы", "main"],
  awardsLink: ["Страницы разделов", "Награды: ссылка «Все награды» под разделом"],
  awardsTitle: ["Страницы разделов", "Награды: заголовок страницы"],
  awardsIntro: ["Страницы разделов", "Награды: вступление страницы"],
  downloadsLink: ["Страницы разделов", "Файлы: ссылка «Все файлы» под разделом"],
  downloadsTitle: ["Страницы разделов", "Файлы: заголовок страницы"],
  downloadsIntro: ["Страницы разделов", "Файлы: вступление страницы"],

  all: ["Подписи в карточках", "«Все» — первая вкладка фильтра публикаций"],
  read: ["Подписи в карточках", "«Читать» — кнопка рекомендации", "main"],
  download: ["Подписи в карточках", "«Скачать» — подсказка на кнопке файла статьи"],
  author: ["Подписи в карточках", "«Автор:» — перед автором публикации"],
  results: ["Подписи в карточках", "«Результаты» — в опыте"],
  documents: ["Подписи в карточках", "«Документ» — кнопка диплома или документа о завершении"],
  verify: ["Подписи в карточках", "«Проверить подлинность» — в просмотре сертификата"],
  officialPage: ["Подписи в карточках", "«Официальная страница» — у награды"],
  materialLink: ["Подписи в карточках", "Материал без подписи: ссылка"],
  materialFile: ["Подписи в карточках", "Материал без подписи: файл"],
  materialImage: ["Подписи в карточках", "Материал без подписи: изображение"],
  materialVideo: ["Подписи в карточках", "Материал без подписи: видео"],
  watchVideo: ["Подписи в карточках", "«Смотреть видео» — на видео-ссылке"],

  caseTask: ["Кейсы", "Часть кейса: задача", "main"],
  caseResearch: ["Кейсы", "Часть кейса: исследование", "main"],
  caseSources: ["Кейсы", "Часть кейса: источники", "main"],
  caseContribution: ["Кейсы", "Часть кейса: личный вклад", "main"],
  caseResult: ["Кейсы", "Часть кейса: результат", "main"],
  caseMore: ["Кейсы", "Кнопка «Развернуть»", "main"],
  caseLess: ["Кейсы", "Кнопка «Свернуть»", "main"],
  caseOpen: ["Кейсы", "«Открыть кейс» — на карточке кейса", "game"],
  backToCases: ["Кейсы", "«К кейсам» — вверху страницы кейса", "game"],

  gameMore: ["Игры", "«Подробнее об игре» — на карточке", "game"],
  backToGames: ["Игры", "«К играм» — вверху страницы игры", "game"],
  gameRole: ["Игры", "Факты: роль", "game"],
  gameGenre: ["Игры", "Факты: жанр", "game"],
  gameMechanics: ["Игры", "Факты: механики", "game"],
  gamePlatforms: ["Игры", "Факты: платформы", "game"],
  gameReleased: ["Игры", "Факты: дата выпуска", "game"],
  gameStatus: ["Игры", "Факты: статус", "game"],
  statusReleased: ["Игры", "Статус: вышла", "game"],
  statusEarlyAccess: ["Игры", "Статус: ранний доступ", "game"],
  statusDevelopment: ["Игры", "Статус: в разработке", "game"],
  statusPrototype: ["Игры", "Статус: прототип", "game"],
  statusConcept: ["Игры", "Статус: концепт", "game"],
  gamePlay: ["Игры", "Кнопка площадки без названия («Играть»)", "game"],
  gameTrailer: ["Игры", "Блок страницы: трейлеры", "game"],
  gameTrailerVertical: ["Игры", "Подпись вертикального трейлера", "game"],
  gameGameplay: ["Игры", "Блок страницы: геймплей", "game"],
  gameGallery: ["Игры", "Блок страницы: скриншоты и промо", "game"],
  gamePressKit: ["Игры", "Блок страницы: пресс-кит", "game"],
  gameMaterials: ["Игры", "Блок страницы: материалы", "game"],
  gameAwards: ["Игры", "Блок страницы: награды", "game"],
  gameReviews: ["Игры", "Блок страницы: отзывы", "game"],
  gameUpdates: ["Игры", "Блок страницы: обновления", "game"],
  gameCases: ["Игры", "Блок страницы: кейсы об игре", "game"],
};

const ORDER = [
  "Сайт",
  "Переключатели",
  "Шапка, меню и подвал",
  "Первый экран",
  "Разделы главной",
  "Обо мне",
  "Страницы разделов",
  "Подписи в карточках",
  "Кейсы",
  "Игры",
];

function groupsOf(content: Content): Group[] {
  const game = content.portfolio === "game";
  const fits = (only?: Only) => !only || only === (game ? "game" : "main");
  const map = new Map<string, Entry[]>();
  const add = (group: string, entry: Entry) => fits(entry.only) && map.set(group, [...(map.get(group) ?? []), entry]);

  add("Сайт", { path: ["meta", "title"], label: "Название во вкладке браузера, в поиске и в превью ссылки" });
  add("Сайт", { path: ["meta", "description"], label: "Описание для поиска и превью ссылки" });
  add("Шапка, меню и подвал", { path: ["footer", "text"], label: "Текст подвала" });
  add("Первый экран", { path: ["hero", "eyebrow"], label: "Надпись над именем («Профессиональное портфолио»)" });
  add("Первый экран", { path: ["hero", "name"], label: "Имя" });
  add("Первый экран", { path: ["hero", "title"], label: "Специализация под именем" });
  add("Первый экран", { path: ["hero", "tags"], label: "Темы через « · »" });
  add("Первый экран", { path: ["hero", "greeting"], label: "Огромное приветствие (дизайн «Студия»)" });

  for (const key of sectionOrder(content)) {
    const info = sectionInfo(content, key);
    const name = t(getAt<L>(content, info.title), "ru") || (info.custom ? "Новый раздел" : key);
    add("Разделы главной", { path: info.title, label: `«${name}»: заголовок` });
    add("Разделы главной", { path: info.nav, label: `«${name}»: пункт меню (пусто — не в меню)` });
    if (info.custom) {
      add("Разделы главной", { path: [...info.base, "intro"], label: `«${name}»: описание` });
      add("Разделы главной", { path: [...info.base, "link"], label: `«${name}»: ссылка на все карточки` });
      add("Разделы главной", { path: [...info.base, "pageTitle"], label: `«${name}»: заголовок своей страницы` });
      (info.custom.section.categories ?? []).forEach((cat, i) =>
        add("Разделы главной", {
          path: [...info.base, "categories", i, "label"],
          label: `«${name}»: рубрика «${t(cat.label, "ru") || t(cat.label, "en") || i + 1}»`,
        }),
      );
    }
    if (key === "publications") {
      content.publications.categories.forEach((cat, i) =>
        add("Разделы главной", {
          path: ["publications", "categories", i, "label"],
          label: `«${name}»: рубрика «${t(cat.label, "ru") || t(cat.label, "en") || i + 1}»`,
        }),
      );
    }
    if (key === "education" && !game) {
      add("Разделы главной", { path: ["certificates", "title"], label: "Образование: заголовок избранных сертификатов" });
      add("Разделы главной", { path: ["certificates", "archiveLink"], label: "Образование: ссылка на архив сертификатов" });
    }
    if (key === "certificates" && game) {
      add("Разделы главной", { path: ["certificates", "title"], label: "Сертификаты: заголовок избранных" });
      add("Разделы главной", { path: ["certificates", "archiveLink"], label: "Сертификаты: ссылка на архив" });
    }
  }

  for (const key of UI_KEYS) {
    const spec = UI_LABELS[key];
    if (spec) add(spec[0], { path: ["ui", key], label: spec[1], only: spec[2] });
  }
  return ORDER.filter((g) => map.has(g)).map((title) => ({ title, entries: map.get(title)! }));
}

export function TextsDialog({ onClose }: { onClose: () => void }) {
  const { content, edit, portfolio, root } = useSite();
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(() => onClose());
  const groups = useMemo(() => groupsOf(content), [content]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("input")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const matches = (e: Entry) => {
    if (!q) return true;
    const v = getAt<L | undefined>(content, e.path) ?? {};
    return [e.label, ...LOCALES.map((l) => v[l] ?? "")].some((s) => s.toLowerCase().includes(q));
  };
  const name = t(root.ui[portfolio === "game" ? "portfolioGame" : "portfolioMain"], "ru");

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog dialog--wide" role="dialog" aria-modal="true" aria-label="Надписи" ref={ref}>
        <div className="dialog__head">
          <h2>Надписи{name ? ` · ${name}` : ""}</h2>
          <button type="button" className="admin-btn admin-btn--icon" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
        <p className="dialog__note">
          Все тексты этого портфолио на трёх языках — и те, что правятся прямо на странице, и те, что видны только посетителям (подсказки,
          просмотр картинок, пустые страницы). Языки независимы; пустое поле — посетители увидят текст на другом языке. Изменения попадут на
          сайт после «Опубликовать».
        </p>
        <input
          className="field__input texts__search"
          type="search"
          value={query}
          placeholder="Поиск по надписям…"
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="dialog__body">
          {groups.map((g) => {
            const list = g.entries.filter(matches);
            if (list.length === 0) return null;
            return (
              <section key={g.title} className="texts__group">
                <h3 className="texts__title">{g.title}</h3>
                {list.map((e) => {
                  const value = getAt<L | undefined>(content, e.path) ?? {};
                  return (
                    <fieldset key={e.path.join(".")} className="field texts__entry">
                      <legend className="field__label">{e.label}</legend>
                      {LOCALES.map((l) => (
                        <label key={l} className="field__row">
                          <span className="field__tag">{l.toUpperCase()}</span>
                          <input
                            className="field__input"
                            lang={l}
                            value={value[l] ?? ""}
                            placeholder={LOCALE_NAMES[l]}
                            onChange={(ev) => edit?.update(e.path, { ...value, [l]: ev.target.value })}
                          />
                        </label>
                      ))}
                    </fieldset>
                  );
                })}
              </section>
            );
          })}
        </div>
        <div className="dialog__foot">
          <button type="button" className="admin-btn admin-btn--primary" onClick={onClose}>
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
