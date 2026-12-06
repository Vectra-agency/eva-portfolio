import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { OAuthMetadata } from "@modelcontextprotocol/server";
import { passwordConfigured } from "./auth";

/*
 * A tiny OAuth 2.1 authorization server for AI assistants (Claude, ChatGPT…) connecting to the MCP endpoint.
 * The owner approves a connection with the editor password. Nothing is stored: client ids, codes and
 * tokens are signed with a key derived from ADMIN_PASSWORD and SESSION_SECRET, so changing either
 * one disconnects every assistant.
 */

export const MCP_PATH = "/api/mcp";
export const SCOPE = "content";

const CODE_TTL = 5 * 60;
const ACCESS_TTL = 60 * 60;
/** Renewed on every refresh, so a connection in use never expires. */
const REFRESH_TTL = 90 * 24 * 60 * 60;

type Kind = "client" | "code" | "access" | "refresh";

function mac(data: string): Buffer {
  const key = `oauth::${process.env.ADMIN_PASSWORD ?? ""}::${process.env.SESSION_SECRET ?? "eva-portfolio"}`;
  return createHmac("sha256", key).update(data).digest();
}

function seal(kind: Kind, data: object): string {
  const body = Buffer.from(JSON.stringify({ ...data, k: kind })).toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}

function unseal<T>(kind: Kind, token: unknown): T | null {
  if (typeof token !== "string" || !passwordConfigured()) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1), "base64url");
  const expected = mac(body);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let data: { k?: string; exp?: number };
  try {
    data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (data.k !== kind || (data.exp !== undefined && data.exp < now())) return null;
  return data as T;
}

const now = () => Math.floor(Date.now() / 1000);
const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");
/** Short stand-in for a (long) client id inside codes and tokens. */
const clientRef = (clientId: string) => sha256(clientId).slice(0, 22);

/* ───────────────────────── URLs and metadata ───────────────────────── */

export function siteOrigin(req: Request): string {
  return new URL(req.url).origin;
}

export function mcpUrl(req: Request): string {
  return `${siteOrigin(req)}${MCP_PATH}`;
}

const sameResource = (a: string, b: string) => a.replace(/\/$/, "") === b.replace(/\/$/, "");

/** RFC 8414 Authorization Server Metadata. */
export function authServerMetadata(req: Request): OAuthMetadata & { client_id_metadata_document_supported: boolean } {
  const origin = siteOrigin(req);
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/api/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [SCOPE],
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
  };
}

/** Permissive CORS: these endpoints use bearer tokens, never cookies. */
export function withCors(res: Response, req?: Request): Response {
  const headers = new Headers(res.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers",
    req?.headers.get("access-control-request-headers") ?? "Authorization, Content-Type, Mcp-Protocol-Version",
  );
  headers.set("Access-Control-Expose-Headers", "WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version");
  headers.set("Access-Control-Max-Age", "86400");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export const preflight = (req: Request) => withCors(new Response(null, { status: 204 }), req);

export function oauthError(error: string, description: string, status = 400): Response {
  return withCors(
    Response.json({ error, error_description: description }, { status, headers: { "Cache-Control": "no-store" } }),
  );
}

/*
 * ───────────────────────── Clients ─────────────────────────
 * Two ways for an assistant to identify itself:
 * - a Client ID Metadata Document: the client_id is an https URL of a JSON file describing the client
 *   (the default since the 2026-07-28 MCP spec);
 * - dynamic registration (RFC 7591, older clients): the client_id we hand out is its own signed description.
 */

interface ClientData {
  /** Allowed redirect URIs. */
  r: string[];
  /** Name shown on the consent page and in commit messages. */
  n: string;
}

const BLOCKED_SCHEMES = ["javascript:", "data:", "file:", "vbscript:", "blob:", "about:", "ftp:", "ws:", "wss:"];

/** https anywhere, http only on this machine, or an app's own scheme (RFC 8252). */
function isAllowedRedirect(uri: unknown): uri is string {
  if (typeof uri !== "string" || uri.length > 2000) return false;
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  if (u.hash) return false;
  if (u.protocol === "https:") return true;
  if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  return !BLOCKED_SCHEMES.includes(u.protocol);
}

const cleanName = (v: unknown) => (typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, 60);

export function registerClient(body: unknown): Response {
  const meta = (body ?? {}) as { redirect_uris?: unknown; client_name?: unknown };
  const uris = meta.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10 || !uris.every(isAllowedRedirect)) {
    return oauthError("invalid_redirect_uri", "redirect_uris must list 1–10 https (or loopback http) URIs");
  }
  const client: ClientData = { r: uris, n: cleanName(meta.client_name) || "AI assistant" };
  const clientId = seal("client", client);
  return withCors(
    Response.json(
      {
        client_id: clientId,
        client_id_issued_at: now(),
        client_name: client.n,
        redirect_uris: client.r,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    ),
  );
}

/** An https URL with a path on a public host name: a client id that names a metadata document. */
function isClientMetadataUrl(clientId: string): boolean {
  let u: URL;
  try {
    u = new URL(clientId);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.pathname === "/" || u.hash || u.username || u.password || u.port) return false;
  const host = u.hostname;
  return host.includes(".") && !/^[\d.]+$/.test(host) && !host.startsWith("[") && !/\.(local|internal|localhost)$/.test(host);
}

const metadataCache = new Map<string, { client: ClientData; until: number }>();

async function fetchClientMetadata(url: string): Promise<ClientData | null> {
  const hit = metadataCache.get(url);
  if (hit && hit.until > Date.now()) return hit.client;
  try {
    const res = await fetch(url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > 64 * 1024) return null;
    const text = await res.text();
    if (text.length > 64 * 1024) return null;
    const meta = JSON.parse(text) as { client_id?: unknown; redirect_uris?: unknown; client_name?: unknown };
    const uris = meta.redirect_uris;
    if (meta.client_id !== url || !Array.isArray(uris) || uris.length === 0 || !uris.every(isAllowedRedirect)) {
      return null;
    }
    const client: ClientData = { r: uris, n: cleanName(meta.client_name) || new URL(url).hostname };
    metadataCache.set(url, { client, until: Date.now() + 5 * 60_000 });
    return client;
  } catch {
    return null;
  }
}

/** The client behind a client_id, or null if it is not one we can trust. */
function resolveClient(clientId: string): Promise<ClientData | null> | ClientData | null {
  return isClientMetadataUrl(clientId) ? fetchClientMetadata(clientId) : unseal<ClientData>("client", clientId);
}

/* ───────────────────────── Authorization request ───────────────────────── */

export interface AuthRequest {
  clientId: string;
  client: ClientData;
  redirectUri: string;
  state: string | null;
  codeChallenge: string;
  resource: string;
}

/**
 * Checks the parameters of /authorize. A bad client or redirect URI is shown to the user (`fatal`);
 * other problems are reported back to the client through the redirect URI.
 */
export async function parseAuthRequest(
  params: URLSearchParams,
  req: Request,
): Promise<{ ok: true; value: AuthRequest } | { ok: false; fatal: string } | { ok: false; redirect: string }> {
  const clientId = params.get("client_id") ?? "";
  const client = await resolveClient(clientId);
  if (!client) {
    return { ok: false, fatal: "Неизвестное приложение. Удалите коннектор в ИИ-ассистенте и подключите его заново." };
  }
  const redirectUri = params.get("redirect_uri") ?? (client.r.length === 1 ? client.r[0] : "");
  if (!client.r.includes(redirectUri)) {
    return { ok: false, fatal: "Адрес возврата не совпадает с зарегистрированным — вход отменён." };
  }
  const state = params.get("state");
  const fail = (error: string, description: string) => ({
    ok: false as const,
    redirect: redirectWith(redirectUri, { error, error_description: description, state, iss: siteOrigin(req) }),
  });

  if (params.get("response_type") !== "code") return fail("unsupported_response_type", "only response_type=code");
  const codeChallenge = params.get("code_challenge") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(codeChallenge) || params.get("code_challenge_method") !== "S256") {
    return fail("invalid_request", "PKCE with code_challenge_method=S256 is required");
  }
  const resource = params.get("resource") || mcpUrl(req);
  if (!sameResource(resource, mcpUrl(req))) return fail("invalid_target", `unknown resource ${resource}`);

  return { ok: true, value: { clientId, client, redirectUri, state, codeChallenge, resource: mcpUrl(req) } };
}

export function redirectWith(uri: string, params: Record<string, string | null>): string {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v);
  return u.toString();
}

interface CodeData {
  c: string;
  r: string;
  p: string;
  a: string;
  n: string;
  exp: number;
}

export function issueCode(ar: AuthRequest): string {
  const data: CodeData = {
    c: clientRef(ar.clientId),
    r: ar.redirectUri,
    p: ar.codeChallenge,
    a: ar.resource,
    n: ar.client.n,
    exp: now() + CODE_TTL,
  };
  return seal("code", data);
}

/* ───────────────────────── Tokens ───────────────────────── */

interface TokenData {
  /** Audience: the MCP endpoint URL. */
  a: string;
  c: string;
  n: string;
  exp: number;
}

function tokenResponse(grant: Omit<TokenData, "exp">): Response {
  return withCors(
    Response.json(
      {
        access_token: seal("access", { ...grant, exp: now() + ACCESS_TTL }),
        token_type: "Bearer",
        expires_in: ACCESS_TTL,
        refresh_token: seal("refresh", { ...grant, exp: now() + REFRESH_TTL }),
        scope: SCOPE,
      },
      { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } },
    ),
  );
}

/** POST /token: authorization_code (with PKCE) and refresh_token grants. */
export function exchangeToken(form: URLSearchParams): Response {
  const clientId = form.get("client_id") ?? "";
  // A metadata-URL client was checked at /authorize; the code and tokens are bound to its id.
  if (!isClientMetadataUrl(clientId) && !unseal("client", clientId)) {
    return oauthError("invalid_client", "unknown client_id", 401);
  }
  const ref = clientRef(clientId);

  switch (form.get("grant_type")) {
    case "authorization_code": {
      const code = unseal<CodeData>("code", form.get("code"));
      if (!code || code.c !== ref) return oauthError("invalid_grant", "the code is invalid or expired");
      const redirectUri = form.get("redirect_uri");
      if (redirectUri && redirectUri !== code.r) return oauthError("invalid_grant", "redirect_uri does not match");
      const verifier = form.get("code_verifier") ?? "";
      if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || sha256(verifier) !== code.p) {
        return oauthError("invalid_grant", "PKCE verification failed");
      }
      const resource = form.get("resource");
      if (resource && !sameResource(resource, code.a)) return oauthError("invalid_target", "resource does not match");
      return tokenResponse({ a: code.a, c: ref, n: code.n });
    }
    case "refresh_token": {
      const token = unseal<TokenData>("refresh", form.get("refresh_token"));
      if (!token || token.c !== ref) return oauthError("invalid_grant", "the refresh token is invalid or expired");
      return tokenResponse({ a: token.a, c: ref, n: token.n });
    }
    default:
      return oauthError("unsupported_grant_type", "use authorization_code or refresh_token");
  }
}

export interface AccessGrant {
  resource: string;
  clientRef: string;
  clientName: string;
  expiresAt: number;
}

export function readAccessToken(token: string): AccessGrant | null {
  const t = unseal<TokenData>("access", token);
  return t && { resource: t.a, clientRef: t.c, clientName: t.n, expiresAt: t.exp };
}
