import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDrawLimiterForTests } from "@/lib/rate-limit";
import { POST } from "./route";

const fetchMock = vi.fn();

function drawReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/draw", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9", ...headers },
    body: JSON.stringify(body),
  });
}

const valid = { who: "a dog", style: "watercolour" };

function cfOk(image = "/9j/AAAA") {
  return new Response(JSON.stringify({ success: true, result: { image }, errors: [] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function cfErr(status: number, code: number) {
  return new Response(JSON.stringify({ success: false, errors: [{ code, message: "x" }] }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("CF_ACCOUNT_ID", "acc");
  vi.stubEnv("CF_API_TOKEN", "tok");
  vi.stubEnv("ADMIN_KEY", "secret-admin");
  vi.stubEnv("DRAW_PER_IP_PER_MINUTE", "2");
  vi.stubEnv("DAILY_DRAW_LIMIT", "3");
  vi.spyOn(console, "log").mockImplementation(() => {});
  resetDrawLimiterForTests();
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/draw", () => {
  it("returns the image and sends the server-built prompt with steps 4", async () => {
    fetchMock.mockResolvedValueOnce(cfOk());
    const res = await POST(drawReq(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ base64: "/9j/AAAA", mime: "image/jpeg" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.cloudflare.com/client/v4/accounts/acc/ai/run/@cf/black-forest-labs/flux-1-schnell");
    expect(init.headers.Authorization).toBe("Bearer tok");
    const sent = JSON.parse(init.body);
    expect(sent.steps).toBe(4);
    expect(sent.prompt).toContain("a dog.");
  });

  it("maps Cloudflare 3036 (daily free allocation used up) to quota", async () => {
    fetchMock.mockResolvedValueOnce(cfErr(429, 3036));
    const res = await POST(drawReq(valid));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe("quota");
  });

  it("maps capacity errors to busy and others to failed", async () => {
    fetchMock.mockResolvedValueOnce(cfErr(429, 3040));
    expect((await (await POST(drawReq(valid))).json()).error).toBe("busy");
    fetchMock.mockResolvedValueOnce(cfErr(500, 3043));
    expect((await (await POST(drawReq(valid))).json()).error).toBe("failed");
  });

  it("maps a timeout to timeout", async () => {
    fetchMock.mockRejectedValueOnce(Object.assign(new Error("t"), { name: "TimeoutError" }));
    const res = await POST(drawReq(valid));
    expect(res.status).toBe(504);
    expect((await res.json()).error).toBe("timeout");
  });

  it("rejects bad input without calling Cloudflare", async () => {
    const res = await POST(drawReq({ style: "watercolour" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("empty");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rate-limits per IP, and admin key bypasses it", async () => {
    fetchMock.mockImplementation(async () => cfOk());
    expect((await POST(drawReq(valid))).status).toBe(200);
    expect((await POST(drawReq(valid))).status).toBe(200);
    const blocked = await POST(drawReq(valid));
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).error).toBe("rate-limited");
    expect(blocked.headers.get("Retry-After")).toBeTruthy();

    expect((await POST(drawReq(valid, { "x-admin-key": "secret-admin" }))).status).toBe(200);
    expect((await POST(drawReq(valid, { "x-admin-key": "wrong" }))).status).toBe(429);
  });

  it("enforces the daily cap; admin requests are not counted", async () => {
    fetchMock.mockImplementation(async () => cfOk());
    for (let i = 0; i < 5; i++) await POST(drawReq(valid, { "x-admin-key": "secret-admin" }));
    for (const ip of ["1.1.1.1", "2.2.2.2", "3.3.3.3"]) {
      expect((await POST(drawReq(valid, { "x-forwarded-for": ip }))).status).toBe(200);
    }
    const res = await POST(drawReq(valid, { "x-forwarded-for": "4.4.4.4" }));
    expect((await res.json()).error).toBe("daily-limit");
  });

  it("never logs what families typed", async () => {
    fetchMock.mockResolvedValueOnce(cfOk());
    await POST(drawReq({ who: "SECRET-NAME", where: "SECRET-PLACE", style: "comic", fixes: ["SECRET-FIX"] }));
    const logged = (console.log as unknown as { mock: { calls: unknown[][] } }).mock.calls.flat().join(" ");
    expect(logged).not.toMatch(/SECRET/);
  });
});
