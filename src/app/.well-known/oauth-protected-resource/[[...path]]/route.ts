import { SCOPE, mcpUrl, preflight, siteOrigin, withCors } from "@/lib/server/oauth";

/** RFC 9728 Protected Resource Metadata of the MCP endpoint (both /.well-known/… and /.well-known/…/api/mcp). */
export function GET(req: Request) {
  return withCors(
    Response.json({
      resource: mcpUrl(req),
      authorization_servers: [siteOrigin(req)],
      scopes_supported: [SCOPE],
      bearer_methods_supported: ["header"],
      resource_name: "Portfolio site content",
    }),
  );
}

export const OPTIONS = preflight;
