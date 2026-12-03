import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDrawLimiterForTests } from "@/lib/rate-limit";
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

const SECRET_REQUEST = "make it pink like Aroha's bedroom";
const pinkTheme = { ...DEFAULT_THEME, colors: { background: "#FFC0E0", accent: "#E0479E", text: "#5A1038" }, stickers: ["sparkles"] };

function cfOk(response: unknown) {
  return new Response(JSON.stringify({ success: true, result: { response }, errors: [] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function cfErr(status: number, code: number, message = "x") {
  return new Response(JSON.stringify({ success: false, errors: [{ code, message }] }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("CF_ACCOUNT_ID", "acc");
  vi.stubEnv("CF_API_TOKEN", "tok");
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
    fetchMock.mockResolvedValueOnce(cfOk({ status: "changed", theme: pinkTheme, summary: "Now it's pink and sparkly!" }));
    const res = await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.summary).toBe("Now it's pink and sparkly!");
    expect(data.theme.colors.background).toBe("#FFC0E0");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/acc/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast");
    const sent = JSON.parse(init.body);
    expect(sent.response_format.type).toBe("json_schema");
    expect(sent.messages).toHaveLength(2);
    expect(sent.messages[1].content).toContain(SECRET_REQUEST);
    expect(sent.messages[1].content).toContain('"bookTitle":"Our Family Book"');
  });

  it("accepts the model's JSON as a string too, and honours TEXT_MODEL", async () => {
    vi.stubEnv("TEXT_MODEL", "@cf/meta/llama-3.1-8b-instruct");
    fetchMock.mockResolvedValueOnce(
      cfOk("```json\n" + JSON.stringify({ status: "changed", theme: pinkTheme, summary: "Pink!" }) + "\n```"),
    );
    const res = await POST(themeReq({ request: "pink", current: DEFAULT_THEME }));
    expect((await res.json()).summary).toBe("Pink!");
    expect(fetchMock.mock.calls[0][0]).toContain("@cf/meta/llama-3.1-8b-instruct");
  });

  it("fixes unreadable text colour", async () => {
    const unreadable = { ...pinkTheme, colors: { ...pinkTheme.colors, text: "#FFFFFF" } };
    fetchMock.mockResolvedValueOnce(cfOk({ status: "changed", theme: unreadable, summary: "Pink!" }));
    const data = await (await POST(themeReq({ request: "pink", current: DEFAULT_THEME }))).json();
    expect(data.theme.colors.text).toBe("#1C1A17");
  });

  it("returns needs-feature and not-understood with the friendly messages", async () => {
    fetchMock.mockResolvedValueOnce(cfOk({ status: "needs-feature", theme: DEFAULT_THEME, summary: "" }));
    let res = await POST(themeReq({ request: "add a game", current: DEFAULT_THEME }));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: "needs-feature",
      message: "That needs a new feature — write it on a wish card!",
    });

    fetchMock.mockResolvedValueOnce(cfOk({ status: "changed", theme: { ...pinkTheme, font: "wingdings" }, summary: "x" }));
    res = await POST(themeReq({ request: "asdfgh", current: DEFAULT_THEME }));
    expect((await res.json()).error).toBe("not-understood");
  });

  it("treats Cloudflare's 'JSON Mode couldn't be met' as not-understood", async () => {
    fetchMock.mockResolvedValueOnce(cfErr(400, 5000, "JSON Mode couldn't be met"));
    const res = await POST(themeReq({ request: "asdfgh", current: DEFAULT_THEME }));
    expect((await res.json()).error).toBe("not-understood");
  });

  it("maps 3036 to quota and timeouts to timeout", async () => {
    fetchMock.mockResolvedValueOnce(cfErr(429, 3036));
    expect((await (await POST(themeReq({ request: "pink", current: DEFAULT_THEME }))).json()).error).toBe("quota");
    fetchMock.mockRejectedValueOnce(Object.assign(new Error("t"), { name: "TimeoutError" }));
    const res = await POST(themeReq({ request: "pink", current: DEFAULT_THEME }));
    expect(res.status).toBe(504);
  });

  it("rejects empty requests and broken current themes without calling AI", async () => {
    expect((await (await POST(themeReq({ request: " ", current: DEFAULT_THEME }))).json()).error).toBe("empty");
    expect((await (await POST(themeReq({ request: "pink", current: { font: "x" } }))).json()).error).toBe("invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("limits per IP; the admin key bypasses it", async () => {
    fetchMock.mockImplementation(async () => cfOk({ status: "changed", theme: pinkTheme, summary: "Pink!" }));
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
      cfOk({ status: "changed", theme: { ...pinkTheme, bookTitle: "The Secret Family" }, summary: "Secret summary" }),
    );
    await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }));
    fetchMock.mockResolvedValueOnce(cfErr(500, 3043));
    await POST(themeReq({ request: SECRET_REQUEST, current: DEFAULT_THEME }));

    const logged = log.mock.calls.flat().join("\n");
    expect(logged).toContain('"route":"theme"');
    for (const s of ["Aroha", "pink", "Secret", "#FFC0E0"]) expect(logged).not.toContain(s);
  });
});
