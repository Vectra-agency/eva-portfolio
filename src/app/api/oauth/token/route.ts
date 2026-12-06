import { exchangeToken, preflight } from "@/lib/server/oauth";

export async function POST(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  let form: URLSearchParams;
  if (type.includes("application/json")) {
    const json = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    form = new URLSearchParams(
      Object.entries(json).filter((e): e is [string, string] => typeof e[1] === "string"),
    );
  } else {
    form = new URLSearchParams(await req.text());
  }
  // Public clients may still send their id as HTTP Basic credentials with an empty secret.
  const basic = req.headers.get("authorization");
  if (!form.get("client_id") && basic?.startsWith("Basic ")) {
    const [id] = Buffer.from(basic.slice(6), "base64").toString("utf8").split(":");
    try {
      form.set("client_id", decodeURIComponent(id));
    } catch {}
  }
  return exchangeToken(form);
}

export const OPTIONS = preflight;
