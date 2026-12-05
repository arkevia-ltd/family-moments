// /api/theme: input validation, prompt, and checking what the AI sent back. Server only.

import { z } from "zod";
import type { ChatMessage } from "@/lib/cloudflare";
import { MAX_FIELD_CHARS, MAX_TOTAL_CHARS } from "@/lib/draw-config";
import {
  BORDERS,
  DEFAULT_THEME,
  ensureReadable,
  FONTS,
  LAYOUTS,
  MAX_STICKERS,
  MAX_TITLE_CHARS,
  STICKER_IDS,
  STICKERS,
  ThemeSchema,
  type Theme,
} from "@/lib/theme";

export type ThemeRequest = { request: string; current: Theme };

const InputSchema = z.object({ request: z.string(), current: z.unknown() });

export function parseThemeRequest(
  body: unknown,
): { ok: true; value: ThemeRequest } | { ok: false; error: "invalid" | "empty" | "too-long" } {
  const input = InputSchema.safeParse(body);
  if (!input.success) return { ok: false, error: "invalid" };
  const current = ThemeSchema.safeParse(input.data.current);
  if (!current.success) return { ok: false, error: "invalid" };

  const request = input.data.request.replace(/\s+/g, " ").trim();
  if (!request) return { ok: false, error: "empty" };
  if (request.length > MAX_FIELD_CHARS) return { ok: false, error: "too-long" };
  if (request.length + current.data.bookTitle.length > MAX_TOTAL_CHARS) return { ok: false, error: "too-long" };
  return { ok: true, value: { request, current: current.data } };
}

const SYSTEM_PROMPT = `You restyle the cover of a children's family memory book. Children aged 8 to 14 type short requests.

You can only change these settings:
- bookTitle: the title text, at most ${MAX_TITLE_CHARS} characters. Only change it when the request asks for a new title or name.
- colors.background, colors.accent, colors.text: hex colours like "#1A2B3C". The accent colour is used for the border, frame and picture. The text colour must be easy to read on the background.
- font: ${FONTS.map((f) => `"${f}"`).join(" | ")}. "handwritten" looks hand-drawn; "rounded" is big, bubbly, fun letters; "storybook" is a classic fairy-tale serif.
- coverLayout: "simple" (just the title) | "big-picture" (a big picture above the title) | "frame" (the title inside a frame) | "polaroid" (an instant-photo style picture).
- border: ${BORDERS.map((b) => `"${b}"`).join(" | ")}.
- stickers: up to ${MAX_STICKERS} of these ids: ${STICKERS.map((s) => `${s.id} (${s.hint})`).join(", ")}.

Rules:
1. Start from the current settings. Change only what the request is about and keep everything else the same.
2. Match ideas loosely with what you have. For example, outer space: dark blue background, stars border, planet and rocket stickers. If something can't be drawn exactly (a film, a video game's look), pick the closest colours, font, border and stickers.
3. "Boring", "plain", "normal" or "start again" means going back to these default settings: ${JSON.stringify(DEFAULT_THEME)}.
4. If the request asks for something these settings can't do (add a game, animation, moving things, sound or music, more pages, uploading photos, links), set status to "needs-feature" and return the current settings unchanged. Asking for the cover to LOOK like a game is fine; asking to ADD a game is not.
5. If you can't understand the request (random letters, or nothing to do with the cover), set status to "not-understood" and return the current settings unchanged.
6. Otherwise set status to "changed".
7. summary: one short, friendly sentence for a child saying what you changed, under 15 words, UK spelling (colour, favourite).

Reply with JSON only, in this shape: {"status": "...", "theme": {...all settings...}, "summary": "..."}`;

export function buildThemeMessages(r: ThemeRequest): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `Current settings: ${JSON.stringify(r.current)}\nRequest: """${r.request}"""` },
  ];
}

// Claude structured outputs: every object needs additionalProperties: false, and length / pattern / count limits
// are not supported in the schema. Those rules are enforced by ThemeSchema (zod) after the reply arrives.
const hexSchema = { type: "string", description: "Hex colour like #1A2B3C" };

export const THEME_JSON_SCHEMA = {
  type: "object",
  properties: {
    status: { type: "string", enum: ["changed", "needs-feature", "not-understood"] },
    theme: {
      type: "object",
      properties: {
        bookTitle: { type: "string", description: `At most ${MAX_TITLE_CHARS} characters` },
        colors: {
          type: "object",
          properties: { background: hexSchema, accent: hexSchema, text: hexSchema },
          required: ["background", "accent", "text"],
          additionalProperties: false,
        },
        font: { type: "string", enum: [...FONTS] },
        coverLayout: { type: "string", enum: [...LAYOUTS] },
        border: { type: "string", enum: [...BORDERS] },
        stickers: { type: "array", items: { type: "string", enum: STICKER_IDS }, description: `At most ${MAX_STICKERS}, no repeats` },
      },
      required: ["bookTitle", "colors", "font", "coverLayout", "border", "stickers"],
      additionalProperties: false,
    },
    summary: { type: "string" },
  },
  required: ["status", "theme", "summary"],
  additionalProperties: false,
} as const;

export type ThemeReply =
  | { ok: true; theme: Theme; summary: string; textAdjusted: boolean; changedKeys: string[] }
  | { ok: false; error: "not-understood" | "needs-feature" | "title-too-long" };

const ReplySchema = z.object({ status: z.string(), theme: z.unknown(), summary: z.unknown() });

/**
 * Checks the AI's answer strictly. Anything that doesn't fit becomes "not-understood".
 * The only fix-up is the readability rule (spec: swap the text colour if contrast is too low).
 */
export function parseThemeReply(raw: unknown, current: Theme): ThemeReply {
  const reply = ReplySchema.safeParse(raw);
  if (!reply.success) return { ok: false, error: "not-understood" };
  if (reply.data.status === "needs-feature") return { ok: false, error: "needs-feature" };
  if (reply.data.status !== "changed") return { ok: false, error: "not-understood" };

  const theme = ThemeSchema.safeParse(reply.data.theme);
  const summary = typeof reply.data.summary === "string" ? reply.data.summary.trim() : "";
  if (!theme.success) {
    // AI understood but chose a title that won't fit (the schema sent to Claude can't enforce length).
    // Say so plainly instead of "didn't understand"; the title is not shortened for them.
    const t = reply.data.theme as { bookTitle?: unknown } | null;
    const title = t && typeof t === "object" && typeof t.bookTitle === "string" ? t.bookTitle.trim() : "";
    const fitsOtherwise =
      title.length > MAX_TITLE_CHARS && ThemeSchema.safeParse({ ...t, bookTitle: title.slice(0, MAX_TITLE_CHARS) }).success;
    return { ok: false, error: fitsOtherwise ? "title-too-long" : "not-understood" };
  }
  if (!summary || summary.length > 200) return { ok: false, error: "not-understood" };

  const { theme: readable, textAdjusted } = ensureReadable(theme.data);
  const changedKeys = (Object.keys(readable) as (keyof Theme)[]).filter(
    (k) => JSON.stringify(readable[k]) !== JSON.stringify(current[k]),
  );
  return { ok: true, theme: readable, summary, textAdjusted, changedKeys };
}
