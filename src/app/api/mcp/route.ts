import {
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  requireBearerAuth,
} from "@modelcontextprotocol/server";
import { createContentServer, tokenVerifier } from "@/lib/server/mcp";
import { mcpUrl, preflight, withCors } from "@/lib/server/oauth";

/** MCP endpoint for AI assistants. Unauthenticated calls get a 401 that points to the OAuth metadata. */
const mcp = createMcpHandler(({ authInfo, requestInfo }) => createContentServer(authInfo, requestInfo));

async function handle(req: Request): Promise<Response> {
  const resource = new URL(mcpUrl(req));
  const auth = await requireBearerAuth({
    verifier: tokenVerifier,
    expectedResource: resource,
    resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(resource),
  })(req);
  if (auth instanceof Response) return withCors(auth, req);
  return withCors(await mcp.fetch(req, { authInfo: auth }), req);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
export const OPTIONS = preflight;
