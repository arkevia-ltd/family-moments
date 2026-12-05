// Browser-side POST helper for the text tools. Turns every failure into a friendly code + message.

import { deviceHeaders } from "@/lib/device-id";

const CLIENT_TIMEOUT_MS = 45_000;

export type ToolResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

export async function postTool<T>(
  url: string,
  body: unknown,
  { adminKey, messages }: { adminKey: string | null; messages: { timeout: string; network: string; failed: string } },
): Promise<ToolResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...deviceHeaders(), ...(adminKey ? { "x-admin-key": adminKey } : {}) },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.error) {
      return { ok: false, code: data?.error ?? "failed", message: data?.message ?? messages.failed };
    }
    return { ok: true, data: data as T };
  } catch (e) {
    const timedOut = (e as Error)?.name === "AbortError";
    return { ok: false, code: timedOut ? "timeout" : "network", message: timedOut ? messages.timeout : messages.network };
  } finally {
    clearTimeout(timer);
  }
}

/** Codes where pressing "Try again" with the same words makes sense. */
export function canRetry(code: string): boolean {
  return !["empty", "too-long", "invalid", "not-understood", "needs-feature", "title-too-long"].includes(code);
}
