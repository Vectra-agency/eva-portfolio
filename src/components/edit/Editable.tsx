"use client";

import {
  createElement,
  useLayoutEffect,
  useRef,
  useState,
  type ElementType,
  type MouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import { LOCALE_NAMES, fallbackFor, t } from "@/lib/i18n";
import { getAt } from "@/lib/content";
import { isPdf, pdfFirstPage } from "@/lib/pdf";
import type { L, Locale, Path } from "@/lib/types";
import { useSite, type EditApi, type SettingsSpec, type UploadKind } from "@/components/site/SiteContext";
import { EyeIcon, EyeOffIcon, FolderIcon, GripIcon, HomeIcon, SwapIcon } from "@/components/site/Icons";
import { glide, listItems, startSort, targetIndex } from "./sort";

/* ───────────────────────── Text ───────────────────────── */

interface TextProps {
  path: Path;
  as?: ElementType;
  className?: string;
  multiline?: boolean;
  /** Shown in the editor when there is no text in any language. */
  placeholder?: string;
}

/**
 * Localized text. On the site it renders the current language (with fallback);
 * in the admin panel it becomes editable in place for the selected language.
 */
export function T({ path, as = "span", className, multiline, placeholder }: TextProps) {
  const { content, locale, edit } = useSite();
  const value = getAt<L | undefined>(content, path);
  if (!edit) {
    const s = t(value, locale);
    return s ? createElement(as, { className }, s) : null;
  }
  return (
    <EditableText
      as={as}
      className={className}
      multiline={multiline}
      value={value?.[locale] ?? ""}
      placeholder={fallbackFor(value, locale) || placeholder || "Введите текст"}
      onChange={(v) => edit.setText(path, v)}
    />
  );
}

/** Plain (not localized) string field, e.g. a year. */
export function Raw({ path, as = "span", className, placeholder }: TextProps) {
  const { content, edit } = useSite();
  const value = getAt<string | undefined>(content, path) ?? "";
  if (!edit) return value ? createElement(as, { className }, value) : null;
  return (
    <EditableText
      as={as}
      className={className}
      value={value}
      placeholder={placeholder ?? "—"}
      onChange={(v) => edit.update(path, v)}
    />
  );
}

/**
 * The text exactly as typed. `innerText` would apply CSS text-transform, so an uppercase
 * heading style would be saved as "ЗАГЛАВНЫЕ БУКВЫ".
 */
function plainText(el: HTMLElement): string {
  let out = "";
  const walk = (node: Node) => {
    node.childNodes.forEach((c) => {
      if (c.nodeType === Node.TEXT_NODE) out += c.nodeValue ?? "";
      else if (c.nodeName === "BR") out += "\n";
      else {
        if ((c.nodeName === "DIV" || c.nodeName === "P") && out && !out.endsWith("\n")) out += "\n";
        walk(c);
      }
    });
  };
  walk(el);
  return out;
}

function EditableText({
  as,
  className,
  value,
  placeholder,
  multiline,
  onChange,
}: {
  as: ElementType;
  className?: string;
  value: string;
  placeholder: string;
  multiline?: boolean;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLElement>(null);

  // The element is uncontrolled while focused so the caret never jumps.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && plainText(el) !== value) el.textContent = value;
  });

  const read = (el: HTMLElement) => {
    let v = plainText(el).replace(/ /g, " ");
    if (!multiline) v = v.replace(/\s*\n\s*/g, " ");
    return v.trim() === "" ? "" : v;
  };

  const Tag = as;
  return (
    <Tag
      ref={ref}
      className={[className, "ed-text", value ? "" : "ed-empty"].filter(Boolean).join(" ")}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      onInput={(e: React.FormEvent<HTMLElement>) => onChange(read(e.currentTarget))}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const v = read(e.currentTarget).trim();
        if (v !== value) onChange(v);
        if (plainText(e.currentTarget) !== v) e.currentTarget.textContent = v;
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") e.currentTarget.blur();
      }}
      onPaste={(e: React.ClipboardEvent<HTMLElement>) => {
        e.preventDefault();
        let text = e.clipboardData.getData("text/plain");
        if (!multiline) text = text.replace(/\s*\n\s*/g, " ");
        document.execCommand("insertText", false, text);
      }}
      onClick={(e: MouseEvent) => e.stopPropagation()}
    />
  );
}

/* ───────────────────────── Images ───────────────────────── */

export function Img({
  src,
  alt,
  className,
  priority,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  /**
   * The picture of the first screen: loaded at once and first, in the size it is shown (`sizes`, as
   * for <img>) and a format the browser reads best, instead of lazily at full size.
   */
  priority?: { sizes: string };
}) {
  const { asset, edit } = useSite();
  const resolved = asset(src);
  const [failed, setFailed] = useState<string | null>(null);
  if (!src) return null;
  if (priority && !edit && resolved.startsWith("/uploads/")) {
    return (
      <Image src={resolved} alt={alt} className={className} fill sizes={priority.sizes} loading="eager" fetchPriority="high" />
    );
  }
  // In the editor a just-published file may not be deployed yet: fetch it from the repo instead.
  const url =
    edit && failed === resolved && src.startsWith("/uploads/")
      ? `/api/admin/file?path=${encodeURIComponent(src)}`
      : resolved;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => edit && setFailed(resolved)}
    />
  );
}

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif";
export const CERTIFICATE_ACCEPT = `${IMAGE_ACCEPT},application/pdf,.pdf`;

/**
 * Uploads a certificate: a picture, or a PDF plus a picture of its first page (what the site shows).
 * The picture goes to `imagePath`, the PDF to `pdfPath`; a picture replacing a PDF clears `pdfPath`.
 */
export async function uploadCertificate(edit: EditApi, file: File, imagePath: Path, pdfPath: Path, hadPdf: boolean) {
  if (isPdf(file)) {
    const firstPage = await pdfFirstPage(file);
    const [pdf, image] = await Promise.all([edit.upload(file, "certificates"), edit.upload(firstPage, "certificates")]);
    edit.update(pdfPath, pdf);
    edit.update(imagePath, image);
  } else {
    edit.update(imagePath, await edit.upload(file, "certificates"));
    if (hadPdf) edit.update(pdfPath, null);
  }
}

/** Removes a language's own version of a file; `versions` itself goes away with the last one. */
export function removeVersion(edit: EditApi, path: Path, versions: Partial<Record<Locale, unknown>> | undefined, locale: Locale) {
  const next = { ...versions };
  delete next[locale];
  edit.update(path, Object.keys(next).length ? next : undefined);
}

/** Image with "upload / replace / remove" controls in the editor. */
export function EditableImage({
  path,
  kind,
  alt,
  className,
  imgClassName,
  empty,
  removable = true,
  pdfPath,
  priority,
}: {
  path: Path;
  kind: UploadKind;
  alt: string;
  className?: string;
  imgClassName?: string;
  empty?: ReactNode;
  removable?: boolean;
  /** A certificate: a PDF can be picked too, and its original is kept here. */
  pdfPath?: Path;
  /** See Img. */
  priority?: { sizes: string };
}) {
  const { content, edit } = useSite();
  const src = getAt<string | null>(content, path);
  const pdf = pdfPath ? getAt<string | null>(content, pdfPath) : null;
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file || !edit) return;
    setBusy(true);
    try {
      if (pdfPath) await uploadCertificate(edit, file, path, pdfPath, !!pdf);
      else edit.update(path, await edit.upload(file, kind));
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={[className, edit ? "ed-image" : ""].filter(Boolean).join(" ")}>
      {src ? <Img src={src} alt={alt} className={imgClassName} priority={priority} /> : empty}
      {edit && (
        <div className="ed-image__bar" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="ed-btn" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? "Загрузка…" : src ? "Заменить" : pdfPath ? "Загрузить JPG / PDF" : "Загрузить"}
          </button>
          {src && removable && (
            <button type="button" className="ed-btn" onClick={() => edit.update(path, null)}>
              Убрать
            </button>
          )}
          <input
            ref={input}
            type="file"
            accept={pdfPath ? CERTIFICATE_ACCEPT : IMAGE_ACCEPT}
            hidden
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </div>
      )}
    </div>
  );
}

/**
 * An image with its own version per language (a publication's cover): `versions.{lang}.{field}`
 * overrides `field` for that language. On the site it shows `shown` (the visitor's version);
 * in the editor, the version for the language being edited: "Заменить" replaces that one,
 * "+ EN" gives the language its own image, "Убрать EN" goes back to the main one.
 */
export function LocalizedImage({
  base,
  field,
  kind,
  shown,
  alt,
  className,
  empty,
}: {
  base: Path;
  field: string;
  kind: UploadKind;
  /** What a visitor in the current language sees, and the language of that version (null: the main one). */
  shown: { src: string | null; lang: Locale | null };
  alt: string;
  className?: string;
  empty?: ReactNode;
}) {
  const { content, locale, edit } = useSite();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<Path>([]);
  const image = shown.src ? <Img src={shown.src} alt={alt} /> : empty;
  if (!edit) return <div className={className}>{image}</div>;

  const versions = getAt<Partial<Record<Locale, Record<string, string | null>>> | undefined>(content, [
    ...base,
    "versions",
  ]);
  const main = getAt<string | null>(content, [...base, field]);
  const own = versions?.[locale]?.[field];
  const others = Object.values(versions ?? {}).some((v) => v?.[field]);
  const tag = locale.toUpperCase();
  const mainPath = [...base, field];
  const ownPath = [...base, "versions", locale, field];

  const choose = (path: Path) => {
    target.current = path;
    input.current?.click();
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      edit.update(target.current, await edit.upload(file, kind));
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={[className, "ed-image"].filter(Boolean).join(" ")}>
      {image}
      {shown.lang && (
        <span className="ed-image__lang" title={`Своя версия для языка: ${LOCALE_NAMES[shown.lang]}`}>
          {shown.lang.toUpperCase()}
        </span>
      )}
      <div className="ed-image__bar" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="ed-btn"
          onClick={() => choose(own ? ownPath : mainPath)}
          disabled={busy}
          title={
            own
              ? `Заменить версию для языка: ${LOCALE_NAMES[locale]}`
              : main
                ? "Заменить основную (её видят все языки без своей версии)"
                : undefined
          }
        >
          {busy ? "Загрузка…" : own || main ? "Заменить" : "Загрузить"}
        </button>
        {!own && (main || others) && (
          <button
            type="button"
            className="ed-btn"
            onClick={() => choose(ownPath)}
            disabled={busy}
            title={`Своя версия для языка «${LOCALE_NAMES[locale]}»: посетители на нём увидят её вместо основной`}
          >
            + {tag}
          </button>
        )}
        {own ? (
          <button
            type="button"
            className="ed-btn"
            onClick={() => removeVersion(edit, [...base, "versions"], versions, locale)}
            disabled={busy}
            title="Убрать версию для этого языка: посетители на нём увидят основную"
          >
            Убрать {tag}
          </button>
        ) : (
          main && (
            <button type="button" className="ed-btn" onClick={() => edit.update(mainPath, null)} disabled={busy}>
              Убрать
            </button>
          )
        )}
        <input ref={input} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
    </div>
  );
}

/* ───────────────────────── Lists ───────────────────────── */

/**
 * The handle an item is dragged by to change its place in the list (see sort.ts). With the keyboard,
 * the arrow keys move it one place up or down.
 */
function DragHandle({
  listPath,
  index,
  length,
  order,
}: {
  listPath: Path;
  index: number;
  length: number;
  order?: number[];
}) {
  const { edit } = useSite();
  if (!edit) return null;
  const list = listPath.join(".");
  const pos = order ? order.indexOf(index) : index;
  const count = order ? order.length : length;
  const move = (from: number, to: number) => flushSync(() => edit.listMove(listPath, from, to));

  const step = (d: -1 | 1, handle: HTMLElement) => {
    const other = order ? order[pos + d] : index + d;
    if (other === undefined || other < 0 || other >= length) return;
    const el = handle.closest<HTMLElement>(".ed-item");
    const before = new Map(el ? listItems(el, list).map((i) => [i.el, i.el.getBoundingClientRect()]) : []);
    // Next to the neighbour, past the items this page doesn't show.
    move(index, targetIndex(index, other, d > 0));
    glide(before);
    // React moved the item, which takes the focus away: give it back.
    const to = targetIndex(index, other, d > 0);
    document
      .querySelector<HTMLElement>(`.ed-tools[data-list="${CSS.escape(list)}"][data-index="${to}"] > .ed-grip`)
      ?.focus();
  };

  return (
    <button
      type="button"
      className="ed-grip"
      title="Перетащите, чтобы поменять порядок"
      aria-label="Переместить (стрелки вверх и вниз)"
      disabled={count < 2}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        startSort(e.nativeEvent, e.currentTarget, list, index, move);
      }}
      onKeyDown={(e) => {
        const d = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : 0;
        if (!d) return;
        e.preventDefault();
        step(d, e.currentTarget);
      }}
    >
      <GripIcon />
    </button>
  );
}

export function ItemTools({
  listPath,
  index,
  length,
  settings,
  what = "элемент",
  order,
  archive,
  transfer,
  draft,
}: {
  listPath: Path;
  index: number;
  length: number;
  settings?: SettingsSpec;
  what?: string;
  /** Indices of the items shown on this page, in order, when it shows only some (for the arrow keys). */
  order?: number[];
  /** A "featured" item: a button takes it off the home page (it stays on `archive.page`) or brings it back. */
  archive?: { featured: boolean; page: string };
  /** A button moves the item to another list: `run` does it, `title` says where. */
  transfer?: { title: string; run: () => void };
  /** The item's `draft` flag: a button hides it from visitors or shows it again. */
  draft?: boolean;
}) {
  const { edit } = useSite();
  if (!edit) return null;
  return (
    <div className="ed-tools" data-list={listPath.join(".")} data-index={index} onClick={(e) => e.stopPropagation()}>
      <DragHandle listPath={listPath} index={index} length={length} order={order} />
      {draft !== undefined && (
        <button
          type="button"
          className={draft ? "is-on" : ""}
          title={draft ? "Черновик: посетители его не видят. Нажмите, чтобы показать" : "Скрыть от посетителей (черновик)"}
          aria-pressed={draft}
          onClick={() => {
            edit.update([...listPath, index, "draft"], draft ? undefined : true);
            edit.notify(draft ? "Снова видно посетителям" : "Черновик: посетители не видят, пока не покажете снова");
          }}
        >
          {draft ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      )}
      {archive && (
        <button
          type="button"
          title={
            archive.featured
              ? `Убрать с главной: останется только на странице «${archive.page}»`
              : "Вернуть на главную"
          }
          onClick={() => {
            edit.update([...listPath, index, "featured"], !archive.featured);
            edit.notify(archive.featured ? `Убрано с главной — теперь только на странице «${archive.page}»` : "Снова на главной");
          }}
        >
          {archive.featured ? <FolderIcon /> : <HomeIcon />}
        </button>
      )}
      {transfer && (
        <button type="button" title={transfer.title} onClick={transfer.run}>
          <SwapIcon />
        </button>
      )}
      {settings && (
        <button type="button" title="Настройки" onClick={() => edit.openSettings(settings)}>
          ⚙
        </button>
      )}
      <button
        type="button"
        title="Удалить"
        className="ed-tools__danger"
        onClick={() => edit.listRemove(listPath, index, `Удалить ${what}? Это действие затронет все языки.`)}
      >
        ✕
      </button>
    </div>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  const { edit } = useSite();
  if (!edit) return null;
  return (
    <button type="button" className="ed-add" onClick={onClick}>
      <span aria-hidden>+</span> {label}
    </button>
  );
}

/** "Черновик" on an item hidden from visitors. */
export function DraftBadge({ item }: { item: { draft?: boolean } }) {
  const { edit } = useSite();
  if (!edit || !item.draft) return null;
  return <span className="ed-badge ed-badge--draft">черновик · не видно посетителям</span>;
}

/** Small "⚙ settings" button for things that are not list items. */
export function SettingsButton({ spec, label = "Настройки" }: { spec: SettingsSpec; label?: string }) {
  const { edit } = useSite();
  if (!edit) return null;
  return (
    <button
      type="button"
      className="ed-btn ed-btn--ghost"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        edit.openSettings(spec);
      }}
    >
      ⚙ {label}
    </button>
  );
}
