import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claudeErr, claudeOk, sentRequest } from "@/lib/claude-test-helpers";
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

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  // Ignore any model settings in the shell so the defaults are what get tested.
  vi.stubEnv("CLAUDE_TEXT_MODEL", "");
  vi.stubEnv("CLAUDE_TEXT_EFFORT", "");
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
    fetchMock.mockResolvedValueOnce(claudeOk(STORY));
    const res = await POST(storyReq({ telling: TELLING }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(STORY);

    const { body: sent } = await sentRequest(fetchMock.mock.calls[0]);
    expect(sent.output_config).toMatchObject({ format: { type: "json_schema" } });
    expect(sent.system).toContain("exactly 5 sentences");
    expect((sent.messages as { content: string }[])[0].content).toContain(TELLING);
  });

  it("maps a missing title or non-JSON answer to failed, no credit to quota", async () => {
    fetchMock.mockResolvedValueOnce(claudeOk({ story: "Only a story." }));
    expect((await (await POST(storyReq({ telling: TELLING }))).json()).error).toBe("failed");
    fetchMock.mockResolvedValueOnce(claudeOk("Once upon a time…"));
    expect((await (await POST(storyReq({ telling: TELLING }))).json()).error).toBe("failed");
    fetchMock.mockResolvedValueOnce(claudeErr(400, "invalid_request_error", "Your credit balance is too low to access the API."));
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
    fetchMock.mockResolvedValueOnce(claudeOk(STORY));
    await POST(storyReq({ telling: TELLING }));
    fetchMock.mockResolvedValueOnce(claudeErr(500, "api_error"));
    await POST(storyReq({ telling: TELLING }));

    const logged = log.mock.calls.flat().join("\n");
    expect(logged).toContain('"route":"story"');
    expect(logged).toContain('"sentences":5');
    for (const s of ["Muriwai", "Nana", "gannets", "beach"]) expect(logged).not.toContain(s);
  });
});
