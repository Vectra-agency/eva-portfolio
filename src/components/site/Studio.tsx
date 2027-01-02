"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { isLive } from "@/lib/content";
import { EditableImage, T } from "@/components/edit/Editable";
import { UpdatedNote } from "./Hero";
import { LivingPortrait } from "./LivingPortrait";
import { avatarUrl } from "./portrait-engine";
import { useSite } from "./SiteContext";

const delay = (d: string, y = "20px") => ({ "--d": d, "--y": y }) as React.CSSProperties;

/**
 * About how wide `text` is, in em, set in capitals as the big heading. Lets the first paint size the
 * heading close to its final width before the fonts arrive and the script measures it exactly.
 */
function emWidth(text: string) {
  // Average widths in the heading's black capitals, letter-spacing included (measured in Kanit,
  // Montserrat and Noto Sans KR); the heading is 2em of the line FitLine sizes (studio.css).
  let w = 0;
  for (const ch of text.toUpperCase()) {
    if (/\s/.test(ch)) w += 0.15;
    else if (/[,.'’!?:;]/.test(ch)) w += 0.25;
    else if (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/.test(ch)) w += 0.89;
    else if (/[А-ЯЁ]/.test(ch)) w += 0.74;
    else w += 0.6;
  }
  // 4% to spare: the fallback fonts shown first run a little wider.
  return Math.max(1, Math.round(w * 2 * 1.04 * 100) / 100);
}

/** Scales a single line of text so it spans the full width of its container. */
function FitLine({
  children,
  className,
  max = 0.6,
  text,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  /** The text, to size the first paint (see emWidth). */
  text: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);

  const fit = useCallback(() => {
    const b = box.current, l = line.current;
    if (!b || !l) return;
    l.style.fontSize = "100px";
    const w = l.scrollWidth;
    if (!w) return;
    // never taller than a share of the viewport, so short greetings don't explode
    const size = Math.min((100 * b.clientWidth) / w, window.innerHeight * max);
    l.style.fontSize = `${size * 0.98}px`;
  }, [max]);

  // Re-fit after every render: the text may have just been edited.
  useLayoutEffect(() => fit());
  useEffect(() => {
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    document.fonts?.ready.then(fit);
    // Fonts that arrive later (the Korean ones load without holding the page) change the width too.
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [fit]);

  return (
    <div ref={box} className={className} style={{ "--fit-em": emWidth(text), "--fit-max": max } as React.CSSProperties}>
      <span ref={line} className="fit-line">
        {children}
      </span>
    </div>
  );
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function StudioHero() {
  const { content, locale, edit, asset } = useSite();
  const name = t(content.hero.name, locale);
  const greeting = t(content.hero.greeting, locale) || name;
  const photo = content.hero.photo;
  const mode = content.studio?.portrait ?? "avatar";

  return (
    <section className="studio-hero" id="home">
      <FitLine className="studio-hero__heading studio-in" max={0.36} text={greeting}>
        {edit ? (
          <T path={["hero", "greeting"]} as="span" className="hero-heading" placeholder={name} />
        ) : (
          <h1 className="hero-heading" aria-label={`${greeting} — ${name}`}>
            {greeting}
          </h1>
        )}
      </FitLine>

      {edit ? (
        <div className="portrait-wrap portrait-wrap--edit">
          <div className="portrait-switch" role="group" aria-label="Портрет">
            {(
              [
                ["avatar", "Аватар"],
                ["photo", "Фото"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={mode === value ? "is-active" : ""}
                onClick={() => edit.update(["studio", "portrait"], value)}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === "avatar" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl("rest")} alt="" className="portrait-fallback" />
          ) : (
            <EditableImage
              path={["hero", "photo"]}
              kind="photo"
              alt={name}
              className="portrait-inner"
              empty={<div className="portrait-blank portrait-blank--edit">{initialsOf(name)}</div>}
            />
          )}
          <span className="ed-hint portrait-hint">
            {mode === "avatar"
              ? "Живой аватар: следит глазами, моргает, реагирует на наведение, клики и «тянется»."
              : "Своё фото тоже тянется как тесто. Лучше всего — PNG с прозрачным фоном."}
          </span>
        </div>
      ) : (
        <LivingPortrait mode={mode} photo={photo ? asset(photo) : null} initials={initialsOf(name)} alt={name} />
      )}

      <div className="studio-hero__bottom">
        <div className="studio-hero__lead">
          <UpdatedNote className="studio-hero__updated studio-in" />
          <T
            path={["hero", "title"]}
            as="p"
            className="studio-hero__tagline studio-in"
            placeholder="Короткое описание"
          />
        </div>
        <div className="studio-in" style={delay("0.5s")}>
          {edit ? (
            <span className="contact-btn">
              <T path={["ui", "contactMe"]} />
            </span>
          ) : (
            <a href="#contacts" className="contact-btn">
              {t(content.ui.contactMe, locale)}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

/** Two rows of her own images (game pictures, publication covers, certificates) drifting with the page scroll. */
export function Marquee() {
  const { content, asset } = useSite();
  const ref = useRef<HTMLDivElement>(null);
  const row1 = useRef<HTMLDivElement>(null);
  const row2 = useRef<HTMLDivElement>(null);
  // The pictures load once the strip is about to scroll into view, not along with the first screen.
  const [near, setNear] = useState(false);

  const images = [
    // The game portfolio's own pictures first: covers and screenshots of the games.
    ...(content.games ?? []).filter(isLive).flatMap((g) => [g.cover, ...g.gallery.map((x) => x.image)]),
    ...content.publications.items.filter(isLive).map((p) => p.cover),
    ...content.certificates.items.filter(isLive).map((c) => c.image),
  ].filter((x): x is string => !!x);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: "300px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const offset = (window.scrollY - top + window.innerHeight) * 0.3;
      if (row1.current) row1.current.style.transform = `translate3d(${offset - 200}px,0,0)`;
      if (row2.current) row2.current.style.transform = `translate3d(${-(offset - 200)}px,0,0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (images.length < 4) return null;
  const half = Math.ceil(images.length / 2);
  const rows = [images.slice(0, half), images.slice(half)];

  return (
    <div className="marquee" ref={ref} aria-hidden="true">
      {rows.map((row, r) => (
        <div key={r} className="marquee__row" ref={r === 0 ? row1 : row2}>
          {[...row, ...row, ...row].map((src, i) =>
            near ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={asset(src)} alt="" loading="lazy" decoding="async" className="marquee__item" />
            ) : (
              <span key={i} className="marquee__item" />
            ),
          )}
        </div>
      ))}
    </div>
  );
}
