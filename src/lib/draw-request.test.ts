import { describe, expect, it } from "vitest";
import { buildDrawPrompt, parseDrawRequest } from "./draw-request";

const ok = (body: unknown) => {
  const r = parseDrawRequest(body);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.value;
};

describe("parseDrawRequest", () => {
  it("accepts a single field (the 'a dog' demo)", () => {
    const r = ok({ who: "a dog", style: "watercolour" });
    expect(r.who).toBe("a dog");
    expect(r.where).toBe("");
    expect(r.fixes).toEqual([]);
  });

  it("rejects when every field is empty or whitespace", () => {
    expect(parseDrawRequest({ who: "  ", what: "\n", style: "comic" })).toEqual({ ok: false, error: "empty" });
  });

  it("rejects unknown styles and bad shapes", () => {
    expect(parseDrawRequest({ who: "x", style: "oil-painting" })).toEqual({ ok: false, error: "invalid" });
    expect(parseDrawRequest({ who: 5, style: "comic" })).toEqual({ ok: false, error: "invalid" });
    expect(parseDrawRequest(null)).toEqual({ ok: false, error: "invalid" });
  });

  it("enforces 300 per field and 1000 total, fixes included", () => {
    expect(parseDrawRequest({ who: "a".repeat(301), style: "comic" })).toEqual({ ok: false, error: "too-long" });
    expect(ok({ who: "a".repeat(300), style: "comic" }).who).toHaveLength(300);
    const four = { who: "a".repeat(250), where: "b".repeat(250), what: "c".repeat(250), feel: "d".repeat(250) };
    expect(ok({ ...four, style: "comic" })).toBeTruthy();
    expect(parseDrawRequest({ ...four, style: "comic", fixes: ["x"] })).toEqual({ ok: false, error: "too-long" });
  });

  it("allows at most 2 fixes and drops blank ones", () => {
    expect(ok({ who: "x", style: "comic", fixes: ["one", " ", "two"] }).fixes).toEqual(["one", "two"]);
    expect(parseDrawRequest({ who: "x", style: "comic", fixes: ["1", "2", "3"] })).toEqual({
      ok: false,
      error: "invalid",
    });
  });
});

describe("buildDrawPrompt", () => {
  it("builds the full template", () => {
    const p = buildDrawPrompt(
      ok({
        who: "Me and Dad",
        where: "Long Bay beach",
        what: "flying a red kite.",
        feel: "happy",
        detail: "a seagull stole our chips!",
        style: "watercolour",
      }),
    );
    expect(p).toBe(
      [
        "Children's picture-book illustration, soft watercolour painting with gentle washes of colour and visible paper texture.",
        "Me and Dad, at Long Bay beach, flying a red kite. Mood: happy. Detail: a seagull stole our chips.",
        "Friendly cartoon characters, no text or letters in the image, safe for children, warm and gentle colours.",
      ].join("\n"),
    );
  });

  it("skips empty fields cleanly", () => {
    const p = buildDrawPrompt(ok({ who: "a dog", style: "crayon" }));
    expect(p.split("\n")[1]).toBe("a dog.");
    expect(p).not.toMatch(/Mood:|Detail:|at \.|Make sure/);
  });

  it("includes every fix, cumulatively", () => {
    const p = buildDrawPrompt(
      ok({ who: "two kids", style: "comic", fixes: ["only 2 kids, not 3.", "the kite is red"] }),
    );
    expect(p).toContain("Make sure: only 2 kids, not 3; the kite is red.");
  });

  it("flattens newlines in input", () => {
    const p = buildDrawPrompt(ok({ who: "a\n\ndog", style: "comic" }));
    expect(p.split("\n")).toHaveLength(3);
  });
});
