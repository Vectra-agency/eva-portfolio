"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { getAt, splitTags, uid } from "@/lib/content";
import type { Attachment, GalleryImage, L, Path, VideoSource } from "@/lib/types";
import { AddButton, IMAGE_ACCEPT, Img, ItemTools, T } from "@/components/edit/Editable";
import {
  ArrowUpRightIcon,
  ChevronIcon,
  CloseIcon,
  DownloadIcon,
  FileIcon,
  ImageIcon,
  PlayIcon,
  PrevIcon,
  VideoIcon,
} from "./Icons";
import { useSite, type UploadKind } from "./SiteContext";

/* ───────────────────────── Uploads from the page ───────────────────────── */

/**
 * A hidden file input and the state of its upload: `open(onFile)` asks for a file (or several with
 * `multiple`) and hands each one over; errors become the editor's notices. `progress` is 0–1 while a
 * large file goes up in parts.
 */
export function useFilePicker(accept: string, multiple = false) {
  const { edit } = useSite();
  const input = useRef<HTMLInputElement>(null);
  const handler = useRef<(file: File, progress: (p: number) => void) => Promise<void>>(async () => {});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const open = (onFile: (file: File, progress: (p: number) => void) => Promise<void>) => {
    handler.current = onFile;
    input.current?.click();
  };
  const pick = async (files: FileList | null) => {
    if (!files?.length || !edit) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) await handler.current(file, setProgress);
    } catch (e) {
      edit.notify((e as Error).message, "error");
    } finally {
      setBusy(false);
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  };
  const element = (
    <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => pick(e.target.files)} />
  );
  return { open, busy, progress, element };
}

const busyLabel = (progress: number | null) =>
  progress !== null && progress < 1 ? `Загрузка… ${Math.round(progress * 100)}%` : "Загрузка…";

export const VIDEO_ACCEPT = "video/mp4,video/webm,.mp4,.webm,.m4v";
export const ATTACHMENT_ACCEPT = ".pdf,.zip,.doc,.docx,.ppt,.pptx,.txt,.rtf,.mp4,.webm,image/*";

/* ───────────────────────── Tags in one line ───────────────────────── */

/** "Unity · C# · Figma" as small tags; in the editor one line of text separated by "·". */
export function TagLine({
  path,
  className,
  placeholder = "Через « · »",
  hint = "Разделяйте точкой «·»",
}: {
  path: Path;
  className: string;
  placeholder?: string;
  hint?: string;
}) {
  const { content, locale, edit } = useSite();
  if (edit) {
    return (
      <div className={className}>
        <T path={path} placeholder={placeholder} />
        <span className="ed-hint">{hint}</span>
      </div>
    );
  }
  const tags = splitTags(t(getAt<L>(content, path), locale));
  if (tags.length === 0) return null;
  return (
    <ul className={className}>
      {tags.map((tag, i) => (
        <li key={i}>{tag}</li>
      ))}
    </ul>
  );
}

/** A plain (not localized) link field, edited in place; visitors get nothing from it directly. */
export function UrlInput({ path, placeholder = "https://…", label }: { path: Path; placeholder?: string; label?: string }) {
  const { content, edit } = useSite();
  if (!edit) return null;
  const value = getAt<string | undefined>(content, path) ?? "";
  return (
    <label className="ed-url" onClick={(e) => e.stopPropagation()}>
      {label && <span className="ed-url__label">{label}</span>}
      <input
        type="url"
        value={value}
        placeholder={placeholder}
        onChange={(e) => edit.update(path, e.target.value.trim() ? e.target.value : "")}
      />
    </label>
  );
}

/* ───────────────────────── Video ───────────────────────── */

type Embed = { kind: "iframe"; src: string } | { kind: "file"; src: string } | { kind: "link"; src: string };

/** A video link as something to show: a player of YouTube, Vimeo, VK Video or Rutube, a file, or a plain link. */
export function videoEmbed(raw: string): Embed | null {
  const url = raw.trim();
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (/\.(mp4|webm|m4v|mov)$/i.test(u.pathname)) return { kind: "file", src: url };
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1);
  else if (host.endsWith("youtube.com") || host === "youtube-nocookie.com") {
    id = u.searchParams.get("v") ?? /\/(?:embed|shorts|live)\/([\w-]+)/.exec(u.pathname)?.[1] ?? null;
  }
  if (id) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1` };
  if (host.endsWith("vimeo.com")) {
    const v = /(\d{6,})/.exec(u.pathname)?.[1];
    if (v) return { kind: "iframe", src: `https://player.vimeo.com/video/${v}?autoplay=1` };
  }
  if (host === "vk.com" || host === "vkvideo.ru" || host === "vk.ru") {
    const m = /video(-?\d+)_(\d+)/.exec(u.pathname + u.search);
    if (m) return { kind: "iframe", src: `https://vkvideo.ru/video_ext.php?oid=${m[1]}&id=${m[2]}&hd=2&autoplay=1` };
  }
  if (host === "rutube.ru") {
    const r = /\/video\/([\da-f]{32})/.exec(u.pathname)?.[1];
    if (r) return { kind: "iframe", src: `https://rutube.ru/play/embed/${r}?autoplay=1` };
  }
  return { kind: "link", src: url };
}

export const hasVideo = (v: VideoSource | undefined | null) => !!v && !!(v.mp4 || v.webm || videoEmbed(v.url));

/**
 * A video that never starts by itself: uploaded files play in the browser's own player (only their
 * first frames load before that); a YouTube / Vimeo / VK / Rutube player loads only once pressed.
 */
export function VideoPlayer({
  video,
  ratio = "16 / 9",
  title,
}: {
  video: VideoSource;
  ratio?: string;
  title: string;
}) {
  const { asset, content, locale } = useSite();
  const [playing, setPlaying] = useState(false);
  const style = { "--ratio": ratio } as React.CSSProperties;
  const poster = video.poster ? asset(video.poster) : undefined;

  if (video.mp4 || video.webm) {
    return (
      <div className="video" style={style}>
        <video controls playsInline preload={poster ? "none" : "metadata"} poster={poster} aria-label={title}>
          {video.webm && <source src={asset(video.webm)} type="video/webm" />}
          {video.mp4 && <source src={asset(video.mp4)} type="video/mp4" />}
        </video>
      </div>
    );
  }
  const embed = videoEmbed(video.url);
  if (!embed) return null;
  if (embed.kind === "file") {
    return (
      <div className="video" style={style}>
        <video controls playsInline preload={poster ? "none" : "metadata"} poster={poster} src={embed.src} aria-label={title} />
      </div>
    );
  }
  if (embed.kind === "link") {
    return (
      <a className="video video--link" style={style} href={embed.src} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {poster && <img src={poster} alt="" loading="lazy" decoding="async" />}
        <span className="video__play">
          <PlayIcon />
        </span>
        <span className="video__label">
          {t(content.ui.watchVideo, locale)} <ArrowUpRightIcon />
        </span>
      </a>
    );
  }
  return (
    <div className="video" style={style}>
      {playing ? (
        <iframe
          src={embed.src}
          title={title}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <button type="button" className="video__facade" onClick={() => setPlaying(true)} aria-label={`${t(content.ui.watchVideo, locale)}: ${title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {poster && <img src={poster} alt="" loading="lazy" decoding="async" />}
          <span className="video__play">
            <PlayIcon />
          </span>
        </button>
      )}
    </div>
  );
}

/**
 * A video field: the player on the site; in the editor, the files (MP4, WebM), the still shown before
 * it plays and a link to use instead of files.
 */
export function EditableVideo({
  path,
  ratio = "16 / 9",
  label,
  title,
}: {
  path: Path;
  ratio?: string;
  /** What this video is, for the editor ("Трейлер 16:9"). */
  label: string;
  title: string;
}) {
  const { content, edit } = useSite();
  const video = getAt<VideoSource | undefined>(content, path) ?? { mp4: null, webm: null, poster: null, url: "" };
  const files = useFilePicker(VIDEO_ACCEPT);
  const still = useFilePicker(IMAGE_ACCEPT);
  if (!edit) return hasVideo(video) ? <VideoPlayer video={video} ratio={ratio} title={title} /> : null;

  const set = (key: keyof VideoSource, value: string | null) => edit.update(path, { ...video, [key]: value });
  const uploadVideo = (key: "mp4" | "webm") =>
    files.open(async (file, progress) => {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (key === "webm" ? ext !== "webm" : !["mp4", "m4v"].includes(ext ?? "")) {
        throw new Error(key === "webm" ? "Выберите файл .webm" : "Выберите файл .mp4");
      }
      set(key, await edit.upload(file, "media", progress));
    });

  return (
    <div className="ed-video" onClick={(e) => e.stopPropagation()}>
      <span className="ed-video__label">
        <VideoIcon /> {label}
      </span>
      {hasVideo(video) ? (
        <VideoPlayer video={video} ratio={ratio} title={title} />
      ) : (
        <div className="video video--empty" style={{ "--ratio": ratio } as React.CSSProperties}>
          <VideoIcon />
        </div>
      )}
      <div className="ed-video__bar">
        <button type="button" className="ed-btn" disabled={files.busy} onClick={() => uploadVideo("mp4")}>
          {files.busy ? busyLabel(files.progress) : video.mp4 ? "Заменить MP4" : "Загрузить MP4"}
        </button>
        {video.mp4 && (
          <button type="button" className="ed-btn" onClick={() => set("mp4", null)}>
            Убрать MP4
          </button>
        )}
        <button type="button" className="ed-btn" disabled={files.busy} onClick={() => uploadVideo("webm")}>
          {video.webm ? "Заменить WebM" : "+ WebM"}
        </button>
        {video.webm && (
          <button type="button" className="ed-btn" onClick={() => set("webm", null)}>
            Убрать WebM
          </button>
        )}
        <button
          type="button"
          className="ed-btn"
          disabled={still.busy}
          onClick={() => still.open(async (file) => set("poster", await edit.upload(file, "covers")))}
          title="Картинка, которую видно до нажатия «play»"
        >
          {still.busy ? "Загрузка…" : video.poster ? "Заменить кадр" : "+ Кадр-обложка"}
        </button>
        {video.poster && (
          <button type="button" className="ed-btn" onClick={() => set("poster", null)}>
            Убрать кадр
          </button>
        )}
      </div>
      {!video.mp4 && !video.webm && (
        <input
          className="ed-video__url"
          type="url"
          value={video.url}
          placeholder="…или ссылка: YouTube, Vimeo, VK Видео, Rutube"
          onChange={(e) => set("url", e.target.value)}
        />
      )}
      <span className="ed-hint">
        MP4 (H.264) до 50 МБ, WebM — по желанию. Длинное видео лучше выложить на YouTube или VK Видео и вставить ссылку.
        Само видео не запускается.
      </span>
      {files.element}
      {still.element}
    </div>
  );
}

/* ───────────────────────── Galleries ───────────────────────── */

/** Full-screen pictures with ← → and Esc. */
export function ImageLightbox({
  images,
  index,
  onIndex,
  onClose,
}: {
  images: { src: string; caption: string }[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { content, locale, asset } = useSite();
  const go = useCallback((d: number) => onIndex((index + d + images.length) % images.length), [index, images.length, onIndex]);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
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
      back?.focus?.();
    };
  }, [go, onClose]);

  const shown = images[index];
  if (!shown) return null;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={shown.caption || undefined} onClick={onClose}>
      <button ref={closeBtn} type="button" className="lightbox__close" onClick={onClose} aria-label={t(content.ui.close, locale)}>
        <CloseIcon />
      </button>
      {images.length > 1 && (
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
      <figure className="lightbox__figure" key={index} onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset(shown.src)} alt={shown.caption} />
        <figcaption>
          {shown.caption && <strong>{shown.caption}</strong>}
          {images.length > 1 && (
            <span className="lightbox__count">
              {index + 1} / {images.length}
            </span>
          )}
        </figcaption>
      </figure>
    </div>
  );
}

export const newImage = (image: string | null = null): GalleryImage => ({ id: uid("img"), image, caption: {} });

/**
 * Pictures (screenshots, promo art, photos) in a grid; a press opens them full screen. In the editor
 * several can be added at once, each gets a caption, and they are dragged into order.
 */
export function Gallery({
  path,
  className = "",
  addLabel = "Изображения",
  what = "изображение",
}: {
  path: Path;
  className?: string;
  addLabel?: string;
  what?: string;
}) {
  const { content, locale, edit } = useSite();
  const list = getAt<GalleryImage[] | undefined>(content, path) ?? [];
  const [open, setOpen] = useState<number | null>(null);
  const picker = useFilePicker(IMAGE_ACCEPT, true);
  const shown = list.map((x, index) => ({ x, index })).filter(({ x }) => edit || x.image);
  const viewable = shown.filter(({ x }) => x.image);

  if (!edit && viewable.length === 0) return null;
  return (
    <>
      <div className={`gallery ${className}`}>
        {shown.map(({ x, index }, i) => (
          <figure key={x.id} className={`gallery__item${edit ? " ed-item" : ""}`} data-reveal style={{ "--i": i % 6 } as React.CSSProperties}>
            {edit ? (
              <div className="gallery__thumb">
                {x.image ? <Img src={x.image} alt="" /> : <ImageIcon />}
              </div>
            ) : (
              <button type="button" className="gallery__thumb" onClick={() => setOpen(viewable.findIndex((v) => v.index === index))}>
                <Img src={x.image} alt={t(x.caption, locale)} />
              </button>
            )}
            <T path={[...path, index, "caption"]} as="figcaption" className="gallery__caption" placeholder="Подпись (необязательно)" />
            <ItemTools listPath={path} index={index} length={list.length} what={what} />
          </figure>
        ))}
        {edit && (
          <button
            type="button"
            className="ed-add gallery__add"
            disabled={picker.busy}
            onClick={() =>
              picker.open(async (file) => {
                const src = await edit.upload(file, "covers");
                edit.listAdd(path, newImage(src));
              })
            }
          >
            <span aria-hidden>+</span> {picker.busy ? "Загрузка…" : addLabel}
          </button>
        )}
      </div>
      {picker.element}
      {open !== null && open >= 0 && (
        <ImageLightbox
          images={viewable.map(({ x }) => ({ src: x.image!, caption: t(x.caption, locale) }))}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/* ───────────────────────── Files to download ───────────────────────── */

const extOf = (s: string) => (s.split("?")[0].split(".").pop() ?? "").toLowerCase();

export const newAttachment = (file: string | null = null, url = ""): Attachment => ({ id: uid("file"), title: {}, file, url });

/**
 * Files and links under an item (supporting documents, a press kit): a row each with its format.
 * In the editor: a title per language, upload / replace, or a link instead of a file.
 */
export function AttachmentList({
  path,
  addLabel = "Файл",
  className = "",
  what = "файл",
  icon,
}: {
  path: Path;
  addLabel?: string;
  className?: string;
  what?: string;
  icon?: ReactNode;
}) {
  const { content, locale, edit, asset } = useSite();
  const list = getAt<Attachment[] | undefined>(content, path) ?? [];
  const picker = useFilePicker(ATTACHMENT_ACCEPT);
  const shown = list.map((x, index) => ({ x, index })).filter(({ x }) => edit || x.file || x.url.trim());
  if (!edit && shown.length === 0) return null;

  return (
    <div className={`attachments ${className}`}>
      <ul className="attachments__list">
        {shown.map(({ x, index }) => {
          const link = x.file ? asset(x.file) : x.url.trim();
          const ext = x.file ? extOf(x.file).toUpperCase() : "";
          const title = t(x.title, locale) || (x.file ? x.file.split("/").pop() : "") || x.url;
          const inner = (
            <>
              <span className="attachment__icon">{icon ?? (x.file ? <FileIcon /> : <ArrowUpRightIcon />)}</span>
              {edit ? (
                <T path={[...path, index, "title"]} className="attachment__title" placeholder="Название файла" />
              ) : (
                <span className="attachment__title">{title}</span>
              )}
              {ext && <span className="attachment__ext">{ext}</span>}
              {!edit && <span className="attachment__go">{x.file ? <DownloadIcon /> : <ArrowUpRightIcon />}</span>}
            </>
          );
          return (
            <li key={x.id} className={edit ? "ed-item" : ""}>
              {edit ? (
                <div className="attachment">
                  {inner}
                  <span className="attachment__edit">
                    {x.file ? (
                      <span className="field__file">{x.file.split("/").pop()}</span>
                    ) : (
                      <input
                        type="url"
                        value={x.url}
                        placeholder="https://… или загрузите файл"
                        onChange={(e) => edit.update([...path, index, "url"], e.target.value)}
                      />
                    )}
                    <button
                      type="button"
                      className="ed-btn"
                      disabled={picker.busy}
                      onClick={() =>
                        picker.open(async (file, progress) =>
                          edit.update([...path, index], { ...x, file: await edit.upload(file, "files", progress), url: "" }),
                        )
                      }
                    >
                      {picker.busy ? busyLabel(picker.progress) : x.file ? "Заменить" : "Загрузить"}
                    </button>
                    {x.file && (
                      <button type="button" className="ed-btn" onClick={() => edit.update([...path, index, "file"], null)}>
                        Убрать файл
                      </button>
                    )}
                  </span>
                </div>
              ) : x.file ? (
                <a className="attachment" href={link} download={`${title}.${extOf(x.file)}`}>
                  {inner}
                </a>
              ) : (
                <a className="attachment" href={link} target="_blank" rel="noopener noreferrer">
                  {inner}
                </a>
              )}
              <ItemTools listPath={path} index={index} length={list.length} what={what} />
            </li>
          );
        })}
      </ul>
      {edit && (
        <div className="attachments__add">
          <AddButton
            label={picker.busy ? busyLabel(picker.progress) : addLabel}
            onClick={() =>
              !picker.busy &&
              picker.open(async (file, progress) => edit.listAdd(path, newAttachment(await edit.upload(file, "files", progress))))
            }
          />
          <AddButton label="Ссылка" onClick={() => edit.listAdd(path, newAttachment(null, ""))} />
        </div>
      )}
      {picker.element}
    </div>
  );
}

/** One uploaded file on an item (a diploma, a certificate of completion): a chip to open it. */
export function FileChip({ file, label }: { file: string | null | undefined; label: string }) {
  const { asset, edit } = useSite();
  if (!file) return null;
  return (
    <a
      className="chip chip--file"
      href={asset(file)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => edit && e.preventDefault()}
    >
      {label} <span className="chip__ext">{extOf(file).toUpperCase()}</span> <ArrowUpRightIcon />
    </a>
  );
}

/** A link chip ("Official page ↗"), when the link is set. */
export function LinkChip({ url, label }: { url: string | undefined; label: string }) {
  const { edit } = useSite();
  if (!url?.trim()) return null;
  return (
    <a className="chip" href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => edit && e.preventDefault()}>
      {label} <ArrowUpRightIcon />
    </a>
  );
}

export type { UploadKind };
