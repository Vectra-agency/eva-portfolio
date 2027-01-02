import type { NextRequest } from "next/server";
import { isAuthed, unauthorized } from "@/lib/server/auth";
import { MAX_FILE_BYTES, MAX_UPLOAD_BYTES, assembleUpload, storageMode, validateUpload, type UploadKind } from "@/lib/server/storage";

/** Putting a 50 MB file together and storing it takes a while. */
export const maxDuration = 60;

/**
 * Body: { name, kind, size, parts: [refs from /api/admin/upload/part, in order] }. Puts the file
 * together and stores it like /api/admin/upload does.
 */
export async function POST(req: NextRequest) {
  if (!isAuthed(req)) return unauthorized();
  if (storageMode() === "unconfigured") {
    return Response.json({ error: "Не настроено хранилище: задайте GITHUB_TOKEN и GITHUB_REPO." }, { status: 500 });
  }
  let body: { name?: unknown; kind?: unknown; size?: unknown; parts?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name : "";
  const kind = typeof body.kind === "string" ? body.kind : "";
  const size = typeof body.size === "number" ? body.size : 0;
  const parts = Array.isArray(body.parts) ? body.parts.filter((p): p is string => typeof p === "string" && /^[0-9a-f]{40}$/.test(p)) : [];
  const problem = validateUpload(name, kind, size, true);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  if (parts.length === 0 || parts.length !== (body.parts as unknown[]).length || parts.length > Math.ceil(MAX_FILE_BYTES / (MAX_UPLOAD_BYTES / 2))) {
    return Response.json({ error: "Некорректный список частей файла" }, { status: 400 });
  }
  try {
    return Response.json(await assembleUpload(name, kind as UploadKind, parts, size));
  } catch (e) {
    console.error(e);
    return Response.json({ error: `Не удалось собрать файл: ${(e as Error).message}` }, { status: 502 });
  }
}
