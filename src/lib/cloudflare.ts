/**
 * Cloudflare Workers AI REST client (server only).
 * Docs checked 2026-12-02: model @cf/black-forest-labs/flux-1-schnell, input { prompt (≤2048), steps (≤8, default 4) },
 * output { image: base64 JPEG }. Daily free allocation exhausted → HTTP 429, error code 3036.
 */

export const FLUX_MODEL = "@cf/black-forest-labs/flux-1-schnell";

export type AiErrorCode = "quota" | "busy" | "timeout" | "failed" | "config";

export class AiError extends Error {
  constructor(
    public code: AiErrorCode,
    public cfCode?: number,
  ) {
    super(code);
  }
}

type CfEnvelope = {
  success?: boolean;
  result?: { image?: string };
  errors?: { code?: number; message?: string }[];
};

function stepsFromEnv(): number {
  const n = Number.parseInt(process.env.FLUX_STEPS ?? "", 10);
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : 4;
}

export async function generateImage(
  prompt: string,
  { timeoutMs = 30_000 }: { timeoutMs?: number } = {},
): Promise<{ base64: string; mime: string }> {
  const account = process.env.CF_ACCOUNT_ID;
  const token = process.env.CF_API_TOKEN;
  if (!account || !token) throw new AiError("config");

  let res: Response;
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${FLUX_MODEL}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, steps: stepsFromEnv() }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new AiError("timeout");
    throw new AiError("failed");
  }

  const type = res.headers.get("content-type") ?? "";

  // Defensive: some models answer with raw image bytes instead of JSON.
  if (res.ok && type.startsWith("image/")) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { base64: buf.toString("base64"), mime: type.split(";")[0] };
  }

  let body: CfEnvelope | undefined;
  try {
    body = (await res.json()) as CfEnvelope;
  } catch {
    body = undefined;
  }

  const cfCode = body?.errors?.[0]?.code;
  if (!res.ok || body?.success === false) {
    if (cfCode === 3036) throw new AiError("quota", cfCode);
    if (cfCode === 3040 || res.status === 429) throw new AiError("busy", cfCode);
    throw new AiError("failed", cfCode ?? res.status);
  }

  const image = body?.result?.image;
  if (!image) throw new AiError("failed");
  return { base64: image, mime: sniffMime(image) };
}

function sniffMime(base64: string): string {
  if (base64.startsWith("iVBOR")) return "image/png";
  if (base64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}
