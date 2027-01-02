"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n";
import {
  GAME_SEGMENT,
  customIdOf,
  designOf,
  detailOf,
  getAt,
  isArchiveSection,
  isGameArchiveSection,
  sectionSlug,
  setAt,
  sitePath,
  slugOf,
  stampUpdated,
} from "@/lib/content";
import { t } from "@/lib/i18n";
import { portfolioView } from "@/lib/portfolio";
import { compressImage } from "@/lib/image";
import { mergeContent } from "@/lib/merge";
import { isPdf } from "@/lib/pdf";
import { DESIGNS, type Content, type Design, type Locale, type Path, type Portfolio } from "@/lib/types";
import { SiteProvider, type EditApi, type Page, type SettingsSpec, type UploadKind } from "@/components/site/SiteContext";
import { ArchivePage, CertificatesPage, CustomArchivePage, GameCasePage, GamePage, HomePage } from "@/components/site/Pages";
import { FolderIcon } from "@/components/site/Icons";
import { SettingsDialog } from "./SettingsDialog";
import { TextsDialog } from "./TextsDialog";

type Mode = "github" | "local" | "unconfigured";
interface Session {
  authed: boolean;
  mode: Mode;
  passwordConfigured: boolean;
}

const DRAFT_KEY = "eva-admin-draft-v1";

/**
 * A draft saved before the site gained new settings, sections or interface strings would publish
 * without them: take whatever the draft lacks (top-level fields, sections, interface strings) from
 * the published content.
 */
function withNewFields(draft: Content, pub: Content): Content {
  const out = { ...pub, ...draft, sections: { ...pub.sections, ...draft.sections }, ui: { ...pub.ui, ...draft.ui } };
  return JSON.stringify(out) === JSON.stringify(draft) ? draft : out;
}

/** Pages of the sections, with all their items (the home page shows the featured ones). */
const FOLDERS: Record<Portfolio, [Exclude<Page, "home">, string][]> = {
  main: [
    ["experience", "Опыт"],
    ["publications", "Публикации"],
    ["cases", "Кейсы"],
    ["education", "Образование"],
    ["certificates", "Сертификаты"],
    ["achievements", "Достижения"],
    ["awards", "Награды"],
    ["downloads", "Файлы"],
  ],
  game: [
    ["experience", "Опыт"],
    ["games", "Игры"],
    ["cases", "Кейсы"],
    ["education", "Образование"],
    ["certificates", "Сертификаты"],
    ["awards", "Награды"],
    ["publications", "Публикации"],
    ["downloads", "Файлы"],
  ],
};

/** The editor's names of the portfolios when the switch's tabs have none in Russian. */
const PORTFOLIO_FALLBACK: Record<Portfolio, string> = { main: "Портфолио 1", game: "Портфолио 2" };
const PORTFOLIO_KEY = "eva-admin-portfolio";

/** A file larger than one request goes up in parts of this size. */
const PART = 3 * 1024 * 1024;
const MAX_FILE = 50 * 1024 * 1024;
const IMAGE_KINDS = new Set<UploadKind>(["photo", "covers", "certificates"]);

/** The sha git gives these bytes: equal shas, equal files (compared with the site's uploads). */
async function gitSha(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(head.length + bytes.length);
  all.set(head);
  all.set(bytes, head.length);
  const digest = await crypto.subtle.digest("SHA-1", all);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** One part of a large file; a dropped connection is tried again twice before giving up. */
async function sendPart(part: Blob): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch("/api/admin/upload/part", { method: "POST", body: part });
      const data = await res.json();
      if (res.ok) return data.ref as string;
      if (res.status === 401 || res.status === 413 || attempt >= 2) throw new Error(data.error ?? "Ошибка загрузки");
    } catch (e) {
      if (attempt >= 2) throw e instanceof Error ? e : new Error("Ошибка загрузки");
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
}

/**
 * A link clicked in the preview, as a page of the editor: "/ru/gamedev/games/moon" → the game
 * portfolio, the page of that game, in Russian. Null for anything outside the site's pages.
 */
function parseSitePath(href: string, content: Content): { locale: Locale; portfolio: Portfolio; page: Page; hash?: string } | null {
  let url: URL;
  try {
    url = new URL(href, location.href);
  } catch {
    return null;
  }
  if (url.origin !== location.origin) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const locale = parts.shift();
  if (!locale || !(LOCALES as readonly string[]).includes(locale)) return null;
  if ((DESIGNS as readonly string[]).includes(parts[0])) parts.shift();
  let portfolio: Portfolio = "main";
  if (parts[0] === GAME_SEGMENT) {
    portfolio = "game";
    parts.shift();
  }
  const hash = url.hash.slice(1) || undefined;
  const view = portfolioView(content, portfolio);
  const base = { locale: locale as Locale, portfolio, hash };
  if (parts.length === 0) return { ...base, page: "home" };
  if (parts.length === 2 && portfolio === "game" && (parts[0] === "games" || parts[0] === "cases")) {
    const list: { id: string; slug?: string }[] = (parts[0] === "games" ? view.games : view.gameCases) ?? [];
    const item = list.find((x) => slugOf(x) === parts[1] || x.id === parts[1]);
    return item ? { ...base, page: `${parts[0] === "games" ? "game" : "case"}:${item.id}` } : null;
  }
  const [page] = parts;
  if (page === "certificates" || (portfolio === "game" ? isGameArchiveSection(page) : isArchiveSection(page))) {
    return { ...base, page: page as Page };
  }
  const custom = parts.length === 1 && (view.customSections ?? []).find((x) => sectionSlug(x, view.customSections) === page);
  if (custom) return { ...base, page: `custom:${custom.id}` };
  return null;
}

const DESIGN_LABELS: Record<Design, { label: string; hint: string }> = {
  minimal: { label: "Минимал", hint: "Белый фон, одна колонка — как в исходном макете" },
  editorial: { label: "Журнал", hint: "Тёплая бумага, антиква, редакционная вёрстка" },
  studio: { label: "Студия", hint: "Тёмный, крупные градиентные заголовки, «живой» портрет" },
};
const LOCALE_KEY = "eva-admin-locale";

/** Files uploaded in this session but not yet committed, keyed by public path. */
type Pending = Record<string, { repoPath: string; sha: string }>;

interface Draft {
  content: Content;
  pending: Pending;
  savedAt: number;
  /** The published version the draft started from (older drafts lack it). */
  base?: Content;
}

/** "в 2 местах", "в 1 месте": where both the editor and the site changed the same text. */
function conflictNote(conflicts: string[] | undefined): string {
  const n = conflicts?.length ?? 0;
  if (!n) return "";
  const where = n % 10 === 1 && n % 100 !== 11 ? "месте" : "местах";
  return ` В ${n} ${where} один и тот же текст изменили и вы, и сайт: оставлен ваш вариант.`;
}

function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function writeDraft(d: Draft | null) {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const loggedOut = useCallback(() => setSession((s) => (s ? { ...s, authed: false } : s)), []);

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then((r) => r.json())
      .then(setSession)
      .catch(() => setError("Не удалось связаться с сервером"));
  }, []);

  if (error) return <div className="admin-center">{error}</div>;
  if (!session) return <div className="admin-center admin-loading">Загрузка…</div>;
  if (!session.authed)
    return (
      <Login
        passwordConfigured={session.passwordConfigured}
        onSuccess={() => setSession({ ...session, authed: true })}
      />
    );
  return <Editor mode={session.mode} onLogout={loggedOut} />;
}

/* ───────────────────────── Login ───────────────────────── */

function Login({ onSuccess, passwordConfigured }: { onSuccess: () => void; passwordConfigured: boolean }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    passwordConfigured ? "" : "На сервере не задан ADMIN_PASSWORD — добавьте его в настройки окружения.",
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (res.ok) onSuccess();
      else setError(data.error ?? "Не удалось войти");
    } catch {
      setError("Нет связи с сервером");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-center">
      <form className="login" onSubmit={submit}>
        <p className="login__eyebrow">Eva Rovenskaia</p>
        <h1 className="login__title">Редактор портфолио</h1>
        <label className="field">
          <span className="field__label">Пароль</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field__input"
          />
        </label>
        {error && <p className="login__error">{error}</p>}
        <button className="admin-btn admin-btn--primary login__submit" disabled={busy || !password}>
          {busy ? "Проверяем…" : "Войти"}
        </button>
      </form>
    </div>
  );
}

/* ───────────────────────── Editor ───────────────────────── */

interface Toast {
  id: number;
  text: string;
  kind: "info" | "error" | "success";
}

function Editor({ mode, onLogout }: { mode: Mode; onLogout: () => void }) {
  const [published, setPublished] = useState<Content | null>(null);
  const [content, setContent] = useState<Content | null>(null);
  const [pending, setPending] = useState<Pending>({});
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const l = localStorage.getItem(LOCALE_KEY);
      if (l && (LOCALES as readonly string[]).includes(l)) return l as Locale;
    } catch {}
    return "ru";
  });
  const [page, setPage] = useState<Page>("home");
  const [portfolio, setPortfolioState] = useState<Portfolio>(() => {
    try {
      return localStorage.getItem(PORTFOLIO_KEY) === "game" ? "game" : "main";
    } catch {
      return "main";
    }
  });
  const [preview, setPreview] = useState(false);
  const [texts, setTexts] = useState(false);
  const [settings, setSettings] = useState<SettingsSpec | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const blobUrls = useRef(new Map<string, string>());
  /** The site's files by the sha of their bytes, and those uploaded since (see upload). */
  const knownFiles = useRef(new Map<string, string>());

  const notify = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 7000 : 4500);
  }, []);

  /* The site's files by their bytes: a file picked again is recognised instead of stored twice. */
  useEffect(() => {
    fetch("/api/admin/uploads", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { files?: Record<string, string> } | null) => {
        for (const [path, sha] of Object.entries(data?.files ?? {})) {
          if (!knownFiles.current.has(sha)) knownFiles.current.set(sha, path);
        }
      })
      .catch(() => {});
  }, []);

  /* Load published content, then restore an unpublished draft if there is one. */
  useEffect(() => {
    fetch("/api/admin/content", { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (r.status === 401) return onLogout();
        if (!r.ok) throw new Error(data.error);
        const pub = data.content as Content;
        setPublished(pub);
        const draft = readDraft();
        if (draft && JSON.stringify(draft.content) !== JSON.stringify(pub)) {
          // If the site changed since the draft was started (e.g. an AI assistant's edit), keep both.
          const changed = !!draft.base && JSON.stringify(draft.base) !== JSON.stringify(pub);
          const merged = draft.base ? mergeContent(draft.base, draft.content, pub) : null;
          setContent(merged ? merged.content : withNewFields(draft.content, pub));
          setPending(draft.pending ?? {});
          notify(
            changed
              ? `Восстановлен неопубликованный черновик. Сайт за это время изменился — изменения объединены.${conflictNote(merged?.conflicts)}`
              : "Восстановлен неопубликованный черновик",
          );
        } else {
          setContent(pub);
        }
      })
      .catch((e: Error) => setLoadError(e.message || "Не удалось загрузить содержимое"));
  }, [notify, onLogout]);

  const dirty = useMemo(
    () => !!content && !!published && JSON.stringify(content) !== JSON.stringify(published),
    [content, published],
  );

  /* The design is a page-level attribute: preview the one being edited. */
  const design = content ? designOf(content) : null;
  useEffect(() => {
    if (design) document.documentElement.dataset.design = design;
  }, [design]);

  /* Keep the draft in the browser so a reload or closed tab loses nothing. */
  useEffect(() => {
    if (!content || !published) return;
    const id = setTimeout(
      () => writeDraft(dirty ? { content, pending, savedAt: Date.now(), base: published } : null),
      250,
    );
    return () => clearTimeout(id);
  }, [content, pending, published, dirty]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(LOCALE_KEY, l);
    } catch {}
  }, []);

  const update = useCallback((path: Path, value: unknown) => {
    setContent((c) => (c ? setAt(c, path, value) : c));
  }, []);

  const setPortfolio = useCallback((p: Portfolio) => {
    setPortfolioState(p);
    try {
      localStorage.setItem(PORTFOLIO_KEY, p);
    } catch {}
  }, []);

  const upload = useCallback(
    async (file: File, kind: UploadKind, onProgress?: (share: number) => void): Promise<string> => {
      let blob: Blob = file;
      let name = file.name;
      if (IMAGE_KINDS.has(kind) && file.type.startsWith("image/") && file.type !== "image/gif" && !isPdf(file)) {
        ({ blob, name } = await compressImage(file, kind as "photo" | "covers" | "certificates"));
      }
      const large = blob.size > 4 * 1024 * 1024;
      if (large && IMAGE_KINDS.has(kind) && kind !== "certificates") {
        throw new Error("Изображение больше 4 МБ даже после сжатия — уменьшите его и попробуйте снова.");
      }
      if (blob.size > MAX_FILE) {
        throw new Error("Файл больше 50 МБ. Сожмите его или выложите на YouTube / VK Видео / в облако и вставьте ссылку.");
      }
      // The very same bytes are already on the site: most likely an old copy of the file was picked
      // (the new version has the same name but didn't reach this folder). Say so, and reuse the file.
      let sha = "";
      try {
        sha = await gitSha(blob);
      } catch {}
      const same = sha ? knownFiles.current.get(sha) : undefined;
      if (same) {
        notify(
          `«${file.name}» побайтно совпадает с файлом, который уже загружен на сайт (${same.split("/").pop()}), — поставлен он. ` +
            "Если вы выбирали новую версию, проверьте файл на компьютере: в этой папке лежит старая копия с тем же названием.",
          "error",
        );
        onProgress?.(1);
        return same;
      }
      setUploads((n) => n + 1);
      try {
        let res: Response;
        if (large) {
          // In parts of 3 MB, then put together on the server.
          const parts: string[] = [];
          for (let at = 0; at < blob.size; at += PART) {
            parts.push(await sendPart(blob.slice(at, at + PART)));
            onProgress?.(Math.min(0.95, (at + PART) / blob.size));
          }
          res = await fetch("/api/admin/upload/assemble", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, kind, size: blob.size, parts }),
          });
        } else {
          res = await fetch(`/api/admin/upload?name=${encodeURIComponent(name)}&kind=${encodeURIComponent(kind)}`, {
            method: "POST",
            body: blob,
          });
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Ошибка загрузки");
        if (sha) knownFiles.current.set(sha, data.path);
        onProgress?.(1);
        blobUrls.current.set(data.path, URL.createObjectURL(blob));
        if (data.sha) {
          setPending((p) => ({ ...p, [data.path]: { repoPath: data.repoPath, sha: data.sha } }));
        }
        return data.path as string;
      } finally {
        setUploads((n) => n - 1);
      }
    },
    [],
  );

  const edit = useMemo<EditApi>(
    () => ({
      update,
      setText: (path, value) => update([...path, locale], value),
      listAdd: (path, item, index) =>
        setContent((c) => {
          if (!c) return c;
          const list = [...(getAt<unknown[]>(c, path) ?? [])];
          list.splice(index ?? list.length, 0, item);
          return setAt(c, path, list);
        }),
      listRemove: (path, index, confirmText) => {
        if (confirmText && !confirm(confirmText)) return;
        setContent((c) => {
          if (!c) return c;
          const list = [...(getAt<unknown[]>(c, path) ?? [])];
          list.splice(index, 1);
          return setAt(c, path, list);
        });
      },
      listMove: (path, from, to) =>
        setContent((c) => {
          if (!c) return c;
          const list = [...(getAt<unknown[]>(c, path) ?? [])];
          if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return c;
          list.splice(to, 0, ...list.splice(from, 1));
          return setAt(c, path, list);
        }),
      upload,
      openSettings: setSettings,
      setLocale,
      goto: (p, hash, to) => {
        if (to) setPortfolio(to);
        setPage(p);
        requestAnimationFrame(() => {
          if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: "smooth" });
          else window.scrollTo({ top: 0 });
        });
      },
      notify: (text, kind = "info") => notify(text, kind),
    }),
    [update, upload, setLocale, setPortfolio, locale, notify],
  );

  const asset = useCallback(
    (p: string | null | undefined) => {
      if (!p) return "";
      const local = blobUrls.current.get(p);
      if (local) return local;
      const pend = pending[p];
      if (pend) return `/api/admin/file?sha=${pend.sha}&path=${encodeURIComponent(p)}`;
      return p;
    },
    [pending],
  );

  const publish = async () => {
    if (!content || !published || publishing) return;
    if (uploads > 0) {
      notify("Дождитесь окончания загрузки файлов", "error");
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    setPublishing(true);
    // "Updated" moves to this month, unless it was corrected by hand in this draft.
    const sent = stampUpdated(content, published);
    try {
      const res = await fetch("/api/admin/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `base`: what the editor started from, so changes published since are merged, not overwritten.
        body: JSON.stringify({ content: sent, pending: Object.values(pending), base: published }),
      });
      const data = await res.json();
      if (res.status === 401) {
        notify("Сессия истекла — войдите снова. Черновик сохранён.", "error");
        onLogout();
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Ошибка публикации");
      const saved = (data.merged as Content | undefined) ?? sent;
      setPublished(saved);
      // Show what was saved, keeping anything typed while publishing.
      if (saved !== content) {
        setContent((now) => (now === content ? saved : mergeContent(content, now ?? content, saved).content));
      }
      setPending({});
      writeDraft(null);
      notify(
        (data.mode === "github"
          ? "Опубликовано. Сайт обновится примерно через минуту."
          : "Сохранено в файлы проекта.") +
          (data.merged
            ? ` Пока редактор был открыт, сайт изменили (например, через ИИ-ассистента) — эти изменения тоже сохранены.${conflictNote(data.conflicts)}`
            : ""),
        "success",
      );
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setPublishing(false);
    }
  };

  const discard = () => {
    if (!published || !confirm("Отменить все неопубликованные изменения?")) return;
    setContent(published);
    setPending({});
    writeDraft(null);
  };

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    onLogout();
  };

  /* Ctrl/Cmd+S publishes. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        document.getElementById("admin-publish")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loadError) return <div className="admin-center login__error">{loadError}</div>;
  if (!content) return <div className="admin-center admin-loading">Загрузка содержимого…</div>;

  const detail = detailOf(page);
  const view = portfolioView(content, portfolio);
  // The built-in sections' pages, then those of the sections she created.
  const folders: [Exclude<Page, "home">, string][] = [
    ...FOLDERS[portfolio],
    ...(view.customSections ?? []).map((x): [Exclude<Page, "home">, string] => [
      `custom:${x.id}`,
      t(x.title, "ru") || t(x.title, locale) || "Новый раздел",
    ]),
  ];
  const customPage = customIdOf(page);

  /* In the preview, links inside the site open its pages here, with the unpublished changes. */
  const followInPreview = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href");
    if (!a || !href || href.startsWith("#") || a.target === "_blank" || a.hasAttribute("download")) return;
    const to = parseSitePath(href, content);
    if (!to) return;
    e.preventDefault();
    if (to.locale !== locale) setLocale(to.locale);
    edit.goto(to.page, to.hash, to.portfolio);
  };

  return (
    <SiteProvider
      content={content}
      portfolio={portfolio}
      locale={locale}
      page={page}
      edit={preview ? null : edit}
      asset={asset}
      key={preview ? "preview" : "edit"}
    >
      <div lang={locale} onClickCapture={preview ? followInPreview : undefined} className={preview ? "admin-preview" : undefined}>
        {detail?.kind === "game" ? (
          <GamePage id={detail.id} />
        ) : detail?.kind === "case" ? (
          <GameCasePage id={detail.id} />
        ) : customPage ? (
          <CustomArchivePage id={customPage} />
        ) : page === "home" ? (
          <HomePage />
        ) : page === "certificates" ? (
          <CertificatesPage />
        ) : (
          <ArchivePage
            section={page as Exclude<Page, "home" | "certificates" | `game:${string}` | `case:${string}` | `custom:${string}`>}
          />
        )}
      </div>

      {mode === "unconfigured" && (
        <div className="admin-banner">
          Хранилище не настроено: добавьте GITHUB_TOKEN и GITHUB_REPO в переменные окружения Vercel. Пока
          изменения можно только сохранить как черновик в этом браузере.
        </div>
      )}

      <div className="admin-bar" role="toolbar" aria-label="Редактор">
        <div className="admin-bar__group">
          <div className="seg" role="group" aria-label="Язык редактирования">
            {LOCALES.map((l) => (
              <button
                key={l}
                type="button"
                className={l === locale ? "is-active" : ""}
                onClick={() => setLocale(l)}
                title={`Редактировать: ${LOCALE_NAMES[l]}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="seg seg--portfolio" role="group" aria-label="Портфолио">
            {(["main", "game"] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={portfolio === p ? "is-active" : ""}
                onClick={() => edit.goto("home", undefined, p)}
                title={p === "game" ? "Второе портфолио: адреса /ru/gamedev…" : "Первое портфолио: адреса /ru…"}
              >
                {t(content.ui[p === "game" ? "portfolioGame" : "portfolioMain"], "ru") || PORTFOLIO_FALLBACK[p]}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Страница">
            <button type="button" className={page === "home" ? "is-active" : ""} onClick={() => edit.goto("home")}>
              Главная
            </button>
            <label
              className={`seg__select${page !== "home" ? " is-active" : ""}`}
              title="Страницы разделов: все записи, включая убранные с главной"
            >
              <FolderIcon />
              <select
                value={page === "home" || detail ? "" : page}
                onChange={(e) => e.target.value && edit.goto(e.target.value as Page)}
                aria-label="Папка раздела"
              >
                {(page === "home" || detail) && <option value="">{detail ? (detail.kind === "game" ? "Страница игры" : "Страница кейса") : "Папки"}</option>}
                {folders.map(([p, label]) => (
                  <option key={p} value={p}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="seg seg--design" role="group" aria-label="Дизайн сайта">
            <span className="seg__label">Дизайн</span>
            {DESIGNS.map((d) => (
              <button
                key={d}
                type="button"
                className={design === d ? "is-active" : ""}
                onClick={() => update(["design"], d)}
                title={DESIGN_LABELS[d].hint}
              >
                {DESIGN_LABELS[d].label}
              </button>
            ))}
          </div>
        </div>

        <div className="admin-bar__status" aria-live="polite">
          <span className={`dot${dirty ? " dot--dirty" : ""}`} />
          {uploads > 0 ? "Загрузка…" : dirty ? "Есть изменения" : "Опубликовано"}
        </div>

        <div className="admin-bar__group">
          <button
            type="button"
            className="admin-btn"
            onClick={() => setTexts(true)}
            disabled={preview}
            title="Все надписи этого портфолио на трёх языках: кнопки, подписи, заголовки, меню, подвал"
          >
            Аа Надписи
          </button>
          <button
            type="button"
            className={`admin-btn${preview ? " admin-btn--on" : ""}`}
            onClick={() => setPreview((v) => !v)}
            aria-pressed={preview}
            title="Посмотреть страницу так, как её увидят посетители после публикации: без черновиков и кнопок редактора"
          >
            {preview ? "✎ К редактированию" : "◉ Предпросмотр"}
          </button>
          <button type="button" className="admin-btn" onClick={discard} disabled={!dirty || publishing}>
            Отменить
          </button>
          <button
            id="admin-publish"
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={publish}
            disabled={!dirty || publishing || mode === "unconfigured"}
          >
            {publishing ? "Публикуем…" : "Опубликовать"}
          </button>
          <a
            className="admin-btn admin-btn--icon"
            href={sitePath(page, locale, null, portfolio, view)}
            target="_blank"
            title="Открыть опубликованную страницу"
          >
            ↗
          </a>
          <button type="button" className="admin-btn admin-btn--icon" onClick={logout} title="Выйти">
            ⎋
          </button>
        </div>
      </div>

      {settings && !preview && <SettingsDialog spec={settings} onClose={() => setSettings(null)} />}
      {texts && !preview && <TextsDialog onClose={() => setTexts(false)} />}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </SiteProvider>
  );
}
