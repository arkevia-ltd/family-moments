// Cover theme for /change. Shared by the page (rendering) and /api/theme (validation).
// The fields and their allowed values are fixed by the handoff spec (section 3, /api/theme).

import { z } from "zod";

export const FONTS = ["plain", "handwritten", "rounded", "storybook"] as const;
export const LAYOUTS = ["simple", "big-picture", "frame", "polaroid"] as const;
export const BORDERS = ["none", "stars", "leaves", "waves", "hearts"] as const;

/** Preset stickers. `hint` tells the AI what each one is for. */
export const STICKERS = [
  { id: "star", emoji: "⭐", hint: "star" },
  { id: "heart", emoji: "❤️", hint: "love, family" },
  { id: "rainbow", emoji: "🌈", hint: "rainbow, colourful" },
  { id: "sun", emoji: "☀️", hint: "sunny, summer" },
  { id: "moon", emoji: "🌙", hint: "night, bedtime" },
  { id: "planet", emoji: "🪐", hint: "space, planets" },
  { id: "rocket", emoji: "🚀", hint: "space, adventure" },
  { id: "dinosaur", emoji: "🦕", hint: "dinosaurs" },
  { id: "cat", emoji: "🐱", hint: "cat" },
  { id: "dog", emoji: "🐶", hint: "dog" },
  { id: "tiger", emoji: "🐯", hint: "tiger, jungle" },
  { id: "fish", emoji: "🐠", hint: "fish, ocean, sea" },
  { id: "flower", emoji: "🌸", hint: "flowers, spring, pretty" },
  { id: "tree", emoji: "🌳", hint: "trees, forest, jungle, nature" },
  { id: "snowflake", emoji: "❄️", hint: "snow, winter" },
  { id: "christmas-tree", emoji: "🎄", hint: "Christmas" },
  { id: "gift", emoji: "🎁", hint: "presents, birthday, Christmas" },
  { id: "balloon", emoji: "🎈", hint: "party, birthday" },
  { id: "crown", emoji: "👑", hint: "royal, princess, king" },
  { id: "sparkles", emoji: "✨", hint: "sparkly, magic, shiny" },
] as const;

export const STICKER_IDS = STICKERS.map((s) => s.id) as [string, ...string[]];
export const MAX_STICKERS = 3;
export const MAX_TITLE_CHARS = 40;

const hex = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((s) => s.toUpperCase());

/** Strict: any unknown key or out-of-range value makes the whole theme invalid. */
export const ThemeSchema = z.strictObject({
  bookTitle: z.string().trim().min(1).max(MAX_TITLE_CHARS),
  colors: z.strictObject({ background: hex, accent: hex, text: hex }),
  font: z.enum(FONTS),
  coverLayout: z.enum(LAYOUTS),
  border: z.enum(BORDERS),
  stickers: z
    .array(z.enum(STICKER_IDS))
    .max(MAX_STICKERS)
    .refine((a) => new Set(a).size === a.length, "duplicate sticker"),
});

export type Theme = z.infer<typeof ThemeSchema>;

/** Grey, plain starting cover. */
export const DEFAULT_THEME: Theme = {
  bookTitle: "Our Family Book",
  colors: { background: "#F5F5F5", accent: "#999999", text: "#333333" },
  font: "plain",
  coverLayout: "simple",
  border: "none",
  stickers: [],
};

// ---------- Contrast (WCAG 2) ----------

function luminance(hexColour: string): number {
  const n = Number.parseInt(hexColour.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const MIN_CONTRAST = 4.5;
const DARK_TEXT = "#1C1A17";
const LIGHT_TEXT = "#FFFFFF";

/** If the title would be hard to read, swap the text colour for dark or light, whichever reads better. */
export function ensureReadable(theme: Theme): { theme: Theme; textAdjusted: boolean } {
  const bg = theme.colors.background;
  if (contrastRatio(theme.colors.text, bg) >= MIN_CONTRAST) return { theme, textAdjusted: false };
  const text = contrastRatio(DARK_TEXT, bg) >= contrastRatio(LIGHT_TEXT, bg) ? DARK_TEXT : LIGHT_TEXT;
  return { theme: { ...theme, colors: { ...theme.colors, text } }, textAdjusted: true };
}
