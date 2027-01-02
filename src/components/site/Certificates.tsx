"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LOCALES, LOCALE_NAMES, formatMonth, t } from "@/lib/i18n";
import { certificateFor, hasCertificateFile, uid } from "@/lib/content";
import type { Certificate, Locale, Path } from "@/lib/types";
import {
  AddButton,
  CERTIFICATE_ACCEPT,
  Img,
  ItemTools,
  T,
  removeVersion,
  uploadCertificate,
} from "@/components/edit/Editable";
import { ArrowUpRightIcon, AwardIcon, CloseIcon, ChevronIcon, PrevIcon } from "./Icons";
import { useSite } from "./SiteContext";
import { certificateSettings } from "./specs";

export function newCertificate(theme: string, featured: boolean): Certificate {
  const month = new Date().toISOString().slice(0, 7);
  return { id: uid("cert"), title: {}, issuer: {}, date: month, theme, image: null, featured };
}

/** Certificates with their position in content.certificates.items (needed for editing). */
export type IndexedCert = { cert: Certificate; index: number };

export function CertCard({
  item,
  onOpen,
  order,
  style,
}: {
  item: IndexedCert;
  onOpen: () => void;
  /** Indices of the certificates shown next to this one (for ↑ ↓ in the editor). */
  order?: number[];
  style?: React.CSSProperties;
}) {
  const { content, locale, edit, asset } = useSite();
  const { cert, index } = item;
  const base = ["certificates", "items", index];
  const title = t(cert.title, locale);
  // The version for this language: its own one, or the main one.
  const shown = certificateFor(cert, locale);
  const own = edit ? LOCALES.filter((l) => hasCertificateFile(cert.versions?.[l])) : [];

  return (
    <figure className={`cert${edit ? " ed-item" : ""}`} data-reveal style={style}>
      {edit ? (
        <CertThumbEditor cert={cert} base={base} alt={title} />
      ) : !shown.image && shown.file ? (
        // A PDF without a picture of it: open the PDF itself.
        <a className="cert__thumb" href={asset(shown.file)} target="_blank" rel="noopener noreferrer" aria-label={title}>
          <CertImage src={shown.image} alt={title} />
        </a>
      ) : (
        <button type="button" className="cert__thumb" onClick={onOpen} aria-label={title}>
          <CertImage src={shown.image} alt={title} />
        </button>
      )}
      {(shown.file || (edit && shown.lang)) && (
        <span className="cert__badges" aria-hidden>
          {shown.file && <span className="cert__pdf">PDF</span>}
          {edit && shown.lang && (
            <span className="cert__lang" title={`Версия для языка: ${LOCALE_NAMES[shown.lang]}`}>
              {shown.lang.toUpperCase()}
            </span>
          )}
        </span>
      )}
      <figcaption className="cert__caption">
        <T path={[...base, "title"]} className="cert__title" placeholder="Название сертификата" />
        <span className="cert__meta">
          <T path={[...base, "issuer"]} placeholder="Кем выдан" />
          {cert.date && <span className="cert__date">{formatMonth(cert.date, locale)}</span>}
        </span>
        {edit && !cert.featured && <span className="ed-badge">не на главной</span>}
        {edit && cert.draft && <span className="ed-badge ed-badge--draft">черновик</span>}
        {own.length > 0 && (
          <span className="ed-badge" title="У этих языков своя версия сертификата">
            свои версии: {own.map((l) => l.toUpperCase()).join(" · ")}
          </span>
        )}
      </figcaption>
      <ItemTools
        listPath={["certificates", "items"]}
        index={index}
        length={content.certificates.items.length}
        order={order}
        archive={{ featured: cert.featured, page: t(content.ui.archiveTitle, "ru") || "Архив сертификатов" }}
        settings={certificateSettings(base)}
        what="сертификат"
        draft={!!cert.draft}
      />
    </figure>
  );
}

function CertImage({ src, alt }: { src: string | null; alt: string }) {
  const { asset } = useSite();
  if (!src)
    return (
      <span className="cert__empty">
        <AwardIcon />
      </span>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(src)} alt={alt} loading="lazy" decoding="async" />;
}

/**
 * The picture of a certificate in the editor. It shows the version for the language being edited;
 * "Заменить" replaces that version, "+ EN" gives this language a version of its own.
 */
function CertThumbEditor({ cert, base, alt }: { cert: Certificate; base: Path; alt: string }) {
  const { locale, edit } = useSite();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<"main" | "own">("main");
  if (!edit) return null;

  const shown = certificateFor(cert, locale);
  const ownVersion = cert.versions?.[locale];
  const own = hasCertificateFile(ownVersion);
  const main = hasCertificateFile(cert);
  const tag = locale.toUpperCase();

  const choose = (which: "main" | "own") => {
    target.current = which;
    input.current?.click();
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      if (target.current === "own") {
        const v = [...base, "versions", locale];
        await uploadCertificate(edit, file, [...v, "image"], [...v, "file"], !!ownVersion?.file);
      } else {
        await uploadCertificate(edit, file, [...base, "image"], [...base, "file"], !!cert.file);
      }
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="cert__thumb ed-image">
      {shown.image ? (
        <Img src={shown.image} alt={alt} />
      ) : (
        <div className="cert__empty">
          <AwardIcon />
        </div>
      )}
      <div className="ed-image__bar" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="ed-btn"
          onClick={() => choose(own ? "own" : "main")}
          disabled={busy}
          title={
            own
              ? `Заменить версию для языка: ${LOCALE_NAMES[locale]}`
              : main
                ? "Заменить основную версию (её видят все языки без своей версии)"
                : undefined
          }
        >
          {busy ? "Загрузка…" : own || main ? "Заменить" : "Загрузить JPG / PDF"}
        </button>
        {main && !own && (
          <button
            type="button"
            className="ed-btn"
            onClick={() => choose("own")}
            disabled={busy}
            title={`Своя версия для языка «${LOCALE_NAMES[locale]}»: посетители на нём увидят её вместо основной`}
          >
            + {tag}
          </button>
        )}
        {own && (
          <button
            type="button"
            className="ed-btn"
            onClick={() => removeVersion(edit, [...base, "versions"], cert.versions, locale)}
            disabled={busy}
            title="Убрать версию для этого языка: посетители на нём увидят основную"
          >
            Убрать {tag}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept={CERTIFICATE_ACCEPT}
          hidden
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}

/** Grid of certificates plus a full-screen viewer. */
export function CertGrid({
  items,
  className = "",
  addLabel,
  onAdd,
}: {
  items: IndexedCert[];
  className?: string;
  addLabel?: string;
  onAdd?: () => void;
}) {
  const { locale } = useSite();
  const [open, setOpen] = useState<number | null>(null);
  const viewable = items.filter((x) => certificateFor(x.cert, locale).image);
  const order = items.map((x) => x.index);

  return (
    <>
      <div className={`cert-grid ${className}`}>
        {items.map((item, i) => (
          <CertCard
            key={item.cert.id}
            item={item}
            order={order}
            style={{ "--i": i % 6 } as React.CSSProperties}
            onOpen={() => setOpen(viewable.indexOf(item))}
          />
        ))}
        {onAdd && addLabel && <AddButton label={addLabel} onClick={onAdd} />}
      </div>
      {open !== null && open >= 0 && (
        <Lightbox items={viewable.map((x) => x.cert)} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: Certificate[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { asset, locale, content } = useSite();
  const cert = items[index];
  const go = useCallback((d: number) => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
    };
  }, [go, onClose]);

  if (!cert) return null;
  const shown = certificateFor(cert, locale);
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={t(cert.title, locale)} onClick={onClose}>
      <button type="button" className="lightbox__close" onClick={onClose} aria-label={t(content.ui.close, locale)}>
        <CloseIcon />
      </button>
      {items.length > 1 && (
        <>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--prev"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            aria-label="Previous"
          >
            <PrevIcon />
          </button>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--next"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            aria-label="Next"
          >
            <ChevronIcon />
          </button>
        </>
      )}
      <figure className="lightbox__figure" key={cert.id} onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset(shown.image)} alt={t(cert.title, locale)} />
        <figcaption>
          <strong>{t(cert.title, locale)}</strong>
          <span>
            {[t(cert.issuer, locale), cert.date && formatMonth(cert.date, locale)].filter(Boolean).join(" · ")}
          </span>
          <span className="lightbox__count">
            {index + 1} / {items.length}
          </span>
          {shown.file && (
            <a className="lightbox__pdf" href={asset(shown.file)} target="_blank" rel="noopener noreferrer">
              PDF <ArrowUpRightIcon />
            </a>
          )}
          {cert.url?.trim() && (
            <a className="lightbox__pdf" href={cert.url} target="_blank" rel="noopener noreferrer">
              {t(content.ui.verify, locale) || "✓"} <ArrowUpRightIcon />
            </a>
          )}
        </figcaption>
      </figure>
    </div>
  );
}

/* ───────────── ZIP of all certificates, built in the visitor's browser ───────────── */

function safeName(s: string) {
  return s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "certificate";
}

export async function downloadCertificatesZip(
  certs: Certificate[],
  asset: (p: string | null) => string,
  locale: Locale,
  archiveName: string,
) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  let n = 0;
  for (const cert of certs) {
    if (cert.draft) continue;
    // The version in this language; the original PDF when there is one, else the picture.
    const shown = certificateFor(cert, locale);
    const src = shown.file || shown.image;
    if (!src) continue;
    const res = await fetch(asset(src));
    if (!res.ok) continue;
    const ext = src.split(".").pop() ?? "jpg";
    n += 1;
    zip.file(`${String(n).padStart(2, "0")} ${safeName(t(cert.title, locale))}.${ext}`, await res.blob());
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName(archiveName)}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function useZipDownload() {
  const { content, locale, asset } = useSite();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const name = `${t(content.hero.name, "en") || "Portfolio"} — ${t(content.ui.archiveTitle, locale)}`;
      await downloadCertificatesZip(content.certificates.items, asset, locale, name);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
