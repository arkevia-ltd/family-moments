import { z } from "zod";
import { DRAW_FIELDS, MAX_FIELD_CHARS, MAX_REDRAWS, MAX_TOTAL_CHARS, type DrawFieldKey } from "./draw-config";
import { findStyle, type DrawStyle } from "./draw-styles";

const optionalText = z.string().optional().default("");

const rawSchema = z.object({
  who: optionalText,
  where: optionalText,
  what: optionalText,
  feel: optionalText,
  detail: optionalText,
  style: z.string(),
  // Every "what went wrong" note so far, oldest first. Cumulative so earlier fixes are not lost.
  fixes: z.array(z.string()).optional().default([]),
});

export type DrawRequest = Record<DrawFieldKey, string> & {
  style: DrawStyle;
  fixes: string[];
};

export type DrawRequestError = "invalid" | "empty" | "too-long";

/** Collapse whitespace and newlines so input cannot break the prompt layout. */
function clean(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function parseDrawRequest(
  body: unknown,
): { ok: true; value: DrawRequest } | { ok: false; error: DrawRequestError } {
  const parsed = rawSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const style = findStyle(parsed.data.style);
  if (!style) return { ok: false, error: "invalid" };

  const fields = Object.fromEntries(
    DRAW_FIELDS.map(({ key }) => [key, clean(parsed.data[key])]),
  ) as Record<DrawFieldKey, string>;
  const fixes = parsed.data.fixes.map(clean).filter(Boolean);

  if (fixes.length > MAX_REDRAWS) return { ok: false, error: "invalid" };

  const all = [...Object.values(fields), ...fixes];
  if (all.some((s) => s.length > MAX_FIELD_CHARS)) return { ok: false, error: "too-long" };
  if (all.reduce((n, s) => n + s.length, 0) > MAX_TOTAL_CHARS) return { ok: false, error: "too-long" };
  if (Object.values(fields).every((s) => s === "")) return { ok: false, error: "empty" };

  return { ok: true, value: { ...fields, style, fixes } };
}

/** Strip trailing sentence punctuation so the template does not produce "..". */
function bare(s: string): string {
  return s.replace(/[\s.,;:!?]+$/, "");
}

/**
 * Server-side prompt template. Families never see or edit this.
 * Empty fields are skipped, so "a dog" alone still makes a clean prompt.
 */
export function buildDrawPrompt(r: DrawRequest): string {
  const who = bare(r.who);
  const where = bare(r.where);
  const what = bare(r.what);
  const feel = bare(r.feel);
  const detail = bare(r.detail);

  const scene = [who, where && `at ${where}`, what].filter(Boolean).join(", ");
  const lines = [
    `Children's picture-book illustration, ${r.style.description}.`,
    [scene && `${scene}.`, feel && `Mood: ${feel}.`, detail && `Detail: ${detail}.`]
      .filter(Boolean)
      .join(" "),
    r.fixes.length > 0 ? `Make sure: ${r.fixes.map(bare).join("; ")}.` : "",
    "Friendly cartoon characters, no text or letters in the image, safe for children, warm and gentle colours.",
  ];
  return lines.filter(Boolean).join("\n");
}
