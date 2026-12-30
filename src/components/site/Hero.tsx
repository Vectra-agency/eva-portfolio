"use client";

import { splitTags } from "@/lib/content";
import { formatMonth, t } from "@/lib/i18n";
import type { SectionId, UiKey } from "@/lib/types";
import { EditableImage, T } from "@/components/edit/Editable";
import { FileIcon, MailIcon } from "./Icons";
import { useSite } from "./SiteContext";
import { isSectionVisible } from "./visibility";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/**
 * "Updated · December 2026" at the top of the home page. Publishing moves it to this month by itself;
 * in the editor it can be corrected by hand (or cleared, which hides it).
 */
export function UpdatedNote({ className }: { className?: string }) {
  const { content, locale, edit } = useSite();
  const value = content.updated ?? "";
  const cls = ["updated", className].filter(Boolean).join(" ");
  if (!edit) {
    return value ? (
      <p className={cls}>
        {t(content.ui.updated, locale)} · <time dateTime={value}>{formatMonth(value, locale)}</time>
      </p>
    ) : null;
  }
  return (
    <p className={`${cls} updated--edit`} onClick={(e) => e.stopPropagation()}>
      <T path={["ui", "updated"]} placeholder="Обновлено" /> ·{" "}
      <input
        type="month"
        className="updated__input"
        value={value}
        onChange={(e) => edit.update(["updated"], e.target.value || undefined)}
        aria-label="Дата обновления портфолио"
        title="Месяц последнего обновления. При публикации сам меняется на текущий, если вы не поправили его вручную. Очистите поле, чтобы скрыть дату."
      />
    </p>
  );
}

const QUICK: { to: SectionId; label: UiKey; icon: React.ReactNode }[] = [
  { to: "downloads", label: "heroResume", icon: <FileIcon /> },
  { to: "contacts", label: "heroContact", icon: <MailIcon /> },
];

/**
 * "Résumé" and "Contact" under the roles: one press from the first screen to the résumés to download
 * and to the contacts further down. A button goes away while its section isn't shown to visitors.
 */
function QuickActions() {
  const { content, locale, edit } = useSite();
  const shown = QUICK.filter(({ to }) => edit || isSectionVisible(content, to, locale));
  if (shown.length === 0) return null;
  return (
    <div className="hero__actions">
      {shown.map(({ to, label, icon }) =>
        edit ? (
          <span key={to} className="hero__action">
            {icon}
            <T path={["ui", label]} />
          </span>
        ) : (
          <a key={to} href={`#${to}`} className="hero__action">
            {icon}
            {t(content.ui[label], locale)}
          </a>
        ),
      )}
    </div>
  );
}

export function Hero() {
  const { content, locale, design, edit } = useSite();
  const name = t(content.hero.name, locale);
  const tags = splitTags(t(content.hero.tags, locale));

  return (
    <section className="hero" id="home">
      <div className="hero__text">
        <p className="hero__eyebrow">
          <span className="hero__eyebrow-num">01</span>
          <T path={["hero", "eyebrow"]} />
        </p>
        <UpdatedNote className="hero__updated" />

        {edit ? (
          <T path={["hero", "name"]} as="h1" className="hero__name" />
        ) : (
          <h1 className="hero__name" aria-label={name}>
            {name.split(/\s+/).map((word, i) => (
              <span key={i} className="hero__line" aria-hidden="true">
                <span style={{ "--i": i } as React.CSSProperties}>{word}</span>
              </span>
            ))}
          </h1>
        )}

        <T path={["hero", "title"]} as="p" className="hero__title" />

        {edit ? (
          <div className="hero__tags">
            <T path={["hero", "tags"]} placeholder="Теги через « · »" />
            <span className="ed-hint">Разделяйте темы точкой «·»</span>
          </div>
        ) : (
          <ul className="hero__tags">
            {tags.map((tag, i) => (
              <li key={i} style={{ "--i": i } as React.CSSProperties}>
                {tag}
              </li>
            ))}
          </ul>
        )}

        <QuickActions />
      </div>

      <figure className="hero__figure">
        <EditableImage
          path={["hero", "photo"]}
          kind="photo"
          alt={name}
          className="hero__photo"
          priority={{ sizes: design === "minimal" ? "88px" : "(max-width: 900px) 92vw, 400px" }}
          empty={
            <div className="hero__monogram" aria-hidden="true">
              <span>{initials(name)}</span>
            </div>
          }
        />
      </figure>

      <a href="#experience" className="hero__scroll" aria-hidden="true" tabIndex={-1}>
        <span />
      </a>
    </section>
  );
}
