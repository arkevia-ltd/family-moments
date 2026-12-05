import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDrawLimiterForTests } from "@/lib/rate-limit";
import Anthropic from "@anthropic-ai/sdk";
import { mapClaudeError } from "@/lib/claude";
import { claudeErr, claudeOk, sentRequest } from "@/lib/claude-test-helpers";
import { DEFAULT_THEME } from "@/lib/theme";
import { POST } from "./route";

const fetchMock = vi.fn();

function themeReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/theme", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9", ...headers },
    body: JSON.stringify(body),
  });
}

// These tests make more calls than the per-IP limit allows, so they use the admin key.
const ADMIN = { "x-admin-key": "secret-admin" };
const SECRET_REQUEST = "make it pink like Aroha's bedroom";
const pinkTheme = { ...DEFAULT_THEME, colors: { background: "#FFC0E0", accent: "#E0479E", text: "#5A1038" }, stickers: ["sparkles"] };

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  // Ignore any model settings in the shell so the defaults are what get tested.
  vi.stubEnv("CLAUDE_TEXT_MODEL", "");
  vi.stubEnv("CLAUDE_TEXT_EFFORT", "");
  vi.stubEnv("ADMIN_KEY", "secret-admin");
  vi.stubEnv("TEXT_PER_IP_PER_MINUTE", "2");
  vi.spyOn(console, "log").mockImplementation(() => {});
  resetDrawLimiterForTests();
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/theme", () => {
  it("returns the new theme and summary, calling the text model in JSON mode with no history", async () => {
    fetchMock.mockResolvedValueOnce(claudeOk({ status: "changed", theme: pinkTheme, summary: "Now it's pink and sparkly!" }));
    const res = await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.summary).toBe("Now it's pink and sparkly!");
    expect(data.theme.colors.background).toBe("#FFC0E0");

    const { url, body: sent } = await sentRequest(fetchMock.mock.calls[0]);
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(sent.model).toBe("claude-opus-5-5");
    expect(sent.output_config).toMatchObject({ effort: "low", format: { type: "json_schema" } });
    expect(sent.system).toContain("bookTitle");
    const messages = sent.messages as { role: string; content: string }[];
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toContain(SECRET_REQUEST);
    expect(messages[0].content).toContain('"bookTitle":"Our Family Book"');
  });

  it("honours CLAUDE_TEXT_MODEL and CLAUDE_TEXT_EFFORT", async () => {
    vi.stubEnv("CLAUDE_TEXT_MODEL", "claude-haiku-5-5");
    vi.stubEnv("CLAUDE_TEXT_EFFORT", "medium");
    fetchMock.mockResolvedValueOnce(claudeOk({ status: "changed", theme: pinkTheme, summary: "Pink!" }));
    const res = await POST(themeReq({ request: "pink", current: DEFAULT_THEME }));
    expect((await res.json()).summary).toBe("Pink!");
    const { body } = await sentRequest(fetchMock.mock.calls[0]);
    expect(body.model).toBe("claude-haiku-5-5");
    expect(body.output_config).toMatchObject({ effort: "medium" });
  });

  it("fixes unreadable text colour", async () => {
    const unreadable = { ...pinkTheme, colors: { ...pinkTheme.colors, text: "#FFFFFF" } };
    fetchMock.mockResolvedValueOnce(claudeOk({ status: "changed", theme: unreadable, summary: "Pink!" }));
    const data = await (await POST(themeReq({ request: "pink", current: DEFAULT_THEME }))).json();
    expect(data.theme.colors.text).toBe("#1C1A17");
  });

  it("returns needs-feature and not-understood with the friendly messages", async () => {
    fetchMock.mockResolvedValueOnce(claudeOk({ status: "needs-feature", theme: DEFAULT_THEME, summary: "" }));
    let res = await POST(themeReq({ request: "add a game", current: DEFAULT_THEME }));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: "needs-feature",
      message: "AI can't do that yet — it would need a new feature. Try another idea!",
    });

    fetchMock.mockResolvedValueOnce(claudeOk({ status: "changed", theme: { ...pinkTheme, font: "wingdings" }, summary: "x" }));
    res = await POST(themeReq({ request: "asdfgh", current: DEFAULT_THEME }));
    expect((await res.json()).error).toBe("not-understood");
  });

  it("treats a refused, cut-off or non-JSON reply as not-understood", async () => {
    fetchMock.mockResolvedValueOnce(claudeOk("", "refusal"));
    expect((await (await POST(themeReq({ request: "asdfgh", current: DEFAULT_THEME }, ADMIN))).json()).error).toBe("not-understood");
    fetchMock.mockResolvedValueOnce(claudeOk({ status: "changed" }, "max_tokens"));
    expect((await (await POST(themeReq({ request: "asdfgh", current: DEFAULT_THEME }, ADMIN))).json()).error).toBe("not-understood");
    fetchMock.mockResolvedValueOnce(claudeOk("not json"));
    expect((await (await POST(themeReq({ request: "asdfgh", current: DEFAULT_THEME }, ADMIN))).json()).error).toBe("not-understood");
  });

  it("maps no credit to quota, 429/529 to busy, and does not retry", async () => {
    fetchMock.mockResolvedValueOnce(claudeErr(400, "invalid_request_error", "Your credit balance is too low to access the API."));
    expect((await (await POST(themeReq({ request: "pink", current: DEFAULT_THEME }, ADMIN))).json()).error).toBe("quota");
    fetchMock.mockResolvedValueOnce(claudeErr(429, "rate_limit_error"));
    expect((await (await POST(themeReq({ request: "pink", current: DEFAULT_THEME }, ADMIN))).json()).error).toBe("busy");
    fetchMock.mockResolvedValueOnce(claudeErr(529, "overloaded_error"));
    expect((await (await POST(themeReq({ request: "pink", current: DEFAULT_THEME }, ADMIN))).json()).error).toBe("busy");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("maps a timeout to timeout and a missing key to a plain failure", async () => {
    expect(mapClaudeError(new Anthropic.APIConnectionTimeoutError()).code).toBe("timeout");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const res = await POST(themeReq({ request: "pink", current: DEFAULT_THEME }));
    expect((await res.json()).error).toBe("failed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects empty requests and broken current themes without calling AI", async () => {
    expect((await (await POST(themeReq({ request: " ", current: DEFAULT_THEME }))).json()).error).toBe("empty");
    expect((await (await POST(themeReq({ request: "pink", current: { font: "x" } }))).json()).error).toBe("invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("limits per IP; the admin key bypasses it", async () => {
    fetchMock.mockImplementation(async () => claudeOk({ status: "changed", theme: pinkTheme, summary: "Pink!" }));
    const body = { request: "pink", current: DEFAULT_THEME };
    expect((await POST(themeReq(body))).status).toBe(200);
    expect((await POST(themeReq(body))).status).toBe(200);
    const limited = await POST(themeReq(body));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    expect((await POST(themeReq(body, { "x-admin-key": "secret-admin" }))).status).toBe(200);
  });

  it("never logs what families typed or what the AI wrote", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(
      claudeOk({ status: "changed", theme: { ...pinkTheme, bookTitle: "The Secret Family" }, summary: "Secret summary" }),
    );
    const device = { "x-device-id": "device-SECRET-123" };
    await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }, device));
    fetchMock.mockResolvedValueOnce(claudeErr(500, "api_error"));
    await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }, device));
    await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }, device)); // rate-limited (2 per IP here)

    const logged = log.mock.calls.flat().join("\n");
    expect(logged).toContain('"route":"theme"');
    expect(logged).toContain('"outcome":"rate-limited","by":"ip"');
    for (const s of ["Aroha", "pink", "Secret", "#FFC0E0", "device-SECRET"]) expect(logged).not.toContain(s);
  });
});
