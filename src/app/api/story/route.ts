import { isAdmin } from "@/lib/admin";
import { generateClaudeJson } from "@/lib/claude";
import { checkLimit, failWith, logEvent, readJson, upstreamCode } from "@/lib/route-helpers";
import { buildStoryMessages, countSentences, parseStoryReply, parseStoryRequest, STORY_JSON_SCHEMA } from "@/lib/story-request";
import { STORY_MESSAGES } from "@/lib/tool-messages";

export const maxDuration = 45;

export async function POST(req: Request) {
  const started = Date.now();
  const admin = isAdmin(req);

  const parsed = parseStoryRequest(await readJson(req));
  if (!parsed.ok) {
    logEvent("story", { outcome: parsed.error, admin });
    return failWith(STORY_MESSAGES, parsed.error);
  }

  const limited = checkLimit(req, "story", admin);
  if (limited) {
    logEvent("story", { outcome: "rate-limited", by: limited.by });
    return failWith(STORY_MESSAGES, "rate-limited", { "Retry-After": String(limited.retryAfterSec) });
  }

  let raw: unknown;
  try {
    raw = await generateClaudeJson(buildStoryMessages(parsed.value.telling), STORY_JSON_SCHEMA);
  } catch (e) {
    const { code, cfCode } = upstreamCode(e);
    logEvent("story", { outcome: code, cfCode, ms: Date.now() - started, admin });
    return failWith(STORY_MESSAGES, code === "bad-output" ? "failed" : code);
  }

  const story = parseStoryReply(raw);
  const ms = Date.now() - started;
  if (!story) {
    logEvent("story", { outcome: "bad-output", ms, admin });
    return failWith(STORY_MESSAGES, "failed");
  }

  logEvent("story", { outcome: "ok", sentences: countSentences(story.story), ms, admin });
  return Response.json(story, { headers: { "Cache-Control": "no-store" } });
}
