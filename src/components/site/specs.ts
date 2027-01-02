import { t } from "@/lib/i18n";
import { RESERVED_SLUGS, getAt, sectionSlug } from "@/lib/content";
import {
  CONTACT_TYPES,
  DESIGNS,
  GAME_STATUSES,
  type Content,
  type CustomSection,
  type Design,
  type DownloadItem,
  type Path,
  type UiKey,
} from "@/lib/types";
import type { FieldSpec, SettingsSpec } from "./SiteContext";

const CONTACT_LABELS: Record<string, string> = {
  email: "Почта",
  linkedin: "LinkedIn",
  remember: "Remember",
  telegram: "Telegram",
  instagram: "Instagram",
  website: "Сайт",
  phone: "Телефон",
  github: "GitHub / профиль разработчика",
  itch: "itch.io",
  steam: "Steam",
  portfolio: "Журналистское портфолио",
  other: "Другая ссылка",
};

/* Settings dialogs for things that are not plain text (dates, links, files…). */

/** The article as a file in each language, next to (or instead of) its link. */
const articleFiles: FieldSpec = {
  type: "localeFiles",
  key: "files",
  label: "Файл статьи (по языкам)",
  hint: "DOCX, PDF или скриншот. На карточке появится кнопка скачивания для каждого языка, у которого есть файл.",
};

export const publicationSettings = (path: Path): SettingsSpec => ({
  title: "Публикация",
  path,
  fields: (c: Content): FieldSpec[] => [
    {
      type: "select",
      key: "category",
      label: "Рубрика",
      options: c.publications.categories.map((x) => ({ value: x.id, label: t(x.label, "ru") || x.id })),
    },
    { type: "month", key: "date", label: "Дата публикации" },
    {
      type: "image",
      key: "cover",
      label: "Основная обложка",
      kind: "covers",
      hint: "Её видят на всех языках, у которых нет своей обложки.",
    },
    {
      type: "versions",
      key: "versions",
      of: "cover",
      label: "Своя обложка для языка",
      hint: "Необязательно. Например, обложка с корейским текстом для KO: посетители на этом языке увидят её вместо основной.",
    },
    { type: "links", key: "links", label: "Ссылки на оригинал (по языкам)" },
    articleFiles,
    { type: "text", key: "language", label: "Язык публикации", placeholder: "RU, EN" },
  ],
});

export const caseSettings = (path: Path): SettingsSpec => ({
  title: "Кейс",
  path,
  fields: (): FieldSpec[] => [
    { type: "month", key: "date", label: "Дата" },
    {
      type: "image",
      key: "cover",
      label: "Основная обложка",
      kind: "covers",
      hint: "Необязательно. Её видят на всех языках, у которых нет своей обложки.",
    },
    { type: "versions", key: "versions", of: "cover", label: "Своя обложка для языка" },
    { type: "links", key: "links", label: "Ссылки на материал (по языкам)" },
    articleFiles,
  ],
});

export const certificateSettings = (path: Path): SettingsSpec => ({
  title: "Сертификат",
  path,
  fields: (c: Content): FieldSpec[] => [
    {
      type: "image",
      key: "image",
      label: "Основная версия: JPG / PNG или PDF",
      kind: "certificates",
      pdf: true,
      hint: "Её видят на всех языках, у которых нет своей версии.",
    },
    {
      type: "versions",
      key: "versions",
      of: "certificate",
      label: "Своя версия для языка",
      hint: "Необязательно. Например, перевод сертификата: посетители на этом языке увидят его вместо основной версии.",
    },
    {
      type: "select",
      key: "theme",
      label: "Тема в архиве",
      options: c.certificates.themes.map((x) => ({ value: x.id, label: t(x.label, "ru") || x.id })),
    },
    { type: "month", key: "date", label: "Дата" },
    { type: "text", key: "url", label: "Ссылка для проверки подлинности", placeholder: "https://…" },
    { type: "checkbox", key: "featured", label: "Показывать на главной (избранный)" },
    { type: "checkbox", key: "draft", label: "Черновик: скрыть от посетителей" },
  ],
});

export const contactSettings = (path: Path): SettingsSpec => ({
  title: "Контакт",
  path,
  fields: (): FieldSpec[] => [
    {
      type: "select",
      key: "type",
      label: "Тип",
      options: CONTACT_TYPES.map((x) => ({ value: x, label: CONTACT_LABELS[x] })),
    },
    {
      type: "text",
      key: "value",
      label: "Адрес или ссылка",
      placeholder: "name@example.com или https://…",
    },
  ],
});

export const downloadSettings = (path: Path): SettingsSpec => ({
  title: "Файл для скачивания",
  path,
  fields: (c: Content): FieldSpec[] => {
    const common: FieldSpec[] = [
      {
        type: "select",
        key: "kind",
        label: "Что скачивается",
        options: [
          { value: "file", label: "Загруженный файл или ссылка" },
          { value: "certificates-zip", label: "Все сертификаты одним ZIP (собирается автоматически)" },
        ],
      },
      { type: "text", key: "format", label: "Подпись формата", placeholder: "PDF" },
    ];
    // The ZIP is built from the certificates, in the visitor's language: nothing to upload.
    if (getAt<DownloadItem | undefined>(c, path)?.kind === "certificates-zip") return common;
    return [
      ...common,
      {
        type: "file",
        key: "file",
        label: "Основной файл (до 4 МБ)",
        hint: "Его скачивают на всех языках, у которых нет своего файла. Файл больше 4 МБ загрузите в Google Drive / Dropbox и вставьте ссылку ниже.",
      },
      { type: "text", key: "url", label: "…или внешняя ссылка", placeholder: "https://…" },
      {
        type: "versions",
        key: "versions",
        of: "download",
        label: "Свой файл для языка",
        hint: "Необязательно. Например, портфолио на английском для EN: посетители на этом языке скачают его вместо основного файла.",
      },
    ];
  },
});

export const recommendationSettings = (path: Path): SettingsSpec => ({
  title: "Документ",
  path,
  fields: (): FieldSpec[] => [
    { type: "file", key: "file", label: "Файл (до 4 МБ)" },
    { type: "text", key: "url", label: "…или внешняя ссылка", placeholder: "https://…" },
  ],
});

const SLUG_HINT =
  "Латинские буквы, цифры и дефис, например moon-runner. Пусто — адрес из внутреннего номера. Если поменять адрес, старые ссылки перестанут открываться.";

/** The page address of a game or a case, with a note of the full link. */
function slugField(c: Content, path: Path, section: "games" | "cases"): FieldSpec[] {
  const item = getAt<{ id: string; slug?: string } | undefined>(c, path);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const slug = item?.slug?.trim() || item?.id || "";
  return [
    { type: "text", key: "slug", label: "Адрес страницы", placeholder: item?.id, hint: SLUG_HINT },
    { type: "note", key: "link", text: "Ссылка на страницу:", code: [`${origin}/ru/gamedev/${section}/${slug}`] },
  ];
}

export const gameSettings = (path: Path): SettingsSpec => ({
  title: "Игра",
  path,
  fields: (c: Content): FieldSpec[] => [
    ...slugField(c, path, "games"),
    {
      type: "select",
      key: "status",
      label: "Статус разработки",
      options: GAME_STATUSES.map((s) => ({ value: s, label: t(c.ui[STATUS_KEYS[s]], "ru") || s })),
    },
    { type: "month", key: "released", label: "Дата выпуска" },
    { type: "image", key: "cover", label: "Горизонтальная обложка (16:9)", kind: "covers" },
    { type: "image", key: "poster", label: "Вертикальная обложка (2:3)", kind: "covers" },
    {
      type: "multi",
      key: "cases",
      label: "Связанные кейсы",
      options: (c.gameCases ?? []).map((x) => ({ value: x.id, label: t(x.title, "ru") || t(x.title, "en") || x.id })),
      hint: "Появятся внизу страницы игры. Кейс, в котором выбрана эта игра, показывается и так.",
    },
    { type: "checkbox", key: "draft", label: "Черновик: скрыть от посетителей" },
  ],
});

export const gameCaseSettings = (path: Path): SettingsSpec => ({
  title: "Кейс",
  path,
  fields: (c: Content): FieldSpec[] => [
    ...slugField(c, path, "cases"),
    { type: "month", key: "date", label: "Дата" },
    { type: "image", key: "cover", label: "Обложка", kind: "covers" },
    {
      type: "select",
      key: "game",
      label: "Игра",
      options: [
        { value: "", label: "— не выбрана —" },
        ...(c.games ?? []).map((g) => ({ value: g.id, label: t(g.title, "ru") || t(g.title, "en") || g.id })),
      ],
    },
    { type: "checkbox", key: "draft", label: "Черновик: скрыть от посетителей" },
  ],
});

const STATUS_KEYS: Record<(typeof GAME_STATUSES)[number], UiKey> = {
  released: "statusReleased",
  earlyAccess: "statusEarlyAccess",
  development: "statusDevelopment",
  prototype: "statusPrototype",
  concept: "statusConcept",
};

/** A created section: its page's address (the texts are edited on the page itself). */
export const customSectionSettings = (path: Path): SettingsSpec => ({
  title: "Раздел",
  path,
  fields: (c: Content): FieldSpec[] => {
    const section = getAt<CustomSection | undefined>(c, path);
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const root = c.portfolio === "game" ? "/ru/gamedev" : "/ru";
    const slug = section ? sectionSlug(section, c.customSections) : "";
    const wanted = section?.slug?.trim() ?? "";
    const taken =
      wanted &&
      (RESERVED_SLUGS.has(wanted) ||
        (c.customSections ?? []).some((x) => x.id !== section?.id && sectionSlug(x, c.customSections) === wanted));
    return [
      {
        type: "text",
        key: "slug",
        label: "Адрес страницы раздела",
        placeholder: section?.id,
        hint: "Латинские буквы, цифры и дефис, например digital-projects. Пусто — внутренний номер.",
      },
      ...(taken
        ? [
            {
              type: "note",
              key: "taken",
              text: "Этот адрес уже занят другой страницей сайта — выберите другой, иначе останется внутренний номер.",
            } as FieldSpec,
          ]
        : []),
      { type: "note", key: "link", text: "Ссылка на страницу со всеми карточками:", code: [`${origin}${root}/${slug}`] },
      {
        type: "note",
        key: "texts",
        text: "Название, пункт меню и описание правятся прямо на главной, текст ссылки «Все …» — под карточками, заголовок страницы — на самой странице раздела. Пока в разделе нет карточек, посетители его не видят.",
      },
    ];
  },
});

export const customItemSettings = (path: Path): SettingsSpec => ({
  title: "Карточка",
  path,
  fields: (c: Content): FieldSpec[] => [
    ...((getAt<CustomSection | undefined>(c, path.slice(0, -2))?.categories ?? []).length > 0
      ? [
          {
            type: "select",
            key: "category",
            label: "Рубрика",
            options: [
              { value: "", label: "— нет (только во вкладке «Все») —" },
              ...(getAt<CustomSection>(c, path.slice(0, -2)).categories ?? []).map((x) => ({
                value: x.id,
                label: t(x.label, "ru") || t(x.label, "en") || x.id,
              })),
            ],
          } as FieldSpec,
        ]
      : []),
    { type: "month", key: "date", label: "Дата (необязательно)" },
    { type: "image", key: "cover", label: "Основная обложка", kind: "covers", hint: "Её видят на всех языках, у которых нет своей обложки." },
    { type: "versions", key: "versions", of: "cover", label: "Своя обложка для языка" },
    { type: "checkbox", key: "draft", label: "Черновик: скрыть от посетителей" },
  ],
});

/** The names of the two tabs of the portfolio switch, in every language; common to both portfolios. */
export const portfolioSwitchSettings: SettingsSpec = {
  title: "Переключатель портфолио",
  path: ["ui"],
  fields: (): FieldSpec[] => [
    {
      type: "note",
      key: "about",
      text: "Названия двух вкладок над шапкой. Они общие для обоих портфолио и дизайнов («Минимал» и «Студия»), на всех страницах и в мобильной версии. Адреса страниц не меняются.",
    },
    { type: "l10n", key: "portfolioMain", label: "Первая вкладка (ведёт на /ru)", placeholder: "Название" },
    { type: "l10n", key: "portfolioGame", label: "Вторая вкладка (ведёт на /ru/gamedev)", placeholder: "Название" },
    {
      type: "note",
      key: "empty",
      text: "Если язык оставить пустым, посетители на нём увидят название на другом языке.",
    },
  ],
};

const DESIGN_NAMES: Record<Design, string> = {
  minimal: "Минимал — белый, как в исходном макете",
  editorial: "Журнал — тёплая бумага, антиква",
  studio: "Студия — тёмный, с «живым» портретом",
};

export const designSwitchSettings: SettingsSpec = {
  title: "Переключатель дизайна",
  path: ["designSwitch"],
  fields: (c: Content): FieldSpec[] => {
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const on = DESIGNS.filter((d) => c.designSwitch?.[d]);
    return [
      {
        type: "note",
        key: "about",
        text: "Если отмечено два дизайна или больше, посетители увидят их рядом с выбором языка. Названия кнопок правятся прямо в шапке, отдельно для каждого языка.",
      },
      ...DESIGNS.map((d): FieldSpec => ({ type: "checkbox", key: d, label: DESIGN_NAMES[d] })),
      {
        type: "note",
        key: "links",
        label: "Ссылки",
        text: "У каждого дизайна свой адрес — его можно отправлять. Короткая ссылка сама подберёт язык, а с /ru, /en, /ko откроется нужный.",
        code: (on.length ? on : DESIGNS).flatMap((d) => [`${origin}/${d}`, `${origin}/en/${d}`]),
      },
    ];
  },
};

