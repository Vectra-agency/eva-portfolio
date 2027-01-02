"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { getAt, hasMaterial, materialFor, materialKind, splitTags, uid, type MaterialKind } from "@/lib/content";
import type { GalleryImage, L, Locale, Material, MaterialVersion, Path, UiKey, VideoSource } from "@/lib/types";
import { AddButton, IMAGE_ACCEPT, Img, ItemTools, T, removeVersion } from "@/components/edit/Editable";
import {
  ArrowUpRightIcon,
  ChevronIcon,
  CloseIcon,
  DownloadIcon,
  FileIcon,
  ImageIcon,
  LinkIcon,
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
  autoPlay = false,
}: {
  video: VideoSource;
  ratio?: string;
  title: string;
  /** Only when the visitor opened the video themselves (a material's player over the page). */
  autoPlay?: boolean;
}) {
  const { asset, content, locale } = useSite();
  const [playing, setPlaying] = useState(autoPlay);
  const style = { "--ratio": ratio } as React.CSSProperties;
  const poster = video.poster ? asset(video.poster) : undefined;

  if (video.mp4 || video.webm) {
    return (
      <div className="video" style={style}>
        <video controls playsInline autoPlay={autoPlay} preload={poster ? "none" : "metadata"} poster={poster} aria-label={title}>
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
        <video controls playsInline autoPlay={autoPlay} preload={poster ? "none" : "metadata"} poster={poster} src={embed.src} aria-label={title} />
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

/* ───────────────────────── Materials: captioned files and links ───────────────────────── */

const extOf = (s: string) => (s.split("?")[0].split(".").pop() ?? "").toLowerCase();

export const newMaterial = (file: string | null = null, url = ""): Material => ({ id: uid("file"), title: {}, file, url });
/** The same as newMaterial: an attachment is a material. */
export const newAttachment = newMaterial;

const KIND_LABEL: Record<MaterialKind, UiKey> = {
  image: "materialImage",
  video: "materialVideo",
  pdf: "materialFile",
  document: "materialFile",
  link: "materialLink",
};

function KindIcon({ kind }: { kind: MaterialKind }) {
  switch (kind) {
    case "image":
      return <ImageIcon />;
    case "video":
      return <VideoIcon />;
    case "link":
      return <LinkIcon />;
    default:
      return <FileIcon />;
  }
}

/** A material's video as the player wants it: an uploaded file, or a link. */
function videoOf(src: { file: string | null; url: string }): VideoSource {
  const ext = src.file ? extOf(src.file) : "";
  return { mp4: ext && ext !== "webm" ? src.file : null, webm: ext === "webm" ? src.file : null, poster: null, url: src.file ? "" : src.url };
}

/** A video opened from a material, over the page; it starts since the visitor asked for it. */
function VideoLightbox({ video, vertical, caption, onClose }: { video: VideoSource; vertical: boolean; caption: string; onClose: () => void }) {
  const { content, locale } = useSite();
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      back?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={caption || undefined} onClick={onClose}>
      <button ref={closeBtn} type="button" className="lightbox__close" onClick={onClose} aria-label={t(content.ui.close, locale)}>
        <CloseIcon />
      </button>
      <figure
        className={`lightbox__figure lightbox__video${vertical ? " is-vertical" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <VideoPlayer video={video} ratio={vertical ? "9 / 16" : "16 / 9"} title={caption} autoPlay />
        {caption && (
          <figcaption>
            <strong>{caption}</strong>
          </figcaption>
        )}
      </figure>
    </div>
  );
}

type Shown = { m: Material; index: number; src: { file: string | null; url: string; lang: Locale | null }; kind: MaterialKind };

/**
 * Captioned files and links under a card (pictures, PDFs, documents, horizontal and vertical videos,
 * external links): `chips` in a row, or `rows` one under another (a press kit, documents). A picture or
 * a video opens over the page, a PDF or a link in a new tab, a document downloads. Each language may
 * have its own file or link instead of the main one. In the editor: the caption in the language being
 * edited, upload / replace / remove, a link instead of a file, "+ EN" for that language's own version,
 * order by dragging.
 */
export function MaterialList({
  path,
  variant = "chips",
  addLabel = "Файл",
  className = "",
  what = "материал",
  icon,
}: {
  path: Path;
  variant?: "chips" | "rows";
  addLabel?: string;
  className?: string;
  what?: string;
  icon?: ReactNode;
}) {
  const { content, locale, edit, asset } = useSite();
  const list = getAt<Material[] | undefined>(content, path) ?? [];
  const picker = useFilePicker(ATTACHMENT_ACCEPT);
  const [open, setOpen] = useState<Shown | null>(null);
  const shown: Shown[] = list
    .map((m, index) => {
      const src = materialFor(m, locale);
      return { m, index, src, kind: materialKind(src) };
    })
    .filter(({ src }) => edit || hasMaterial(src));
  if (!edit && shown.length === 0) return null;

  /** Pictures are made lighter like covers; videos go as media (in parts when large). */
  const upload = (file: File, progress: (p: number) => void) =>
    edit!.upload(file, file.type.startsWith("image/") && file.type !== "image/gif" ? "covers" : /^video\//.test(file.type) || /\.(mp4|webm|m4v)$/i.test(file.name) ? "media" : "files", progress);

  const caption = (x: Shown) => {
    const own = t(x.m.title, locale);
    if (own) return own;
    if (x.src.file) return x.src.file.split("/").pop()!.replace(/-[a-z0-9]{6}(\.[a-z0-9]+)$/i, "$1");
    if (x.src.url) return x.src.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    return t(content.ui[KIND_LABEL[x.kind]], locale);
  };

  return (
    <div className={`materials materials--${variant} ${variant === "rows" ? "attachments" : ""} ${className}`}>
      <ul className={variant === "rows" ? "attachments__list" : "materials__list"}>
        {shown.map((x) => {
          const { m, index, src, kind } = x;
          const label = caption(x);
          const ext = src.file ? extOf(src.file).toUpperCase() : "";
          const tag = kind === "video" && m.vertical ? "9:16" : kind === "image" ? "" : ext;
          if (edit) return <MaterialEditor key={m.id} m={m} index={index} path={path} list={list} what={what} upload={upload} picker={picker} kind={kind} />;
          const inner = (
            <>
              <span className={variant === "rows" ? "attachment__icon" : "material__icon"}>{icon ?? <KindIcon kind={kind} />}</span>
              <span className={variant === "rows" ? "attachment__title" : "material__title"}>{label}</span>
              {tag && <span className={variant === "rows" ? "attachment__ext" : "chip__ext"}>{tag}</span>}
              <span className={variant === "rows" ? "attachment__go" : "material__go"}>
                {kind === "document" ? <DownloadIcon /> : kind === "video" ? <PlayIcon /> : kind === "image" ? null : <ArrowUpRightIcon />}
              </span>
            </>
          );
          const cls = variant === "rows" ? "attachment" : "chip chip--material";
          const lang = src.lang && src.lang !== locale ? src.lang : undefined;
          return (
            <li key={m.id}>
              {kind === "image" || kind === "video" ? (
                <button type="button" className={cls} onClick={() => setOpen(x)} lang={lang}>
                  {inner}
                </button>
              ) : kind === "document" ? (
                <a className={cls} href={asset(src.file)} download={`${label.replace(/\.[a-z0-9]+$/i, "")}.${extOf(src.file!)}`} lang={lang}>
                  {inner}
                </a>
              ) : (
                <a className={cls} href={src.file ? asset(src.file) : src.url} target="_blank" rel="noopener noreferrer" lang={lang}>
                  {inner}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {edit && (
        <div className="attachments__add">
          <AddButton
            label={picker.busy ? busyLabel(picker.progress) : addLabel}
            onClick={() => !picker.busy && picker.open(async (file, progress) => edit.listAdd(path, newMaterial(await upload(file, progress))))}
          />
          <AddButton label="Ссылка" onClick={() => edit.listAdd(path, newMaterial(null, ""))} />
        </div>
      )}
      {picker.element}
      {open?.kind === "image" && (
        <ImageLightbox images={[{ src: open.src.file ?? open.src.url, caption: caption(open) }]} index={0} onIndex={() => {}} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "video" && (
        <VideoLightbox video={videoOf(open.src)} vertical={!!open.m.vertical} caption={t(open.m.title, locale)} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

/**
 * One material in the editor. What it changes is the version of the language being edited when that
 * language has one of its own, else the main one (seen in every language without its own).
 */
function MaterialEditor({
  m,
  index,
  path,
  list,
  what,
  upload,
  picker,
  kind,
}: {
  m: Material;
  index: number;
  path: Path;
  list: Material[];
  what: string;
  upload: (file: File, progress: (p: number) => void) => Promise<string>;
  picker: ReturnType<typeof useFilePicker>;
  kind: MaterialKind;
}) {
  const { locale, edit } = useSite();
  if (!edit) return null;
  const tag = locale.toUpperCase();
  const own = m.versions?.[locale];
  const itemPath = [...path, index];
  const target: MaterialVersion = own ?? { file: m.file, url: m.url ?? "" };
  const setTarget = (v: MaterialVersion) =>
    own ? edit.update([...itemPath, "versions", locale], v) : edit.update(itemPath, { ...m, ...v });
  const others = Object.entries(m.versions ?? {})
    .filter(([l, v]) => l !== locale && hasMaterial(v))
    .map(([l]) => l.toUpperCase());
  const targetKind = materialKind(target);

  return (
    <li className="ed-item material-edit">
      <div className="attachment">
        <span className="attachment__icon">
          <KindIcon kind={hasMaterial(target) ? targetKind : kind} />
        </span>
        <T path={[...itemPath, "title"]} className="attachment__title" placeholder="Подпись (на этом языке)" />
        <span className={`material-edit__which${own ? " is-own" : ""}`} title={own ? `Своя версия для языка ${tag}` : "Основной — видят все языки без своей версии"}>
          {own ? tag : "общий"}
        </span>
        <span className="attachment__edit">
          {target.file ? (
            <span className="field__file">{target.file.split("/").pop()}</span>
          ) : (
            <input
              type="url"
              value={target.url}
              placeholder="https://… или загрузите файл"
              onChange={(e) => setTarget({ file: null, url: e.target.value })}
            />
          )}
          <button
            type="button"
            className="ed-btn"
            disabled={picker.busy}
            onClick={() => picker.open(async (file, progress) => setTarget({ file: await upload(file, progress), url: "" }))}
          >
            {picker.busy ? busyLabel(picker.progress) : target.file ? "Заменить" : "Загрузить"}
          </button>
          {target.file && (
            <button type="button" className="ed-btn" onClick={() => setTarget({ file: null, url: "" })}>
              Убрать файл
            </button>
          )}
          {own ? (
            <button
              type="button"
              className="ed-btn"
              onClick={() => removeVersion(edit, [...itemPath, "versions"], m.versions, locale)}
              title="Посетители на этом языке снова увидят основной"
            >
              Убрать {tag}
            </button>
          ) : (
            hasMaterial(m) && (
              <button
                type="button"
                className="ed-btn"
                onClick={() => edit.update([...itemPath, "versions", locale], { file: null, url: "" })}
                title={`Свой файл или ссылка для языка ${tag}: посетители на нём увидят его вместо основного`}
              >
                + {tag}
              </button>
            )
          )}
          {(kind === "video" || targetKind === "video") && (
            <label className="material-edit__check">
              <input
                type="checkbox"
                checked={!!m.vertical}
                onChange={(e) => edit.update([...itemPath, "vertical"], e.target.checked ? true : undefined)}
              />
              вертикальное 9:16
            </label>
          )}
          {others.length > 0 && <span className="ed-badge">свои версии: {others.join(" · ")}</span>}
        </span>
      </div>
      <ItemTools listPath={path} index={index} length={list.length} what={what} />
    </li>
  );
}

/** Files and links one under another (a press kit, documents): a material list of rows. */
export function AttachmentList(props: { path: Path; addLabel?: string; className?: string; what?: string; icon?: ReactNode }) {
  return <MaterialList variant="rows" {...props} />;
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
