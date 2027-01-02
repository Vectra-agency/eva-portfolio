"use client";

import type { ReactNode } from "react";
import { customIdOf, customKey, sectionOrder, sectionSlug } from "@/lib/content";
import type { Path, SectionKey } from "@/lib/types";
import { SettingsButton, T } from "@/components/edit/Editable";
import { useSite } from "./SiteContext";
import { customSectionSettings } from "./specs";
import { customSectionOf, isSectionVisible } from "./visibility";

/**
 * Where a section's title, menu item and "hidden" flag live, and its anchor: `sections.{id}` for the
 * built-in ones, the section itself for the ones the owner created.
 */
export function sectionInfo(content: Parameters<typeof customSectionOf>[0], key: SectionKey) {
  const found = customIdOf(key) ? customSectionOf(content, key) : null;
  if (found) {
    const base: Path = ["customSections", found.index];
    return {
      custom: found,
      base,
      anchor: sectionSlug(found.section, content.customSections),
      title: [...base, "title"],
      nav: [...base, "nav"],
      hidden: !!found.section.hidden,
      hiddenPath: [...base, "hidden"],
    };
  }
  return {
    custom: null,
    base: ["sections", key] as Path,
    anchor: key,
    title: ["sections", key, "title"] as Path,
    nav: ["sections", key, "nav"] as Path,
    hidden: !!content.sections[key as keyof typeof content.sections]?.hidden,
    hiddenPath: ["sections", key, "hidden"] as Path,
  };
}

export function Section({
  id,
  number,
  children,
  aside,
}: {
  id: SectionKey;
  number: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  const { content, locale, edit } = useSite();
  const info = sectionInfo(content, id);
  const hidden = info.hidden;
  if (!edit && !isSectionVisible(content, id, locale)) return null;
  const custom = info.custom;

  // The editor's arrows swap the section with the one above or below it on the home page.
  const order = sectionOrder(content);
  const pos = order.indexOf(id);
  const move = (d: -1 | 1) => {
    if (!edit) return;
    const next = [...order];
    [next[pos], next[pos + d]] = [next[pos + d], next[pos]];
    edit.update(["sectionOrder"], next);
    // Follow the section to its new place.
    requestAnimationFrame(() =>
      document.getElementById(info.anchor)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const remove = () => {
    if (!edit || !custom) return;
    const name = custom.section.title.ru || custom.section.title.en || custom.section.title.ko || "без названия";
    const cards = custom.section.items.length;
    if (!confirm(`Удалить раздел «${name}»${cards ? ` вместе с карточками (${cards})` : ""}? Это затронет все языки.`)) return;
    edit.update(
      ["sectionOrder"],
      order.filter((k) => k !== customKey(custom.section.id)),
    );
    edit.listRemove(["customSections"], custom.index);
  };

  return (
    <section
      id={info.anchor}
      className={`section section--${custom ? "custom" : id}${hidden ? " is-hidden-section" : ""}`}
    >
      <header className="section__head" data-reveal>
        <span className="section__num">{number}</span>
        <T path={info.title} as="h2" className="section__title" placeholder={custom ? "Название раздела" : undefined} />
        {aside}
        {edit && (
          <div className="ed-section-bar">
            <button type="button" className="ed-btn ed-btn--ghost" onClick={() => edit.update(info.hiddenPath, !hidden)}>
              {hidden ? "◌ Раздел скрыт — показать" : "◉ Скрыть раздел"}
            </button>
            <span className="ed-section-bar__nav">
              В меню: <T path={info.nav} placeholder="не показывать" />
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
            {custom && (
              <>
                <SettingsButton spec={customSectionSettings(info.base)} label="Адрес" />
                <button type="button" className="ed-btn ed-btn--ghost ed-btn--danger" onClick={remove}>
                  ✕ Удалить раздел
                </button>
              </>
            )}
          </div>
        )}
      </header>
      {custom && (
        <T path={[...info.base, "intro"]} as="p" className="section__intro" multiline placeholder="Описание раздела (необязательно)" />
      )}
      <div className="section__body">{children}</div>
    </section>
  );
}
