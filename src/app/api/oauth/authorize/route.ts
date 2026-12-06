import { checkPassword } from "@/lib/server/auth";
import { issueCode, parseAuthRequest, redirectWith, siteOrigin, type AuthRequest } from "@/lib/server/oauth";

/*
 * OAuth consent page: an AI assistant sends the owner here to connect to the site.
 * GET shows the form, POST checks the editor password and sends the owner back with a code.
 */

const PASSED_ON = ["response_type", "client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "resource", "scope"];

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const parsed = await parseAuthRequest(params, req);
  if (!parsed.ok) return "fatal" in parsed ? page({ message: parsed.fatal }, 400) : redirect(parsed.redirect);
  return page({ request: parsed.value, params, host: new URL(req.url).host });
}

export async function POST(req: Request) {
  const form = await req.formData();
  const params = new URLSearchParams();
  for (const key of PASSED_ON) {
    const v = form.get(key);
    if (typeof v === "string") params.set(key, v);
  }
  const parsed = await parseAuthRequest(params, req);
  if (!parsed.ok) return "fatal" in parsed ? page({ message: parsed.fatal }, 400) : redirect(parsed.redirect);
  const ar = parsed.value;
  const iss = siteOrigin(req);

  if (form.get("action") !== "allow") {
    return redirect(redirectWith(ar.redirectUri, { error: "access_denied", state: ar.state, iss }));
  }
  if (!checkPassword(form.get("password"))) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    return page({ request: ar, params, host: new URL(req.url).host, error: "Неверный пароль" }, 401);
  }
  return redirect(redirectWith(ar.redirectUri, { code: issueCode(ar), state: ar.state, iss }));
}

function redirect(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/** Where the owner returns after approving: a web address, or the app itself for a custom scheme. */
function returnsTo(uri: string): string {
  const u = new URL(uri);
  return u.protocol === "https:" || u.protocol === "http:" ? u.host : u.protocol.replace(/:$/, "");
}

function page(
  opts:
    | { message: string }
    | { request: AuthRequest; params: URLSearchParams; host: string; error?: string },
  status = 200,
) {
  let body: string;
  if ("message" in opts) {
    body = `<h1>Не удалось подключиться</h1><p>${esc(opts.message)}</p>`;
  } else {
    const name = esc(opts.request.client.n);
    const hidden = [...opts.params]
      .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
      .join("");
    body = `
      <h1>Подключить «${name}» к сайту?</h1>
      <p>«${name}» сможет читать и менять тексты, ссылки и списки на сайте <b>${esc(opts.host)}</b>.
      Каждая правка сразу публикуется и сохраняется в истории изменений — её можно откатить.</p>
      <p class="muted">После входа вы вернётесь в <b>${esc(returnsTo(opts.request.redirectUri))}</b>.</p>
      <form method="post">
        ${hidden}
        <label>Пароль редактора
          <input type="password" name="password" autocomplete="current-password" required autofocus>
        </label>
        ${opts.error ? `<p class="error" role="alert">${esc(opts.error)}</p>` : ""}
        <div class="row">
          <button type="submit" name="action" value="allow">Разрешить</button>
          <button type="submit" name="action" value="deny" class="secondary" formnovalidate>Отмена</button>
        </div>
      </form>`;
  }

  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Доступ для ИИ-ассистента</title>
<style>
  :root { color-scheme: light dark; --bg: #f6f6f4; --card: #fff; --fg: #141414; --muted: #6b6b6b; --line: #dcdcd8; --accent: #141414; --on-accent: #fff; --error: #b42318; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #111; --card: #1b1b1b; --fg: #f1f1ef; --muted: #a0a09c; --line: #333; --accent: #f1f1ef; --on-accent: #111; --error: #ff8a7a; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 16px; background: var(--bg); color: var(--fg);
         font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
  main { width: 100%; max-width: 420px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 28px; }
  h1 { font-size: 20px; line-height: 1.3; margin: 0 0 12px; }
  p { margin: 0 0 12px; }
  .muted { color: var(--muted); font-size: 14px; }
  label { display: grid; gap: 6px; margin-top: 20px; font-size: 14px; font-weight: 600; }
  input[type=password] { font: inherit; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: transparent; color: inherit; }
  input[type=password]:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
  .error { color: var(--error); font-size: 14px; margin: 8px 0 0; }
  .row { display: flex; gap: 8px; margin-top: 20px; }
  button { font: inherit; font-weight: 600; padding: 10px 16px; border-radius: 8px; border: 1px solid var(--accent); background: var(--accent); color: var(--on-accent); cursor: pointer; }
  button.secondary { background: transparent; color: var(--fg); border-color: var(--line); }
</style>
</head>
<body><main>${body}</main></body>
</html>`;

  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // No form-action: after the POST the browser is redirected to the assistant (possibly an app scheme).
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
