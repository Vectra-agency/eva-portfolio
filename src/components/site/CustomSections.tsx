"use client";

import { formatMonth, t } from "@/lib/i18n";
import { coverFor, customKey, hasCover, onHome, sectionOrder, sectionSlug, uid } from "@/lib/content";
import { LOCALES, type CustomItem, type CustomSection, type Path } from "@/lib/types";
import { AddButton, DraftBadge, ItemTools, LocalizedImage, T } from "@/components/edit/Editable";
import { BackLink, PageShell } from "./Chrome";
import { ChevronIcon, FolderIcon, ImageIcon } from "./Icons";
import { MaterialList, TagLine } from "./Media";
import { Section } from "./Section";
import { EmptyNote, OffHomeBadge, style, useFeatured } from "./Sections";
import { useSite } from "./SiteContext";
import { customItemSettings } from "./specs";
import { customSectionOf } from "./visibility";

export function newCustomSection(): CustomSection {
  return { id: uid("sec"), slug: "", title: {}, nav: {}, intro: {}, link: {}, pageTitle: {}, items: [] };
}

export function newCustomItem(featured: boolean): CustomItem {
  return { id: uid("work"), title: {}, subtitle: {}, date: "", description: {}, tags: {}, cover: null, materials: [], featured };
}

/** The section's name for the editor's notes ("only on the page «…»"). */
const nameOf = (s: CustomSection) => t(s.pageTitle, "ru") || t(s.title, "ru") || "раздела";

function CustomCard({
  section,
  si,
  item,
  index,
  order,
  style: s,
}: {
  section: CustomSection;
  si: number;
  item: CustomItem;
  index: number;
  order: number[];
  style?: React.CSSProperties;
}) {
  const { locale, edit } = useSite();
  const listPath: Path = ["customSections", si, "items"];
  const base: Path = [...listPath, index];
  const cover = coverFor(item, locale);
  const ownCovers = edit ? LOCALES.filter((l) => hasCover(item.versions?.[l])) : [];
  return (
    <article className={`game-card work-card${edit ? " ed-item" : ""}`} data-reveal style={s}>
      {(edit || cover.cover) && (
        <LocalizedImage
          base={base}
          field="cover"
          kind="covers"
          shown={{ src: cover.cover, lang: cover.lang }}
          alt=""
          className="game-card__cover"
          empty={
            <div className="game-card__empty">
              <ImageIcon />
            </div>
          }
        />
      )}
      <div className="game-card__body">
        <p className="game-card__meta">
          <T path={[...base, "subtitle"]} placeholder="Тип работы, заказчик или платформа" />
          {item.date && <span>{formatMonth(item.date, locale)}</span>}
        </p>
        <T path={[...base, "title"]} as="h3" className="game-card__title" placeholder="Название работы" />
        <T path={[...base, "description"]} as="p" className="game-card__summary" multiline placeholder="Описание (необязательно)" />
        <TagLine path={[...base, "tags"]} className="game-card__tags" placeholder="Теги через « · »" hint="Теги: разделяйте точкой «·»" />
        <MaterialList path={[...base, "materials"]} addLabel="Файл, картинка или видео" />
        {edit && (!onHome(item) || item.draft || ownCovers.length > 0) && (
          <span className="pub__badges">
            <OffHomeBadge item={item} />
            <DraftBadge item={item} />
            {ownCovers.length > 0 && <span className="ed-badge">свои обложки: {ownCovers.map((l) => l.toUpperCase()).join(" · ")}</span>}
          </span>
        )}
      </div>
      <ItemTools
        listPath={listPath}
        index={index}
        length={section.items.length}
        order={order}
        archive={{ featured: onHome(item), page: nameOf(section) }}
        settings={customItemSettings(base)}
        what="карточку"
        draft={!!item.draft}
      />
    </article>
  );
}

/** The link from the home page to the section's own page, once something is only there. */
function CustomMoreLink({ section, si, more }: { section: CustomSection; si: number; more: boolean }) {
  const { content, locale, edit, href } = useSite();
  const page = `custom:${section.id}` as const;
  if (edit) {
    return (
      <button type="button" className="archive-link" onClick={() => edit.goto(page)}>
        <FolderIcon />
        <T path={["customSections", si, "link"]} className="archive-link__label" placeholder="Текст ссылки на все карточки" />
        <ChevronIcon />
      </button>
    );
  }
  if (!more) return null;
  return (
    <a href={href(page)} className="archive-link">
      <FolderIcon />
      <span className="archive-link__label">{t(section.link, locale) || t(section.title, locale) || t(content.ui.all, locale)}</span>
      <ChevronIcon />
    </a>
  );
}

export function CustomList({ section, si, all = false }: { section: CustomSection; si: number; all?: boolean }) {
  const { locale, edit } = useSite();
  const { items, order, more } = useFeatured(section.items, all, (x) => !!t(x.title, locale));
  return (
    <>
      <div className="games works">
        {items.map(({ x, index }, i) => (
          <CustomCard key={x.id} section={section} si={si} item={x} index={index} order={order} style={style(i % 3)} />
        ))}
      </div>
      <EmptyNote show={all && items.length === 0} />
      <AddButton label="Карточка" onClick={() => edit?.listAdd(["customSections", si, "items"], newCustomItem(!all))} />
      {!all && <CustomMoreLink section={section} si={si} more={more} />}
    </>
  );
}

/** A created section on the home page. */
export function CustomSectionBlock({ sectionKey, number }: { sectionKey: string; number: string }) {
  const { content } = useSite();
  const found = customSectionOf(content, sectionKey);
  if (!found) return null;
  return (
    <Section id={customKey(found.section.id)} number={number}>
      <CustomList section={found.section} si={found.index} />
    </Section>
  );
}

/** "+ Раздел" at the end of the home page in the editor: a new section of cards, placed last. */
export function AddSectionButton() {
  const { content, edit } = useSite();
  if (!edit) return null;
  return (
    <div className="ed-add-section">
      <AddButton
        label="Новый раздел"
        onClick={() => {
          const section = newCustomSection();
          const order = sectionOrder(content);
          edit.listAdd(["customSections"], section);
          edit.update(["sectionOrder"], [...order, customKey(section.id)]);
          edit.notify("Раздел добавлен в конец страницы: впишите название, пункт меню и добавьте карточки");
          requestAnimationFrame(() =>
            document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth", block: "start" }),
          );
        }}
      />
      <span className="ed-hint">
        Свой раздел с карточками: отдельный пункт меню и своя страница со всеми карточками. Пока в нём нет карточек, посетители его не видят.
      </span>
    </div>
  );
}

/** A created section's own page, with all its cards (the home page shows the featured ones). */
export function CustomArchivePage({ id }: { id: string }) {
  const { content, locale, edit } = useSite();
  const found = customSectionOf(content, id);
  if (!found) {
    return (
      <PageShell main="page--archive">
        <BackLink />
        <p className="muted">Раздел не найден: возможно, его удалили.</p>
      </PageShell>
    );
  }
  const { section, index: si } = found;
  const base: Path = ["customSections", si];
  // Until the page has a heading of its own, visitors see the section's title.
  const heading = edit || t(section.pageTitle, locale) ? [...base, "pageTitle"] : [...base, "title"];
  return (
    <PageShell main="page--archive page--custom">
      <div className="archive-head">
        <BackLink hash={sectionSlug(section, content.customSections)} />
        <T path={heading} as="h1" className="archive-head__title" placeholder={t(section.title, "ru") || "Заголовок страницы"} />
        <T path={[...base, "intro"]} as="p" className="archive-head__intro" multiline placeholder="Описание раздела (необязательно)" />
      </div>
      <div className="archive-list archive-list--custom">
        <CustomList section={section} si={si} all />
      </div>
    </PageShell>
  );
}

