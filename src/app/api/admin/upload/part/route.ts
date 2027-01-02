import type { NextRequest } from "next/server";
import { isAuthed, unauthorized } from "@/lib/server/auth";
import { MAX_UPLOAD_BYTES, storageMode, storePart } from "@/lib/server/storage";

/** One part (up to 4 MB) of a large file; body: raw bytes. Returns the part's reference. */
export async function POST(req: NextRequest) {
  if (!isAuthed(req)) return unauthorized();
  if (storageMode() === "unconfigured") {
    return Response.json({ error: "Не настроено хранилище: задайте GITHUB_TOKEN и GITHUB_REPO." }, { status: 500 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "Слишком большая часть файла" }, { status: 413 });
  }
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "Некорректная часть файла" }, { status: 400 });
  }
  try {
    return Response.json({ ref: await storePart(bytes) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: `Не удалось сохранить часть файла: ${(e as Error).message}` }, { status: 502 });
  }
}
