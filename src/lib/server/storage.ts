import "server-only";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { collectUploads } from "@/lib/content";
import { mergeContent } from "@/lib/merge";
import type { Content } from "@/lib/types";
import { commitChanges, createBlob, getBlob, getRawFile, githubConfig, listFiles, type TreeChange } from "./github";

/**
 * github       — production: content and files are committed to the repo, Vercel redeploys.
 * local        — `npm run dev` without a token: files are written straight into the project.
 * unconfigured — deployed without GitHub settings, saving is impossible.
 */
export type StorageMode = "github" | "local" | "unconfigured";

export function storageMode(): StorageMode {
  const { token, repo } = githubConfig();
  if (token && repo) return "github";
  if (process.env.VERCEL) return "unconfigured";
  return "local";
}

export const CONTENT_FILE = "content/content.json";
export const UPLOADS_DIR = "public/uploads";
/** One request: the platform takes bodies up to 4.5 MB. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/**
 * A file sent in parts (videos, a press kit ZIP, a large PDF), put back together on the server. Git
 * hosting and the site's deployments handle files of this size without trouble; longer videos
 * belong on YouTube / VK Video.
 */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

const ROOT = process.cwd();

export const UPLOAD_KINDS = ["photo", "covers", "certificates", "files", "media"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "avif"];
const DOC_EXT = ["pdf", "doc", "docx", "zip", "ppt", "pptx", "xls", "xlsx", "txt", "rtf"];
const VIDEO_EXT = ["mp4", "webm", "m4v"];

export const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  zip: "application/zip",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain; charset=utf-8",
  rtf: "application/rtf",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
};

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

function slugify(name: string): string {
  const s = name
    .toLowerCase()
    .split("")
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return s || "file";
}

export function extOf(name: string): string {
  return (name.split(".").pop() ?? "").toLowerCase();
}

const ALLOWED: Record<UploadKind, string[]> = {
  photo: IMAGE_EXT,
  covers: IMAGE_EXT,
  certificates: [...IMAGE_EXT, "pdf"],
  files: [...DOC_EXT, ...IMAGE_EXT, ...VIDEO_EXT],
  media: VIDEO_EXT,
};

/** Kinds whose files may be larger than one request and go up in parts. */
const LARGE_KINDS: UploadKind[] = ["certificates", "files", "media"];

/** `parts`: the file came in parts, so it may be up to MAX_FILE_BYTES. */
export function validateUpload(name: string, kind: string, size: number, parts = false): string | null {
  if (!(UPLOAD_KINDS as readonly string[]).includes(kind)) return "Неизвестный тип загрузки";
  const ext = extOf(name);
  if (!ALLOWED[kind as UploadKind].includes(ext)) return `Формат .${ext || "?"} не поддерживается`;
  if (size === 0) return "Пустой файл";
  if (parts && !LARGE_KINDS.includes(kind as UploadKind)) return "Файл слишком большой";
  if (size > (parts ? MAX_FILE_BYTES : MAX_UPLOAD_BYTES)) {
    return parts
      ? "Файл больше 50 МБ — сожмите его или выложите на YouTube / VK Видео / в облако и вставьте ссылку"
      : "Файл больше 4 МБ — загрузите его в облако и вставьте ссылку";
  }
  return null;
}

const PARTS_DIR = path.join(/*turbopackIgnore: true*/ os.tmpdir(), "portfolio-upload-parts");

/**
 * Keeps one part of a large file until the whole file is put together (see assembleUpload): with
 * GitHub as an uncommitted blob, locally in a temporary folder. Returns its reference.
 */
export async function storePart(bytes: Buffer): Promise<string> {
  if (storageMode() === "github") return createBlob(bytes);
  await fs.mkdir(PARTS_DIR, { recursive: true });
  const ref = createHash("sha1").update(bytes).update(String(Math.random())).digest("hex");
  await fs.writeFile(path.join(PARTS_DIR, ref), bytes);
  return ref;
}

/** Puts a file sent in parts back together and stores it like any upload. */
export async function assembleUpload(name: string, kind: UploadKind, parts: string[], size: number): Promise<UploadResult> {
  const read = (ref: string) =>
    storageMode() === "github"
      ? getBlob(ref).then((b) => Buffer.from(b))
      : fs.readFile(path.join(PARTS_DIR, ref));
  const chunks: Buffer[] = [];
  // A few at a time: quicker than one by one, gentle on the API.
  for (let i = 0; i < parts.length; i += 4) chunks.push(...(await Promise.all(parts.slice(i, i + 4).map(read))));
  const bytes = Buffer.concat(chunks);
  if (bytes.length !== size) throw new Error("Файл пришёл не целиком — загрузите его ещё раз");
  const result = await storeUpload(name, kind, bytes);
  if (storageMode() !== "github") await Promise.all(parts.map((ref) => fs.rm(path.join(PARTS_DIR, ref), { force: true })));
  return result;
}

function newUploadPath(name: string, kind: UploadKind) {
  const ext = extOf(name);
  const base = slugify(name.replace(/\.[^.]+$/, ""));
  const rand = Math.random().toString(36).slice(2, 8);
  const publicPath = `/uploads/${kind}/${base}-${rand}.${ext}`;
  return { publicPath, repoPath: `public${publicPath}` };
}

export interface UploadResult {
  path: string;
  repoPath: string;
  sha?: string;
}

export async function storeUpload(name: string, kind: UploadKind, bytes: Buffer): Promise<UploadResult> {
  const { publicPath, repoPath } = newUploadPath(name, kind);
  if (storageMode() === "github") {
    const sha = await createBlob(bytes);
    return { path: publicPath, repoPath, sha };
  }
  const abs = path.join(/*turbopackIgnore: true*/ ROOT, repoPath);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, bytes);
  return { path: publicPath, repoPath };
}

export async function loadContent(): Promise<Content> {
  if (storageMode() === "github") {
    const buf = await getRawFile(CONTENT_FILE);
    return JSON.parse(Buffer.from(buf).toString("utf8")) as Content;
  }
  return JSON.parse(await fs.readFile(path.join(ROOT, CONTENT_FILE), "utf8")) as Content;
}

const SAFE_REPO_PATH = /^public\/uploads\/[a-z0-9_-]+\/[a-z0-9._-]+$/;

export interface PendingFile {
  repoPath: string;
  sha: string;
}

export interface PublishResult {
  commit?: string;
  /** Set when the site changed since `base` and the edits were merged into it: what was saved. */
  merged?: Content;
  /** Places changed both in the editor and meanwhile on the site; the editor's version was kept. */
  conflicts?: string[];
}

/**
 * Saves content, attaches files uploaded since the last publish and drops files no longer used.
 * `base` is the version the editor started from: if the site changed since (an AI assistant's edit,
 * another browser), the editor's changes are merged into the current version instead of overwriting it.
 */
export async function publishContent(content: Content, pending: PendingFile[], base?: Content): Promise<PublishResult> {
  if (storageMode() === "github") {
    const stamp = new Date().toISOString().replace("T", " ").slice(0, 16);
    let result: PublishResult = {};
    const commit = await commitChanges(`content: update from admin (${stamp} UTC)`, async (existing, blobSha) => {
      result = {};
      const sha = blobSha(CONTENT_FILE);
      if (base && sha && sha !== gitBlobSha(serialize(base))) {
        const current = JSON.parse(Buffer.from(await getBlob(sha)).toString("utf8")) as Content;
        result = mergeInto(current, base, content);
      }
      return contentTreeChanges(result.merged ?? content, pending, existing);
    });
    return { commit, ...result };
  }
  const result = base ? mergeInto(await loadContent(), base, content) : {};
  await writeLocal(result.merged ?? content);
  return result;
}

function mergeInto(current: Content, base: Content, content: Content): PublishResult {
  if (JSON.stringify(current) === JSON.stringify(base)) return {};
  const { content: merged, conflicts } = mergeContent(base, content, current);
  return { merged, conflicts };
}

const serialize = (content: Content) => JSON.stringify(content, null, 2) + "\n";

/** The id git gives a file with this text: equal ids, equal files. */
const gitBlobSha = (text: string) => {
  const bytes = Buffer.from(text, "utf8");
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
};

/**
 * Applies `change` to the content as it is at the moment of saving (not to a copy read earlier),
 * so edits published in between are kept. If `change` throws, nothing is saved.
 */
export async function updateContent(
  change: (current: Content) => Content,
  message: string,
): Promise<{ commit?: string; before: Content; after: Content }> {
  if (storageMode() === "github") {
    let before!: Content;
    let after!: Content;
    const commit = await commitChanges(message, async (existing, blobSha) => {
      const sha = blobSha(CONTENT_FILE);
      if (!sha) throw new Error(`${CONTENT_FILE} не найден в репозитории`);
      before = JSON.parse(Buffer.from(await getBlob(sha)).toString("utf8")) as Content;
      after = change(before);
      return contentTreeChanges(after, [], existing);
    });
    return { commit, before, after };
  }
  const before = await loadContent();
  const after = change(before);
  await writeLocal(after);
  return { before, after };
}

function contentTreeChanges(content: Content, pending: PendingFile[], existing: string[]): TreeChange[] {
  const json = serialize(content);
  const used = usedRepoPaths(content);
  const existingSet = new Set(existing);
  const changes: TreeChange[] = [{ path: CONTENT_FILE, content: json }];
  for (const f of pending) {
    if (used.has(f.repoPath) && SAFE_REPO_PATH.test(f.repoPath) && /^[0-9a-f]{40}$/.test(f.sha)) {
      changes.push({ path: f.repoPath, sha: f.sha });
    }
  }
  for (const p of existing) {
    if (p.startsWith(`${UPLOADS_DIR}/`) && !used.has(p) && !p.endsWith(".gitkeep")) {
      changes.push({ path: p, delete: true });
    }
  }
  // Never point the content at a file that will not exist after the commit.
  const added = new Set(changes.filter((c) => "sha" in c).map((c) => c.path));
  for (const p of used) {
    if (!existingSet.has(p) && !added.has(p)) {
      throw new Error(`Файл ${p} не найден — загрузите его заново`);
    }
  }
  return changes;
}

async function writeLocal(content: Content) {
  await fs.writeFile(path.join(ROOT, CONTENT_FILE), serialize(content), "utf8");
  await removeUnusedLocal(path.join(/*turbopackIgnore: true*/ ROOT, UPLOADS_DIR), usedRepoPaths(content));
}

const usedRepoPaths = (content: Content) => new Set([...collectUploads(content)].map((p) => `public${p}`));

async function removeUnusedLocal(dir: string, used: Set<string>) {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const abs = path.join(/*turbopackIgnore: true*/ dir, e.name);
    if (e.isDirectory()) {
      await removeUnusedLocal(abs, used);
      continue;
    }
    const rel = path.relative(ROOT, abs).split(path.sep).join("/");
    if (!used.has(rel) && e.name !== ".gitkeep") await fs.unlink(abs);
  }
}

/**
 * The uploaded files and the sha git gives their bytes ({"/uploads/covers/x.webp": "9f8f…"}): the
 * editor tells by it that a file being uploaded is one the site already has.
 */
export async function uploadShas(): Promise<Record<string, string>> {
  if (storageMode() === "github") {
    const files = await listFiles(`${UPLOADS_DIR}/`);
    return Object.fromEntries(Object.entries(files).map(([p, sha]) => [p.slice("public".length), sha]));
  }
  const out: Record<string, string> = {};
  const walk = async (dir: string) => {
    let entries: import("node:fs").Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const abs = path.join(/*turbopackIgnore: true*/ dir, e.name);
      if (e.isDirectory()) await walk(abs);
      else if (e.name !== ".gitkeep") {
        const rel = path.relative(path.join(ROOT, "public"), abs).split(path.sep).join("/");
        out[`/${rel}`] = gitBlobShaOf(await fs.readFile(abs));
      }
    }
  };
  await walk(path.join(/*turbopackIgnore: true*/ ROOT, UPLOADS_DIR));
  return out;
}

const gitBlobShaOf = (bytes: Buffer) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

/** File bytes for previews inside the admin panel (works before the redeploy finishes). */
export async function readStoredFile(opts: { sha?: string; path?: string }): Promise<Buffer> {
  if (storageMode() === "github") {
    if (opts.sha) return Buffer.from(await getBlob(opts.sha));
    return Buffer.from(await getRawFile(`public${opts.path}`));
  }
  const rel = path.normalize(`public${opts.path ?? ""}`);
  if (!rel.startsWith(`public${path.sep}uploads${path.sep}`)) throw new Error("bad path");
  return fs.readFile(path.join(/*turbopackIgnore: true*/ ROOT, rel));
}
