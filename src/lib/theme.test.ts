import { describe, expect, it } from "vitest";
import { contrastRatio, DEFAULT_THEME, ensureReadable, MIN_CONTRAST, ThemeSchema } from "./theme";
import { parseThemeReply, parseThemeRequest } from "./theme-request";

const space = {
  bookTitle: "Our Space Book",
  colors: { background: "#0b1d3a", accent: "#ffd166", text: "#ffffff" },
  font: "rounded",
  coverLayout: "big-picture",
  border: "stars",
  stickers: ["planet", "rocket"],
};

describe("ThemeSchema", () => {
  it("accepts the default and a full valid theme (hex upper-cased)", () => {
    expect(ThemeSchema.parse(DEFAULT_THEME)).toEqual(DEFAULT_THEME);
    expect(ThemeSchema.parse(space).colors.background).toBe("#0B1D3A");
  });

  it.each([
    ["bad hex", { ...space, colors: { ...space.colors, accent: "gold" } }],
    ["short hex", { ...space, colors: { ...space.colors, accent: "#fff" } }],
    ["unknown font", { ...space, font: "comic-sans" }],
    ["unknown layout", { ...space, coverLayout: "poster" }],
    ["unknown border", { ...space, border: "lasers" }],
    ["unknown sticker", { ...space, stickers: ["unicorn"] }],
    ["too many stickers", { ...space, stickers: ["star", "heart", "sun", "moon"] }],
    ["duplicate stickers", { ...space, stickers: ["star", "star"] }],
    ["title too long", { ...space, bookTitle: "x".repeat(41) }],
    ["empty title", { ...space, bookTitle: "  " }],
    ["extra key", { ...space, animation: "spin" }],
    ["missing key", { ...space, border: undefined }],
  ])("rejects %s", (_, theme) => {
    expect(ThemeSchema.safeParse(theme).success).toBe(false);
  });
});

describe("ensureReadable", () => {
  it("leaves readable colours alone", () => {
    const { theme, textAdjusted } = ensureReadable(DEFAULT_THEME);
    expect(textAdjusted).toBe(false);
    expect(theme).toEqual(DEFAULT_THEME);
  });

  it("swaps unreadable text to light on dark backgrounds and dark on light ones", () => {
    const dark = ensureReadable({ ...DEFAULT_THEME, colors: { background: "#0B1D3A", accent: "#999999", text: "#1A1A40" } });
    expect(dark.textAdjusted).toBe(true);
    expect(dark.theme.colors.text).toBe("#FFFFFF");

    const pink = ensureReadable({ ...DEFAULT_THEME, colors: { background: "#FFC0E0", accent: "#999999", text: "#FFFFFF" } });
    expect(pink.theme.colors.text).toBe("#1C1A17");
    expect(contrastRatio(pink.theme.colors.text, "#FFC0E0")).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });
});

describe("parseThemeRequest", () => {
  it("accepts a request with the current theme", () => {
    const r = parseThemeRequest({ request: "  make it   pink ", current: DEFAULT_THEME });
    expect(r).toEqual({ ok: true, value: { request: "make it pink", current: DEFAULT_THEME } });
  });

  it("rejects empty, too long, or a broken current theme", () => {
    expect(parseThemeRequest({ request: " ", current: DEFAULT_THEME })).toMatchObject({ error: "empty" });
    expect(parseThemeRequest({ request: "x".repeat(301), current: DEFAULT_THEME })).toMatchObject({ error: "too-long" });
    expect(parseThemeRequest({ request: "pink", current: { ...DEFAULT_THEME, font: "x" } })).toMatchObject({
      error: "invalid",
    });
    expect(parseThemeRequest(undefined)).toMatchObject({ error: "invalid" });
  });
});

describe("parseThemeReply", () => {
  it("returns the validated theme, summary and which settings changed", () => {
    const r = parseThemeReply({ status: "changed", theme: space, summary: "Blast off! A space cover." }, DEFAULT_THEME);
    expect(r).toMatchObject({ ok: true, summary: "Blast off! A space cover.", textAdjusted: false });
    if (r.ok) {
      expect(r.theme.colors.accent).toBe("#FFD166");
      expect(r.changedKeys).toEqual(["bookTitle", "colors", "font", "coverLayout", "border", "stickers"]);
    }
  });

  it("passes needs-feature through", () => {
    expect(parseThemeReply({ status: "needs-feature", theme: DEFAULT_THEME, summary: "" }, DEFAULT_THEME)).toEqual({
      ok: false,
      error: "needs-feature",
    });
  });

  it("says the title is too long (instead of not-understood) when only the title is over the limit", () => {
    const longTitle = "The Amazing Summer Adventures of the Smith Family";
    expect(parseThemeReply({ status: "changed", theme: { ...space, bookTitle: longTitle }, summary: "ok" }, DEFAULT_THEME)).toEqual({
      ok: false,
      error: "title-too-long",
    });
    // A long title plus another broken setting is still not-understood.
    expect(
      parseThemeReply({ status: "changed", theme: { ...space, bookTitle: longTitle, border: "lasers" }, summary: "ok" }, DEFAULT_THEME),
    ).toEqual({ ok: false, error: "not-understood" });
  });

  it.each([
    ["not-understood status", { status: "not-understood", theme: DEFAULT_THEME, summary: "?" }],
    ["unknown status", { status: "maybe", theme: space, summary: "ok" }],
    ["invalid theme", { status: "changed", theme: { ...space, border: "lasers" }, summary: "ok" }],
    ["missing summary", { status: "changed", theme: space }],
    ["not an object", "make it pink"],
  ])("turns %s into not-understood", (_, raw) => {
    expect(parseThemeReply(raw, DEFAULT_THEME)).toEqual({ ok: false, error: "not-understood" });
  });
});
