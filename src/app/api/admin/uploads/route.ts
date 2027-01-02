import type { NextRequest } from "next/server";
import { isAuthed, unauthorized } from "@/lib/server/auth";
import { uploadShas } from "@/lib/server/storage";

/** The site's uploaded files with the sha of their bytes (see uploadShas). */
export async function GET(req: NextRequest) {
  if (!isAuthed(req)) return unauthorized();
  try {
    return Response.json({ files: await uploadShas() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
