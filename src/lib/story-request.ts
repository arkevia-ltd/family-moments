// /api/story: input validation, prompt, and reading the AI's answer. Server only.

import { z } from "zod";
import type { ChatMessage } from "@/lib/cloudflare";
import { MAX_FIELD_CHARS } from "@/lib/draw-config";

export function parseStoryRequest(
  body: unknown,
): { ok: true; value: { telling: string } } | { ok: false; error: "invalid" | "empty" | "too-long" } {
  const input = z.object({ telling: z.string() }).safeParse(body);
  if (!input.success) return { ok: false, error: "invalid" };
  const telling = input.data.telling.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!telling) return { ok: false, error: "empty" };
  if (telling.length > MAX_FIELD_CHARS) return { ok: false, error: "too-long" };
  return { ok: true, value: { telling } };
}

const SYSTEM_PROMPT = `You turn a family's memory into a very short story for a children's picture book. A parent has typed what their child said.

Rules:
- Write exactly 5 sentences.
- Use only the facts in what they told you. Do not invent names, places, people, animals or events.
- Simple, warm English for children aged 8 to 14. UK spelling (colour, favourite, mum).
- Add a short title, at most 6 words.

Reply with JSON only: {"title": "...", "story": "..."}`;

export function buildStoryMessages(telling: string): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `What happened:\n"""${telling}"""` },
  ];
}

export const STORY_JSON_SCHEMA = {
  type: "object",
  properties: { title: { type: "string" }, story: { type: "string" } },
  required: ["title", "story"],
  additionalProperties: false,
} as const;

const ReplySchema = z.object({
  title: z.string().trim().min(1).max(120),
  story: z.string().trim().min(1).max(2000),
});

/**
 * Takes the AI's story as it is. Not fixing made-up details or a wrong sentence count is deliberate:
 * spotting those is what families practise on /write.
 */
export function parseStoryReply(raw: unknown): { title: string; story: string } | null {
  const r = ReplySchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Rough sentence count, for logs and the eval script only. */
export function countSentences(text: string): number {
  return text.split(/(?<=[.!?])["”’)]*\s+/).filter((s) => /\w/.test(s)).length;
}
