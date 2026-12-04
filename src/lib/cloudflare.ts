/**
 * Cloudflare Workers AI REST client (server only).
 *
 * Image — docs checked 2026-12-02: model @cf/black-forest-labs/flux-1-schnell, input { prompt (≤2048), steps (≤8,
 * default 4) }, output { image: base64 JPEG }. Daily free allocation exhausted → HTTP 429, error code 3036.
 *
 * Text — docs checked 2026-12-03: JSON mode via `response_format: { type: "json_schema", json_schema }`, supported by
 * @cf/meta/llama-3.3-70b-instruct-fp8-fast and @cf/meta/llama-3.1-8b-instruct among others. No streaming in JSON mode.
 * When the model can't meet the schema Cloudflare returns an error "JSON Mode couldn't be met" (no documented code).
 * The docs don't say whether result.response is a string or an already-parsed object in JSON mode, so both are handled.
 * max_tokens defaults to 256.
 */

export const FLUX_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const DEFAULT_TEXT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

/** Text model in use. Override with TEXT_MODEL to compare models without a code change. */
export function textModel(): string {
  return process.env.TEXT_MODEL?.trim() || DEFAULT_TEXT_MODEL;
}

/** bad-output: the model answered, but not with the JSON we asked for. */
export type AiErrorCode = "quota" | "busy" | "timeout" | "failed" | "config" | "bad-output";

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
  result?: { image?: string; response?: unknown };
  errors?: { code?: number; message?: string }[];
};

function stepsFromEnv(): number {
  const n = Number.parseInt(process.env.FLUX_STEPS ?? "", 10);
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : 4;
}

async function post(model: string, input: unknown, timeoutMs: number): Promise<Response> {
  const account = process.env.CF_ACCOUNT_ID;
  const token = process.env.CF_API_TOKEN;
  if (!account || !token) throw new AiError("config");

  try {
    return await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new AiError("timeout");
    throw new AiError("failed");
  }
}

async function readEnvelope(res: Response): Promise<CfEnvelope> {
  let body: CfEnvelope | undefined;
  try {
    body = (await res.json()) as CfEnvelope;
  } catch {
    body = undefined;
  }

  const err = body?.errors?.[0];
  const cfCode = err?.code;
  if (!res.ok || body?.success === false || !body) {
    if (cfCode === 3036) throw new AiError("quota", cfCode);
    if (cfCode === 3040 || res.status === 429) throw new AiError("busy", cfCode);
    if (/json mode/i.test(err?.message ?? "")) throw new AiError("bad-output", cfCode);
    throw new AiError("failed", cfCode ?? res.status);
  }
  return body;
}

export async function generateImage(
  prompt: string,
  { timeoutMs = 30_000 }: { timeoutMs?: number } = {},
): Promise<{ base64: string; mime: string }> {
  const res = await post(FLUX_MODEL, { prompt, steps: stepsFromEnv() }, timeoutMs);

  // Defensive: some models answer with raw image bytes instead of JSON.
  const type = res.headers.get("content-type") ?? "";
  if (res.ok && type.startsWith("image/")) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { base64: buf.toString("base64"), mime: type.split(";")[0] };
  }

  const body = await readEnvelope(res);
  const image = body.result?.image;
  if (!image) throw new AiError("failed");
  return { base64: image, mime: sniffMime(image) };
}

function sniffMime(base64: string): string {
  if (base64.startsWith("iVBOR")) return "image/png";
  if (base64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}

export type ChatMessage = { role: "system" | "user"; content: string };

/**
 * @deprecated 2026-12-04: the text tools now use Claude (see claude.ts). Kept so TEXT_MODEL comparisons stay possible.
 *
 * Runs the text model in JSON mode and returns the parsed object (not yet validated — callers validate with zod).
 * Throws AiError("bad-output") if the answer isn't a JSON object.
 */
export async function generateJson(
  messages: ChatMessage[],
  jsonSchema: Record<string, unknown>,
  { maxTokens = 400, temperature, timeoutMs = 30_000 }: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {},
): Promise<unknown> {
  const res = await post(
    textModel(),
    {
      messages,
      response_format: { type: "json_schema", json_schema: jsonSchema },
      max_tokens: maxTokens,
      ...(temperature === undefined ? {} : { temperature }),
    },
    timeoutMs,
  );
  const body = await readEnvelope(res);
  const out = body.result?.response;

  if (out && typeof out === "object") return out;
  if (typeof out === "string") {
    const text = out.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // fall through
    }
  }
  throw new AiError("bad-output");
}
