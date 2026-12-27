"use client";

import type { ReactNode } from "react";
import { sectionOrder } from "@/lib/content";
import type { SectionId } from "@/lib/types";
import { T } from "@/components/edit/Editable";
import { useSite } from "./SiteContext";
import { isSectionVisible } from "./visibility";

export function Section({
  id,
  number,
  children,
  aside,
}: {
  id: SectionId;
  number: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  const { content, locale, edit } = useSite();
  const meta = content.sections[id];
  const hidden = !!meta?.hidden;
  if (!edit && !isSectionVisible(content, id, locale)) return null;

  // The editor's arrows swap the section with the one above or below it on the home page.
  const order = sectionOrder(content);
  const pos = order.indexOf(id);
  const move = (d: -1 | 1) => {
    if (!edit) return;
    const next = [...order];
    [next[pos], next[pos + d]] = [next[pos + d], next[pos]];
    edit.update(["sectionOrder"], next);
    // Follow the section to its new place.
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <section id={id} className={`section section--${id}${hidden ? " is-hidden-section" : ""}`}>
      <header className="section__head" data-reveal>
        <span className="section__num">{number}</span>
        <T path={["sections", id, "title"]} as="h2" className="section__title" />
        {aside}
        {edit && (
          <div className="ed-section-bar">
            <button
              type="button"
              className="ed-btn ed-btn--ghost"
              onClick={() => edit.update(["sections", id, "hidden"], !hidden)}
            >
              {hidden ? "◌ Раздел скрыт — показать" : "◉ Скрыть раздел"}
            </button>
            <span className="ed-section-bar__nav">
              В меню: <T path={["sections", id, "nav"]} placeholder="не показывать" />
            </span>
            <span className="ed-section-bar__order" role="group" aria-label="Место блока на главной">
              Блок:
              <button
                type="button"
                className="ed-btn ed-btn--ghost"
                disabled={pos <= 0}
                onClick={() => move(-1)}
                title="Поменять местами с блоком выше"
              >
                ↑ Выше
              </button>
              <button
                type="button"
                className="ed-btn ed-btn--ghost"
                disabled={pos < 0 || pos >= order.length - 1}
                onClick={() => move(1)}
                title="Поменять местами с блоком ниже"
              >
                ↓ Ниже
              </button>
            </span>
          </div>
        )}
      </header>
      <div className="section__body">{children}</div>
    </section>
  );
}
