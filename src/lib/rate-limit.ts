/**
 * In-memory rate limiting. Good enough for a ~5-family workshop.
 *
 * Caveat: on Vercel each serverless instance has its own memory, and a cold start resets it.
 * The per-day cap is therefore approximate; Cloudflare's own daily quota error is the real backstop.
 *
 * The day rolls over at 00:00 UTC to match Cloudflare's free-allocation reset (13:00 NZDT).
 *
 * Two layers (2026-12-04):
 * - Per device: each browser tab sends a random id (sessionStorage, see device-id.ts) in x-device-id.
 *   10 requests a minute across all three tools, so one keen child can't use up a shared Wi-Fi's allowance.
 *   A new tab or private window gets a new id; that's accepted.
 * - Per IP (60/min per tool) and the daily drawing cap, as before. Families usually share one IP at the venue.
 * Requests without a (valid) device id only get the per-IP layer.
 */

export type LimitResult =
  | { ok: true }
  | { ok: false; reason: "rate-limited"; retryAfterSec: number }
  | { ok: false; reason: "daily-limit" };

export type LimiterOptions = {
  perIpPerMinute: number;
  perDay: number;
  now?: () => number;
};

const WINDOW_MS = 60_000;

export function createLimiter({ perIpPerMinute, perDay, now = Date.now }: LimiterOptions) {
  const hits = new Map<string, number[]>();
  let day = "";
  let dayCount = 0;

  function utcDay(t: number) {
    return new Date(t).toISOString().slice(0, 10);
  }

  return {
    /** Checks the limits and, if allowed, records the request. */
    take(ip: string): LimitResult {
      const t = now();

      const today = utcDay(t);
      if (today !== day) {
        day = today;
        dayCount = 0;
      }
      if (dayCount >= perDay) return { ok: false, reason: "daily-limit" };

      const recent = (hits.get(ip) ?? []).filter((h) => t - h < WINDOW_MS);
      if (recent.length >= perIpPerMinute) {
        hits.set(ip, recent);
        const retryAfterSec = Math.max(1, Math.ceil((recent[0] + WINDOW_MS - t) / 1000));
        return { ok: false, reason: "rate-limited", retryAfterSec };
      }

      recent.push(t);
      hits.set(ip, recent);
      dayCount += 1;

      // Keep the map small: drop IPs with no recent hits.
      if (hits.size > 1000) {
        for (const [k, v] of hits) if (v.every((h) => t - h >= WINDOW_MS)) hits.delete(k);
      }
      return { ok: true };
    },
    usedToday: () => dayCount,
  };
}

function intFromEnv(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

type Limiter = ReturnType<typeof createLimiter>;
export type Tool = "draw" | "story" | "theme";

const limiters = new Map<Tool, Limiter>();

/**
 * One limiter per tool. Drawing has a daily cap (Cloudflare allocation); the text tools (Claude) only have the
 * per-IP limit.
 */
export function getLimiter(tool: Tool): Limiter {
  let l = limiters.get(tool);
  if (!l) {
    l =
      tool === "draw"
        ? createLimiter({
            perIpPerMinute: intFromEnv("DRAW_PER_IP_PER_MINUTE", 60),
            perDay: intFromEnv("DAILY_DRAW_LIMIT", 150),
          })
        : createLimiter({ perIpPerMinute: intFromEnv("TEXT_PER_IP_PER_MINUTE", 60), perDay: Infinity });
    limiters.set(tool, l);
  }
  return l;
}

export function getDrawLimiter() {
  return getLimiter("draw");
}

export const DEVICE_HEADER = "x-device-id";
const DEVICE_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

/** The browser tab's random id, or null if missing or malformed. Never log it. */
export function deviceId(req: Request): string | null {
  const id = req.headers.get(DEVICE_HEADER)?.trim() ?? "";
  return DEVICE_ID_RE.test(id) ? id : null;
}

let deviceLimiter: Limiter | null = null;

function getDeviceLimiter(): Limiter {
  deviceLimiter ??= createLimiter({ perIpPerMinute: intFromEnv("DEVICE_PER_MINUTE", 10), perDay: Infinity });
  return deviceLimiter;
}

/**
 * Checks the per-device limit (shared by all tools), then the tool's per-IP and daily limits.
 * `by` says which layer said no, for logs only.
 */
export function takeRequest(req: Request, tool: Tool): LimitResult & { by?: "device" | "ip" } {
  const id = deviceId(req);
  if (id) {
    const d = getDeviceLimiter().take(id);
    if (!d.ok) return { ...d, by: "device" };
  }
  const r = getLimiter(tool).take(clientIp(req));
  return r.ok ? r : { ...r, by: "ip" };
}

/** Resets all shared limiters. Tests only. */
export function resetDrawLimiterForTests() {
  limiters.clear();
  deviceLimiter = null;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}
