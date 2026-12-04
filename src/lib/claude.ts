/**
 * Claude API client for the text tools (/api/story, /api/theme). Server only.
 *
 * Pictures stay on Cloudflare (see cloudflare.ts): Claude does not make images.
 *
 * - Model: CLAUDE_TEXT_MODEL, default claude-opus-5-5. Thinking is always on for that model; CLAUDE_TEXT_EFFORT (default "low")
 *   keeps replies quick. Switch to claude-haiku-5-5 with the env var if it is too slow (target ≤ 10 s).
 * - Structured outputs (`output_config.format`) make the reply valid JSON for the schema. Callers still validate with
 *   zod, because the schema can't express every rule (lengths, hex colours).
 * - No automatic retries (maxRetries 0): a failure goes straight back to the family's "Try again" button,
 *   and the 30-second limit stays a real limit.
 */

import Anthropic from "@anthropic-ai/sdk";
import { AiError, type ChatMessage } from "@/lib/cloudflare";

export const DEFAULT_CLAUDE_TEXT_MODEL = "claude-opus-5-5";

type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: readonly Effort[] = ["low", "medium", "high", "xhigh", "max"];

export function claudeModel(): string {
  return process.env.CLAUDE_TEXT_MODEL?.trim() || DEFAULT_CLAUDE_TEXT_MODEL;
}

function claudeEffort(): Effort {
  const e = process.env.CLAUDE_TEXT_EFFORT?.trim() as Effort | undefined;
  return e && EFFORTS.includes(e) ? e : "low";
}

/** Maps an SDK error to our codes. Exported for tests. */
export function mapClaudeError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.APIConnectionTimeoutError) return new AiError("timeout");
  if (e instanceof Anthropic.RateLimitError) return new AiError("busy", 429);
  if (e instanceof Anthropic.APIError) {
    const status = e.status;
    // 529 = overloaded. Out of credit comes back as a 400 whose message mentions the credit balance.
    if (status === 529) return new AiError("busy", 529);
    if (status === 400 && /credit balance/i.test(e.message)) return new AiError("quota", 400);
    if (status === 401 || status === 403) return new AiError("config", status);
    return new AiError("failed", typeof status === "number" ? status : undefined);
  }
  return new AiError("failed");
}

/**
 * Asks Claude for a JSON object matching `schema` and returns it parsed (not yet validated).
 * Throws AiError("bad-output") when the reply isn't usable JSON (refusal, cut off, or unparseable).
 */
export async function generateClaudeJson(
  messages: ChatMessage[],
  schema: Record<string, unknown>,
  { maxTokens = 4000, timeoutMs = 30_000 }: { maxTokens?: number; timeoutMs?: number } = {},
): Promise<unknown> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new AiError("config");

  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const user = messages.filter((m) => m.role === "user").map((m) => m.content).join("\n\n");

  // Built per call so it picks up the current fetch (tests stub it) and env.
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: timeoutMs });

  let res: Anthropic.Message;
  try {
    res = await client.messages.create({
      model: claudeModel(),
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages: [{ role: "user", content: user }],
      output_config: { effort: claudeEffort(), format: { type: "json_schema", schema } },
    });
  } catch (e) {
    throw mapClaudeError(e);
  }

  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") throw new AiError("bad-output");

  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object") return parsed;
  } catch {
    // fall through
  }
  throw new AiError("bad-output");
}
