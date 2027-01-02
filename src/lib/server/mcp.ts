import "server-only";
import { revalidateTag } from "next/cache";
import {
  McpServer,
  OAuthError,
  OAuthErrorCode,
  type AuthInfo,
  type CallToolResult,
  type OAuthTokenVerifier,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { stampUpdated } from "@/lib/content";
import type { Content } from "@/lib/types";
import { CONTENT_KEYS, EditError, OPERATION_KINDS, applyOperations, describeChanges } from "./content-edit";
import { SCOPE, readAccessToken } from "./oauth";
import { CONTENT_TAG } from "./site-content";
import { loadContent, storageMode, updateContent } from "./storage";

/*
 * MCP server that lets AI assistants (Claude, ChatGPT…) read and edit the site content.
 * Served statelessly at /api/mcp; one instance per request.
 */

export const tokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token) {
    const grant = readAccessToken(token);
    if (!grant) throw new OAuthError(OAuthErrorCode.InvalidToken, "The access token is invalid or expired");
    return {
      token,
      clientId: grant.clientRef,
      scopes: [SCOPE],
      expiresAt: grant.expiresAt,
      resource: new URL(grant.resource),
      extra: { clientName: grant.clientName },
    };
  },
};

const INSTRUCTIONS = `This server reads and edits the content of a personal portfolio website (texts in three languages: ru, en, ko).

How to work:
1. Call get_site_content before editing, every time: the owner may have changed the site in the visual editor since you last looked.
2. Call edit_site_content with a list of operations. A successful edit is published right away (a commit to the site's repository) and the live site updates about a minute later. Every change can be reverted from the git history or fixed in the site's visual editor (/admin-editor).
3. For large, destructive or ambiguous changes, call edit_site_content with dry_run: true first, show the user the change list and ask for confirmation.

Rules:
- Texts are localized objects {"ru": "...", "en": "...", "ko": "..."}. When the user changes a text in one language, update the other languages to match (translate), unless the user says otherwise. Keep the tone, style and length of the existing texts.
- Address list items by their id in paths ("experience.exp-1.role.ru"), not by position.
- Files (photos, covers, certificate images, PDFs) cannot be uploaded here. Reuse paths of files already on the site (/uploads/...), set a file field to null, or put an external link into a "url" field. For new files, ask the user to upload them in the visual editor.
- Answer the user in their language.`;

const GUIDE = `Structure of the content (paths start with these top-level keys):
- design: "minimal" | "editorial" | "studio" — the look of the whole site; designSwitch: which designs visitors can switch between; studio.portrait: "avatar" | "photo" (first screen of the studio design).
- meta: title and description of the pages (browser tab, search engines, link previews).
- The minimal design's header has a "Sections" menu (label ui.sectionsMenu); its first screen has two buttons, ui.heroResume (to the downloads section) and ui.heroContact (to the contacts).
- updated: when the portfolio was last updated, "YYYY-MM", shown at the top of the home page ("Updated · December 2026"; the label is ui.updated). Every published edit sets it to the current month by itself unless the edit sets it explicitly; set it only when the user asks for a specific date.
- hero: first screen — eyebrow, name, title, tags (separated by " · "), greeting (big heading, studio design only), photo.
- sections.<id>: title and nav (menu label) of each section; hidden: true hides the section. Ids: experience, publications, cases, education, achievements, awards, recommendations, contacts, downloads.
- sectionOrder (optional): the order of the sections on the home page and in the menu, a list of section ids, e.g. ["experience", "publications", "awards", ...]; sections missing from it keep their default place (the order of the ids above). The numbers of the sections follow it.
- Favourites: items of experience, publications.items, cases, education, achievements, awards and downloads have featured (optional; false: taken off the home page, the item is still listed on its section's own page /{lang}/{section id}, e.g. /ru/publications; missing means true). ui.{section}Link is the text of the link from the home page to that page ("All publications"), ui.{section}Title and ui.{section}Intro its heading and intro; the link shows once something is taken off the home page.
- experience[]: org, role, period, description, featured.
- publications.categories[]: id, label (filter tabs). publications.items[]: category (a category id), title, outlet, date, description, cover (the main cover), versions (optional: the cover's own version for some languages, e.g. {"ko": {"cover": "/uploads/covers/..."}}, shown to visitors in that language instead of the main cover), links (URL of the article per language), files (optional: the article as an uploaded file per language, e.g. {"ru": "/uploads/files/....docx"}, downloaded from the card), featured. The page of all publications groups them by outlet (matched whatever the case or spacing, in the first language filled in), so write one outlet the same way in every publication; those without an outlet go to a last group titled ui.otherOutlets.
- cases[]: case studies — unlike publications they tell how the work was done: title, outlet (where published or for whom), date, summary (one or two sentences), skills (the professional skills it shows, one line separated by " · " like hero.tags, e.g. "Interviewing · Field Reporting"; shown as small tags, not searchable), task, research, sources, contribution (her own part), result, cover, versions (own cover per language, as for publications), links, files (as for publications), featured. The headings of the parts are ui.caseTask, ui.caseResearch, ui.caseSources, ui.caseContribution, ui.caseResult. Empty parts are not shown. Visitors see the parts after pressing the button ui.caseMore (ui.caseLess closes them). Do not invent facts about her work process: fill the parts only with what the user tells you.
- education[]: title, place, period, featured.
- certificates: title, archiveLink, themes[] (id, label), items[]: title, issuer, date, theme (a theme id), image (the picture shown), file (the original PDF, if it was uploaded as one; its first page is the image), versions (optional: the certificate's own version for some languages, e.g. {"en": {"image": ..., "file": ...}}, shown to visitors in that language instead of the main image/file), featured (also shown on the home page). The certificate archive page lists them by theme.
- achievements[]: title, description, year, featured.
- awards[]: prizes, honours, places in competitions — the same fields as achievements (title, description, year, featured). To move an item between achievements and awards, remove it from one list and insert it into the other.
- recommendations[]: title, description, file, url.
- contacts[]: type (email | linkedin | remember | telegram | instagram | website | phone | github | itch | steam | portfolio | other), label, value (address, handle or URL).
- downloads[]: title, format (e.g. "PDF"), kind ("file", or "certificates-zip" — a zip built automatically from all certificates), file, url (the main file, or a link instead of it), versions (optional: the file's own version for some languages, e.g. {"en": {"file": null, "url": "https://..."}}, downloaded by visitors in that language instead of the main one), featured.
- footer.text; ui: short interface strings (buttons, labels).
- Created sections: customSections[] (and game.customSections[]) — sections the owner made in the editor: id, slug (the address of its own page /{lang}/{slug} or /{lang}/gamedev/{slug}, and its anchor; latin lowercase, digits, "-"; empty: the id), title, nav (menu item; empty: not in the menu), intro, link (the text of the link from the home page to its own page), pageTitle (its own page's heading; empty: the title), hidden, categories[] (optional: {id, label} — filter tabs over its cards, like publications.categories; a card's category is one of their ids, or none: only under "All"), items[]: cards — category, title, subtitle (the line above the title), date (YYYY-MM or ""), description, tags (" · "), cover, versions (own cover per language), materials[], featured, draft. A section with no visible card is not shown and has no page. It is placed on the home page by sectionOrder with the key "custom:{id}" (e.g. ["about", "games", "custom:digital", ...]); when inserting a section, also put its key into sectionOrder where it belongs. The game portfolio has "Digital Projects" (id "digital") right after the games.
- Materials: materials[] on publications.items, cases, education, achievements, awards, game.games, game.gameCases and the cards of created sections (experience[].files, game.games[].pressKit and files blocks have the same shape): {id, title (caption per language), file (/uploads/...) or url (an external link, when file is null), versions (optional: a language's own {file, url}, shown to visitors in that language instead of the main one), vertical (true: a 9:16 video)}. What a material is (picture, PDF, document, video, link) follows from its file or link.
- Drafts: any list item may have draft: true — hidden from visitors, shown only in the visual editor. Remove the flag (or set false) to publish it.
- Optional extra fields (shown once filled): experience[].results, logo, url, files[] (supporting documents: {id, title, file, url}); education[].program, skills (" · "), url, file (certificate of completion); certificates.items[].url (where to verify it); achievements[] / awards[].organizer, place (place or nomination), file (diploma), photos[] ({id, image, caption}), url (official page); publications.items[].author, language ("EN, KO").

The game portfolio: game (optional) — a second portfolio at /{lang}/gamedev, with its own texts and the same structure: game.meta, game.updated, game.hero, game.sections (ids: about, experience, games, cases, education, certificates, awards, publications, downloads, contacts), game.sectionOrder, game.experience, game.publications (its categories split her own articles from independent reviews), game.education, game.certificates, game.awards (awards and achievements), game.contacts, game.downloads, game.footer. Paths into it start with "game." ("game.hero.title.en"). Also:
- game.hidden: true — not offered to visitors yet (no switch "Journalism / Game dev" at the top, not indexed); its pages open by direct link. Change it only when the user asks to publish or hide the game portfolio.
- game.ui (optional): the game portfolio's own wording of interface strings, key by key, language by language (missing ones come from ui). Except ui.portfolioMain and ui.portfolioGame: the names of the two tabs of the switch between the portfolios at the top of every page (the first leads to the journalism portfolio, the second to the game one) are common to both portfolios and designs; change them in ui, never in game.ui.
- game.about: bio, skills (" · "), tools (engines, editors; " · ").
- game.games[]: each game has a page /{lang}/gamedev/games/{slug}: slug (latin, digits, "-"; empty: the id), title, summary (the card), description, role (her part), genre, mechanics (" · "), platforms (" · "), released (YYYY-MM), status (released | earlyAccess | development | prototype | concept), cover (16:9), poster (vertical 2:3), trailer, trailerVertical (9:16), gameplay — videos {mp4, webm, poster, url}: uploaded files, or url (YouTube, Vimeo, VK Video, Rutube) when there are none; gallery[] ({id, image, caption}), links[] ({id, type: steam | itch | googleplay | appstore | rustore | vkplay | web | other, label, url}), pressKit[] ({id, title, file, url}), awards[] ({id, title, year, url}), reviews[] ({id, text, author, source, url}), updates[] ({id, date, title, text}), cases (ids of game.gameCases), featured, draft.
- game.gameCases[]: each case has a page /{lang}/gamedev/cases/{slug}: slug, title, summary, skills (" · "), date, cover, game (a game id or ""), blocks[] — the page's content in order, each {id, type, heading} plus: text {text} | images {images[]} | video {video, caption} | table {rows: [{id, cells: [L…]}], the first row is the header} | stats {items: [{id, value, label}]} | links {items: [{id, label, url}]} | files {files[]} | quotes {items: [{id, text, author, source}]}. New cases start with blocks for the challenge, concept, process, playtesting, results, numbers and feedback; empty blocks are not shown. Do not invent facts about her games or work: write only what the user tells you.
Empty texts and empty lists are simply not shown on the site.`;

const OperationInput = z.object({
  op: z.enum(OPERATION_KINDS),
  path: z
    .string()
    .min(1)
    .max(300)
    .describe('Dot-separated path; list items by id (or 0-based position), e.g. "experience.exp-1.role.en"'),
  value: z
    .unknown()
    .optional()
    .describe("set: the new value; update: object with only the fields to change; insert: the new item"),
  index: z.number().int().min(0).optional().describe("insert: position of the new item (default: end); move: new position"),
});

const ok = (text: string): CallToolResult => ({ content: [{ type: "text", text }] });
const fail = (text: string): CallToolResult => ({ content: [{ type: "text", text }], isError: true });

class NothingChanged extends Error {}

export function createContentServer(authInfo?: AuthInfo, request?: Request): McpServer {
  const client = typeof authInfo?.extra?.clientName === "string" ? authInfo.extra.clientName : "AI assistant";
  const site = request ? new URL(request.url).origin : "";
  const server = new McpServer(
    { name: "portfolio-content", title: "Portfolio site content", version: "1.0.0" },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "get_site_content",
    {
      title: "Read site content",
      description:
        "Returns the current content of the website as JSON (all texts in ru/en/ko, lists with their ids, links, file paths) " +
        "and a guide to its structure. Call it before every edit. Pass `section` to read only one top-level part.",
      inputSchema: z.object({
        section: z
          .enum(CONTENT_KEYS as [keyof Content, ...(keyof Content)[]])
          .optional()
          .describe('Top-level key to read, e.g. "experience"; omit for everything'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ section }) => {
      try {
        const content = await loadContent();
        if (section) return ok(JSON.stringify({ [section]: content[section] }));
        const pages = site ? `\nThe site: ${site}/ru, ${site}/en, ${site}/ko.` : "";
        return ok(`${GUIDE}${pages}\n\nCurrent content:\n${JSON.stringify(content)}`);
      } catch (e) {
        console.error(e);
        return fail(`Could not load the content: ${(e as Error).message}`);
      }
    },
  );

  server.registerTool(
    "edit_site_content",
    {
      title: "Edit site content",
      description: `Changes the website content and publishes it: the live site updates about a minute later.
All operations are applied together and validated; if anything is invalid, nothing is saved and the errors are returned so you can fix the request.

Operations (path is dot-separated from a top-level key; list items by id):
- set: replace the value at path — a text ("hero.title.en"), a whole localized object, a whole list item, true/false, null for a file.
- update: merge an object into the object at path; only the given fields change. {"op":"update","path":"experience.exp-1","value":{"role":{"en":"Editor"}}} changes only the English role.
- insert: add an item to the list at path ("achievements", "publications.items"); value is the item, an id is generated and missing fields get defaults. index is optional (default: end).
- remove: delete the list item at path ("contacts.contact-tg").
- move: move the list item at path to position index.

Use dry_run: true to preview the change list without publishing.`,
      inputSchema: z.object({
        summary: z
          .string()
          .min(1)
          .max(200)
          .describe("One line describing the change (becomes the commit message in the site's history)"),
        operations: z.array(OperationInput).min(1).max(100),
        dry_run: z.boolean().optional().describe("true: only preview the changes, publish nothing"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    async ({ summary, operations, dry_run }) => {
      if (storageMode() === "unconfigured") {
        return fail("Saving is not configured on the server: GITHUB_TOKEN and GITHUB_REPO are missing.");
      }
      try {
        if (dry_run) {
          const before = await loadContent();
          const changes = describeChanges(before, applyOperations(before, operations));
          if (!changes.length) return ok("These operations change nothing.");
          return ok(`Preview only, nothing was published. ${changes.length} change(s):\n${changes.join("\n")}`);
        }

        let changes: string[] = [];
        const message = `content: ${summary.replace(/\s+/g, " ").trim().slice(0, 120)} (via ${client})`;
        const { commit } = await updateContent((current) => {
          const edited = applyOperations(current, operations);
          // Nothing to publish if the operations change nothing; otherwise the "updated" date moves too.
          if (!describeChanges(current, edited).length) throw new NothingChanged();
          const next = stampUpdated(edited, current);
          changes = describeChanges(current, next);
          if (!changes.length) throw new NothingChanged();
          return next;
        }, message);

        if (storageMode() === "local") revalidateTag(CONTENT_TAG, { expire: 0 });
        const where = commit
          ? `Published (commit ${commit.slice(0, 7)}). The live site${site ? ` ${site}` : ""} shows it in about a minute, after the redeploy.`
          : "Saved to content/content.json (local mode, no commit).";
        return ok(`${where}\n${changes.length} change(s):\n${changes.join("\n")}`);
      } catch (e) {
        if (e instanceof NothingChanged) return ok("These operations change nothing; nothing was published.");
        if (e instanceof EditError) return fail(e.message);
        console.error(e);
        return fail(`Could not save: ${(e as Error).message}`);
      }
    },
  );

  return server;
}
