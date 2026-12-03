import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countSentences, parseStoryRequest } from "@/lib/story-request";
import { resetDrawLimiterForTests } from "@/lib/rate-limit";
import { POST } from "./route";

const fetchMock = vi.fn();

function storyReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/story", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9", ...headers },
    body: JSON.stringify(body),
  });
}

const TELLING = "We went to Muriwai beach with Nana and saw the gannets";
const STORY = {
  title: "Gannets at Muriwai",
  story: "We went to the beach. Nana came too. We saw the gannets. They were very loud. It was a happy day.",
};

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
  vi.spyOn(console, "log").mockImplementation(() => {});
  resetDrawLimiterForTests();
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("parseStoryRequest / countSentences", () => {
  it("validates the telling", () => {
    expect(parseStoryRequest({ telling: "  we  went\n\n\n\nto the park " })).toEqual({
      ok: true,
      value: { telling: "we went\n\nto the park" },
    });
    expect(parseStoryRequest({ telling: "" })).toMatchObject({ error: "empty" });
    expect(parseStoryRequest({ telling: "x".repeat(301) })).toMatchObject({ error: "too-long" });
    expect(parseStoryRequest({})).toMatchObject({ error: "invalid" });
  });

  it("counts sentences roughly", () => {
    expect(countSentences(STORY.story)).toBe(5);
    expect(countSentences('Wow! "Look," said Mum. Is it a seal? Yes.')).toBe(4);
  });
});

describe("POST /api/story", () => {
  it("returns title and story as the AI wrote them", async () => {
    fetchMock.mockResolvedValueOnce(cfOk(STORY));
    const res = await POST(storyReq({ telling: TELLING }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(STORY);

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.response_format.type).toBe("json_schema");
    expect(sent.messages[0].content).toContain("exactly 5 sentences");
    expect(sent.messages[1].content).toContain(TELLING);
  });

  it("maps a missing title or non-JSON answer to failed, 3036 to quota", async () => {
    fetchMock.mockResolvedValueOnce(cfOk({ story: "Only a story." }));
    expect((await (await POST(storyReq({ telling: TELLING }))).json()).error).toBe("failed");
    fetchMock.mockResolvedValueOnce(cfOk("Once upon a time…"));
    expect((await (await POST(storyReq({ telling: TELLING }))).json()).error).toBe("failed");
    fetchMock.mockResolvedValueOnce(cfErr(429, 3036));
    const res = await POST(storyReq({ telling: TELLING }));
    expect(res.status).toBe(429);
    expect((await res.json()).message).toContain("AI writer has done all its work for today");
  });

  it("rejects an empty telling without calling AI", async () => {
    expect((await (await POST(storyReq({ telling: "  " }))).json()).error).toBe("empty");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never logs what families typed or what the AI wrote", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(cfOk(STORY));
    await POST(storyReq({ telling: TELLING }));
    fetchMock.mockResolvedValueOnce(cfErr(500, 3043));
    await POST(storyReq({ telling: TELLING }));

    const logged = log.mock.calls.flat().join("\n");
    expect(logged).toContain('"route":"story"');
    expect(logged).toContain('"sentences":5');
    for (const s of ["Muriwai", "Nana", "gannets", "beach"]) expect(logged).not.toContain(s);
  });
});
