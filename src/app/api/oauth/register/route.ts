import { passwordConfigured } from "@/lib/server/auth";
import { oauthError, preflight, registerClient } from "@/lib/server/oauth";

/** RFC 7591 dynamic client registration: Claude, ChatGPT and other MCP clients register themselves here. */
export async function POST(req: Request) {
  if (!passwordConfigured()) return oauthError("temporarily_unavailable", "ADMIN_PASSWORD is not set on the server", 503);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return oauthError("invalid_client_metadata", "expected a JSON body");
  }
  return registerClient(body);
}

export const OPTIONS = preflight;
