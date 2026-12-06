import { authServerMetadata, preflight, withCors } from "@/lib/server/oauth";

export function GET(req: Request) {
  return withCors(Response.json(authServerMetadata(req)));
}

export const OPTIONS = preflight;
