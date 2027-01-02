"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n";
import { getAt, hasCertificateFile, hasCover, hasDownloadFile } from "@/lib/content";
import type { CertificateVersion, DownloadVersion, L, Locale, LocaleFiles, Path, PublicationVersion } from "@/lib/types";
import { useSite, type FieldSpec, type SettingsSpec, type UploadKind } from "@/components/site/SiteContext";
import { CERTIFICATE_ACCEPT, IMAGE_ACCEPT, Img, removeVersion, uploadCertificate } from "@/components/edit/Editable";

const FILE_ACCEPT = ".pdf,.doc,.docx,.zip,.ppt,.pptx,.xls,.xlsx,.txt,.rtf,image/*";

/** A page address as it's typed: latin letters, digits and dashes only. */
const slugInput = (v: string) =>
  v
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 64);

type Versions = Partial<Record<Locale, CertificateVersion | DownloadVersion | PublicationVersion>>;

export function SettingsDialog({ spec, onClose }: { spec: SettingsSpec; onClose: () => void }) {
  const { content } = useSite();
  const item = getAt<Record<string, unknown> | undefined>(content, spec.path);
  const ref = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(() => onClose());

  // Once, on opening: `onClose` is a new function on every edit, and focusing the first field
  // again after each keystroke would pull the caret out of the field being typed in.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("input, select, button")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The item was deleted or moved away.
  if (!item) return null;

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={spec.title} ref={ref}>
        <div className="dialog__head">
          <h2>{spec.title}</h2>
          <button type="button" className="admin-btn admin-btn--icon" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
        <p className="dialog__note">Изменения применяются сразу и попадут на сайт после «Опубликовать».</p>
        <div className="dialog__body">
          {spec.fields(content).map((f) => (
            <Field key={f.key} field={f} spec={spec} value={item[f.key]} />
          ))}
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

function Field({ field, spec, value }: { field: FieldSpec; spec: SettingsSpec; value: unknown }) {
  const { edit, content } = useSite();
  const set = (v: unknown) => edit?.update([...spec.path, field.key], v);

  switch (field.type) {
    case "text":
      return (
        <label className="field">
          <span className="field__label">{field.label}</span>
          <input
            className="field__input"
            value={(value as string) ?? ""}
            placeholder={field.placeholder}
            onChange={(e) => set(field.key === "slug" ? slugInput(e.target.value) : e.target.value)}
          />
          {field.hint && <span className="field__hint">{field.hint}</span>}
        </label>
      );
    case "month":
      return (
        <label className="field">
          <span className="field__label">{field.label}</span>
          <input
            type="month"
            className="field__input"
            value={((value as string) ?? "").slice(0, 7)}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      );
    case "select":
      return (
        <label className="field">
          <span className="field__label">{field.label}</span>
          <select
            className="field__input"
            value={(value as string) ?? ""}
            onChange={(e) => set(field.key === "category" && !e.target.value ? undefined : e.target.value)}
          >
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      );
    case "checkbox":
      return (
        <label className="field field--check">
          {/* An unticked flag goes away instead of staying as `false` (drafts, "featured" keep `false`). */}
          <input type="checkbox" checked={!!value} onChange={(e) => set(e.target.checked ? true : field.key === "draft" ? undefined : false)} />
          <span>{field.label}</span>
        </label>
      );
    case "l10n": {
      const texts = (value as L | undefined) ?? {};
      return (
        <fieldset className="field">
          <legend className="field__label">{field.label}</legend>
          {LOCALES.map((l) => (
            <label key={l} className="field__row">
              <span className="field__tag">{l.toUpperCase()}</span>
              <input
                className="field__input"
                lang={l}
                value={texts[l] ?? ""}
                placeholder={field.placeholder ? `${field.placeholder} (${LOCALE_NAMES[l]})` : LOCALE_NAMES[l]}
                onChange={(e) => set({ ...texts, [l]: e.target.value })}
                onBlur={(e) => e.target.value !== e.target.value.trim() && set({ ...texts, [l]: e.target.value.trim() })}
              />
            </label>
          ))}
          {field.hint && <span className="field__hint">{field.hint}</span>}
        </fieldset>
      );
    }
    case "multi": {
      const chosen = Array.isArray(value) ? (value as string[]) : [];
      return (
        <fieldset className="field">
          <legend className="field__label">{field.label}</legend>
          {field.options.length === 0 && <span className="field__hint">Пока не из чего выбрать.</span>}
          {field.options.map((o) => (
            <label key={o.value} className="field field--check">
              <input
                type="checkbox"
                checked={chosen.includes(o.value)}
                onChange={(e) => set(e.target.checked ? [...chosen, o.value] : chosen.filter((v) => v !== o.value))}
              />
              <span>{o.label}</span>
            </label>
          ))}
          {field.hint && <span className="field__hint">{field.hint}</span>}
        </fieldset>
      );
    }
    case "links": {
      const links = (value as Partial<Record<Locale, string>>) ?? {};
      return (
        <fieldset className="field">
          <legend className="field__label">{field.label}</legend>
          {LOCALES.map((l) => (
            <label key={l} className="field__row">
              <span className="field__tag">{l.toUpperCase()}</span>
              <input
                className="field__input"
                type="url"
                placeholder={`https://… (${LOCALE_NAMES[l]})`}
                value={links[l] ?? ""}
                onChange={(e) => {
                  const next = { ...links, [l]: e.target.value };
                  if (!e.target.value) delete next[l];
                  set(next);
                }}
              />
            </label>
          ))}
          <span className="field__hint">На карточке появятся кнопки RU / EN / KO для каждой заполненной ссылки.</span>
        </fieldset>
      );
    }
    case "image": {
      if (!field.pdf) {
        return (
          <UploadField
            label={field.label}
            value={value as string | null}
            kind={field.kind}
            onChange={set}
            image
            hint={field.hint}
          />
        );
      }
      // A certificate: a picture, or a PDF whose first page becomes the picture.
      const pdfPath = [...spec.path, "file"];
      const pdf = getAt<string | null>(content, pdfPath);
      return (
        <UploadField
          label={field.label}
          value={value as string | null}
          kind={field.kind}
          image
          accept={CERTIFICATE_ACCEPT}
          hint={[pdf && `PDF: ${pdf.split("/").pop()} — посетители откроют его из просмотра сертификата.`, field.hint]
            .filter(Boolean)
            .join(" ")}
          onPick={(file) => uploadCertificate(edit!, file, [...spec.path, field.key], pdfPath, !!pdf)}
          onChange={(v) => {
            set(v);
            if (v === null && pdf) edit?.update(pdfPath, null);
          }}
        />
      );
    }
    case "file":
      return (
        <UploadField label={field.label} value={value as string | null} kind="files" onChange={set} hint={field.hint} />
      );
    case "localeFiles": {
      const files = (value as LocaleFiles | undefined) ?? {};
      // The last file removed takes `files` away.
      const setFile = (l: Locale, path: string | null) => {
        const next = { ...files };
        if (path) next[l] = path;
        else delete next[l];
        set(Object.keys(next).length ? next : undefined);
      };
      return (
        <fieldset className="field">
          <legend className="field__label">{field.label}</legend>
          <div className="versions">
            {LOCALES.map((l) => (
              <LocaleFileRow key={l} locale={l} file={files[l] ?? null} onChange={(v) => setFile(l, v)} />
            ))}
          </div>
          {field.hint && <span className="field__hint">{field.hint}</span>}
        </fieldset>
      );
    }
    case "versions":
      return (
        <fieldset className="field">
          <legend className="field__label">{field.label}</legend>
          <div className="versions">
            {LOCALES.map((l) => (
              <VersionRow
                key={l}
                locale={l}
                of={field.of}
                versionsPath={[...spec.path, field.key]}
                versions={value as Versions | undefined}
              />
            ))}
          </div>
          {field.hint && <span className="field__hint">{field.hint}</span>}
        </fieldset>
      );
    case "note":
      return (
        <div className="field field--note">
          {field.label && <span className="field__label">{field.label}</span>}
          <p className="field__hint">{field.text}</p>
          {field.code && field.code.length > 0 && (
            <ul className="field__codes">
              {field.code.map((c) => (
                <li key={c}>
                  <code>{c}</code>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
  }
}

function UploadField({
  label,
  value,
  kind,
  onChange,
  image,
  hint,
  accept,
  onPick,
}: {
  label: string;
  value: string | null;
  kind: UploadKind;
  onChange: (v: string | null) => void;
  image?: boolean;
  hint?: string;
  accept?: string;
  /** Uploads and stores the picked file itself (instead of `onChange` with its path). */
  onPick?: (file: File) => Promise<void>;
}) {
  const { edit } = useSite();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file || !edit) return;
    setBusy(true);
    try {
      if (onPick) await onPick(file);
      else onChange(await edit.upload(file, kind));
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="field">
      <span className="field__label">{label}</span>
      {value && image && (
        <div className="field__preview">
          <Img src={value} alt="" />
        </div>
      )}
      {value && !image && <span className="field__file">{value.split("/").pop()}</span>}
      <div className="field__actions">
        <button type="button" className="admin-btn" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Загрузка…" : value ? "Заменить файл" : "Выбрать файл"}
        </button>
        {value && (
          <button type="button" className="admin-btn" onClick={() => onChange(null)}>
            Убрать
          </button>
        )}
      </div>
      {hint && <span className="field__hint">{hint}</span>}
      <input
        ref={input}
        type="file"
        hidden
        accept={accept ?? (image ? IMAGE_ACCEPT : FILE_ACCEPT)}
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}

const ARTICLE_ACCEPT = ".docx,.doc,.pdf,.rtf,.txt,image/jpeg,image/png,image/webp";

/** One language's file of a publication or a case (the article as DOCX or PDF). */
function LocaleFileRow({
  locale: l,
  file,
  onChange,
}: {
  locale: Locale;
  file: string | null;
  onChange: (path: string | null) => void;
}) {
  const { edit, locale: editing } = useSite();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (!edit) return null;

  const pick = async (picked?: File) => {
    if (!picked) return;
    setBusy(true);
    try {
      onChange(await edit.upload(picked, "files"));
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={`version${l === editing ? " is-current" : ""}`}>
      <div className="version__head">
        <span className="field__tag">{l.toUpperCase()}</span>
        <span className="version__lang">{LOCALE_NAMES[l]}</span>
        {l === editing && <span className="version__now">сейчас редактируете</span>}
      </div>
      {file ? <span className="field__file">{file.split("/").pop()}</span> : <span className="version__empty">Нет файла</span>}
      <div className="field__actions">
        <button type="button" className="admin-btn" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Загрузка…" : file ? "Заменить" : "Выбрать файл"}
        </button>
        {file && (
          <button type="button" className="admin-btn" onClick={() => onChange(null)}>
            Убрать
          </button>
        )}
      </div>
      <input ref={input} type="file" hidden accept={ARTICLE_ACCEPT} onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

/**
 * One language's own version: of a certificate (a picture or a PDF), of a download (a file or a link)
 * or of a publication's cover (a picture).
 */
function VersionRow({
  locale: l,
  of,
  versionsPath,
  versions,
}: {
  locale: Locale;
  of: "certificate" | "download" | "cover";
  versionsPath: Path;
  versions: Versions | undefined;
}) {
  const { edit, locale: editing } = useSite();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (!edit) return null;

  const path = [...versionsPath, l];
  const cert = of === "certificate";
  const cover = of === "cover";
  const v = versions?.[l];
  const image = cert
    ? ((v as CertificateVersion | undefined)?.image ?? null)
    : cover
      ? ((v as PublicationVersion | undefined)?.cover ?? null)
      : null;
  const file = cover ? null : ((v as CertificateVersion | DownloadVersion | undefined)?.file ?? null);
  const url = of === "download" ? ((v as DownloadVersion | undefined)?.url ?? "") : "";
  const has = cert
    ? hasCertificateFile(v as CertificateVersion | undefined)
    : cover
      ? hasCover(v as PublicationVersion | undefined)
      : hasDownloadFile(v as DownloadVersion | undefined);
  // A picture (certificate, cover) is the whole version; a download may keep its link without a file.
  const picture = cert || cover;
  const remove = () => removeVersion(edit, versionsPath, versions, l);

  const pick = async (picked?: File) => {
    if (!picked) return;
    setBusy(true);
    try {
      if (cert) await uploadCertificate(edit, picked, [...path, "image"], [...path, "file"], !!file);
      else if (cover) edit.update(path, { cover: await edit.upload(picked, "covers") });
      else edit.update(path, { file: await edit.upload(picked, "files"), url });
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  // A download keeps its link when the file is removed, and goes away when both are empty.
  const setUrl = (next: string) => (next || file ? edit.update(path, { file, url: next }) : remove());
  const removeFile = () => (!url.trim() ? remove() : edit.update(path, { file: null, url }));

  return (
    <div className={`version${l === editing ? " is-current" : ""}`}>
      <div className="version__head">
        <span className="field__tag">{l.toUpperCase()}</span>
        <span className="version__lang">{LOCALE_NAMES[l]}</span>
        {l === editing && <span className="version__now">сейчас редактируете</span>}
      </div>
      {image && (
        <span className="version__thumb">
          <Img src={image} alt="" />
        </span>
      )}
      {file && <span className="field__file">{file.split("/").pop()}</span>}
      {!has && (
        <span className="version__empty">
          {cert
            ? "Нет — показывается основная версия"
            : cover
              ? "Нет — показывается основная обложка"
              : "Нет — скачивается основной файл"}
        </span>
      )}
      <div className="field__actions">
        <button type="button" className="admin-btn" onClick={() => input.current?.click()} disabled={busy}>
          {busy
            ? "Загрузка…"
            : (picture ? has : file)
              ? "Заменить"
              : cert
                ? "Выбрать JPG / PDF"
                : cover
                  ? "Выбрать картинку"
                  : "Выбрать файл"}
        </button>
        {(picture ? has : file) && (
          <button type="button" className="admin-btn" onClick={picture ? remove : removeFile}>
            Убрать
          </button>
        )}
      </div>
      {of === "download" && !file && (
        <input
          className="field__input"
          type="url"
          placeholder="…или ссылка https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      )}
      <input
        ref={input}
        type="file"
        hidden
        accept={cert ? CERTIFICATE_ACCEPT : cover ? IMAGE_ACCEPT : FILE_ACCEPT}
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}
