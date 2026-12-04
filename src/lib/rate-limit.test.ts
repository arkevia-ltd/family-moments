import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clientIp, createLimiter, deviceId, resetDrawLimiterForTests, takeRequest } from "./rate-limit";

function clock(start: string) {
  let t = Date.parse(start);
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("createLimiter", () => {
  it("allows perIpPerMinute per IP, then blocks with retry-after", () => {
    const c = clock("2026-12-06T02:00:00Z");
    const l = createLimiter({ perIpPerMinute: 3, perDay: 100, now: c.now });
    expect(l.take("a").ok).toBe(true);
    c.advance(10_000);
    expect(l.take("a").ok).toBe(true);
    expect(l.take("a").ok).toBe(true);
    expect(l.take("a")).toEqual({ ok: false, reason: "rate-limited", retryAfterSec: 50 });
    expect(l.take("b").ok).toBe(true); // other IPs unaffected
    c.advance(50_000);
    expect(l.take("a").ok).toBe(true); // first hit slid out of the window
  });

  it("does not count blocked requests toward the day", () => {
    const c = clock("2026-12-06T02:00:00Z");
    const l = createLimiter({ perIpPerMinute: 1, perDay: 100, now: c.now });
    l.take("a");
    l.take("a");
    l.take("a");
    expect(l.usedToday()).toBe(1);
  });

  it("enforces the daily cap across IPs and resets at 00:00 UTC", () => {
    const c = clock("2026-12-05T23:59:00Z");
    const l = createLimiter({ perIpPerMinute: 100, perDay: 2, now: c.now });
    expect(l.take("a").ok).toBe(true);
    expect(l.take("b").ok).toBe(true);
    expect(l.take("c")).toEqual({ ok: false, reason: "daily-limit" });
    c.advance(60_000); // 2026-12-06T00:00:00Z = 13:00 NZDT
    expect(l.take("c").ok).toBe(true);
    expect(l.usedToday()).toBe(1);
  });
});

describe("clientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(clientIp(req)).toBe("1.2.3.4");
  });
});

describe("takeRequest (per device, then per IP)", () => {
  const DEVICE = "3f2a9c1e-0b7d-4e2a-9c1e-0b7d4e2a9c1e";
  function req(headers: Record<string, string>) {
    return new Request("http://localhost/api/x", { method: "POST", headers: { "x-forwarded-for": "5.5.5.5", ...headers } });
  }

  beforeEach(() => {
    vi.stubEnv("DEVICE_PER_MINUTE", "3");
    vi.stubEnv("DRAW_PER_IP_PER_MINUTE", "5");
    vi.stubEnv("TEXT_PER_IP_PER_MINUTE", "5");
    resetDrawLimiterForTests();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("limits one device across all three tools, without blocking another device on the same IP", () => {
    expect(takeRequest(req({ "x-device-id": DEVICE }), "draw").ok).toBe(true);
    expect(takeRequest(req({ "x-device-id": DEVICE }), "story").ok).toBe(true);
    expect(takeRequest(req({ "x-device-id": DEVICE }), "theme").ok).toBe(true);
    const blocked = takeRequest(req({ "x-device-id": DEVICE }), "theme");
    expect(blocked).toMatchObject({ ok: false, reason: "rate-limited", by: "device" });

    expect(takeRequest(req({ "x-device-id": "another-device-1234" }), "theme").ok).toBe(true);
  });

  it("still applies the per-IP limit, and falls back to it when the id is missing or malformed", () => {
    for (let i = 0; i < 5; i++) expect(takeRequest(req({ "x-device-id": `device-${i}-abcdef` }), "draw").ok).toBe(true);
    expect(takeRequest(req({ "x-device-id": "device-9-abcdef" }), "draw")).toMatchObject({ ok: false, by: "ip" });
    expect(takeRequest(req({}), "draw")).toMatchObject({ ok: false, by: "ip" });
  });

  it("only accepts short plain ids", () => {
    expect(deviceId(req({ "x-device-id": DEVICE }))).toBe(DEVICE);
    expect(deviceId(req({ "x-device-id": "short" }))).toBeNull();
    expect(deviceId(req({ "x-device-id": "has spaces and <tags>" }))).toBeNull();
    expect(deviceId(req({}))).toBeNull();
  });
});
