import { isAdmin } from "@/lib/admin";
import { generateJson } from "@/lib/cloudflare";
import { checkLimit, failWith, logEvent, readJson, upstreamCode } from "@/lib/route-helpers";
import { buildThemeMessages, parseThemeReply, parseThemeRequest, THEME_JSON_SCHEMA } from "@/lib/theme-request";
import { THEME_MESSAGES } from "@/lib/tool-messages";

export const maxDuration = 45;

// Each request stands alone: no conversation history is sent or kept.
export async function POST(req: Request) {
  const started = Date.now();
  const admin = isAdmin(req);

  const parsed = parseThemeRequest(await readJson(req));
  if (!parsed.ok) {
    logEvent("theme", { outcome: parsed.error, admin });
    return failWith(THEME_MESSAGES, parsed.error);
  }

  const limited = checkLimit(req, "theme", admin);
  if (limited) {
    logEvent("theme", { outcome: "rate-limited" });
    return failWith(THEME_MESSAGES, "rate-limited", { "Retry-After": String(limited.retryAfterSec) });
  }

  const r = parsed.value;
  let raw: unknown;
  try {
    raw = await generateJson(buildThemeMessages(r), THEME_JSON_SCHEMA, { maxTokens: 400, temperature: 0.3 });
  } catch (e) {
    const { code, cfCode } = upstreamCode(e);
    logEvent("theme", { outcome: code, cfCode, ms: Date.now() - started, admin });
    // The model answering with something that isn't our JSON counts as "didn't understand".
    return failWith(THEME_MESSAGES, code === "bad-output" ? "not-understood" : code);
  }

  const reply = parseThemeReply(raw, r.current);
  const ms = Date.now() - started;
  if (!reply.ok) {
    logEvent("theme", { outcome: reply.error, ms, admin });
    return failWith(THEME_MESSAGES, reply.error);
  }

  logEvent("theme", { outcome: "ok", changed: reply.changedKeys, textAdjusted: reply.textAdjusted, ms, admin });
  return Response.json(
    { theme: reply.theme, summary: reply.summary },
    { headers: { "Cache-Control": "no-store" } },
  );
}
