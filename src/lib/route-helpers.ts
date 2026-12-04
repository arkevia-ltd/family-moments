// Shared bits for the text-tool API routes (/api/story, /api/theme).

import { isAdmin } from "@/lib/admin";
import { AiError } from "@/lib/cloudflare";
import { takeRequest, type Tool } from "@/lib/rate-limit";
import { ERROR_STATUS, type ThemeErrorCode } from "@/lib/tool-messages";

/** Logs outcome and timing only. Never pass anything families typed or the AI wrote. */
export function logEvent(route: Tool, entry: Record<string, unknown>) {
  console.log(JSON.stringify({ route, ...entry }));
}

export function failWith<C extends ThemeErrorCode>(messages: Record<C, string>, code: C, headers?: HeadersInit) {
  return Response.json({ error: code, message: messages[code] }, { status: ERROR_STATUS[code], headers });
}

/** Per-IP limit unless the request carries the admin key. Returns null when the request may go ahead. */
export function checkLimit(
  req: Request,
  tool: Tool,
  admin = isAdmin(req),
): { retryAfterSec: number; by?: "device" | "ip" } | null {
  if (admin) return null;
  const limit = takeRequest(req, tool);
  if (limit.ok) return null;
  return { retryAfterSec: limit.reason === "rate-limited" ? limit.retryAfterSec : 60, by: limit.by };
}

export type UpstreamCode = "quota" | "busy" | "timeout" | "failed";

/** Maps a thrown error to a family-facing code. Missing config shows as a plain failure. */
export function upstreamCode(e: unknown): { code: UpstreamCode | "bad-output"; cfCode?: number } {
  const err = e instanceof AiError ? e : new AiError("failed");
  const code = err.code === "config" ? "failed" : err.code;
  return { code, cfCode: err.cfCode };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
