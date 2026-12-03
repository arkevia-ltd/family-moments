import { isAdmin } from "@/lib/admin";
import { AiError, generateImage } from "@/lib/cloudflare";
import { DRAW_MESSAGES, type DrawErrorCode } from "@/lib/draw-messages";
import { buildDrawPrompt, parseDrawRequest } from "@/lib/draw-request";
import { clientIp, getDrawLimiter } from "@/lib/rate-limit";

// Cloudflare call times out at 30 s; leave headroom for the function itself.
export const maxDuration = 45;

const STATUS: Record<DrawErrorCode, number> = {
  invalid: 400,
  empty: 400,
  "too-long": 400,
  "rate-limited": 429,
  "daily-limit": 429,
  quota: 429,
  busy: 503,
  timeout: 504,
  failed: 502,
  network: 502,
};

function fail(code: DrawErrorCode, headers?: HeadersInit) {
  return Response.json({ error: code, message: DRAW_MESSAGES[code] }, { status: STATUS[code], headers });
}

/** Logs outcome and timing only. Never log what families typed. */
function log(entry: Record<string, unknown>) {
  console.log(JSON.stringify({ route: "draw", ...entry }));
}

export async function POST(req: Request) {
  const started = Date.now();
  const admin = isAdmin(req);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("invalid");
  }

  const parsed = parseDrawRequest(body);
  if (!parsed.ok) {
    log({ outcome: parsed.error, admin });
    return fail(parsed.error);
  }

  if (!admin) {
    const limit = getDrawLimiter().take(clientIp(req));
    if (!limit.ok) {
      log({ outcome: limit.reason });
      return limit.reason === "rate-limited"
        ? fail("rate-limited", { "Retry-After": String(limit.retryAfterSec) })
        : fail("daily-limit");
    }
  }

  const r = parsed.value;
  try {
    const image = await generateImage(buildDrawPrompt(r));
    log({ outcome: "ok", style: r.style.id, redraw: r.fixes.length, ms: Date.now() - started, admin });
    return Response.json(image, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError("failed");
    log({ outcome: err.code, cfCode: err.cfCode, style: r.style.id, ms: Date.now() - started, admin });
    return fail(err.code === "config" || err.code === "bad-output" ? "failed" : err.code);
  }
}
