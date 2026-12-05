// Friendly, non-technical messages for the text tools (/write, /change). UK/NZ spelling.
// /draw keeps its own messages in draw-messages.ts.

export type TextErrorCode =
  | "invalid"
  | "empty"
  | "too-long"
  | "rate-limited"
  | "quota"
  | "busy"
  | "timeout"
  | "failed"
  | "network";

export type ThemeErrorCode = TextErrorCode | "not-understood" | "needs-feature" | "title-too-long";

const NETWORK = "We couldn't reach the internet. Check the Wi-Fi, then try again.";
const INVALID = "Something didn't look right. Please try again.";
const TOO_LONG = "That's a lot of words! Try making it a little shorter.";

export const STORY_MESSAGES: Record<TextErrorCode, string> = {
  invalid: INVALID,
  empty: "Tell us what happened first.",
  "too-long": TOO_LONG,
  "rate-limited": "Lots of writing going on! Wait a few seconds, then try again.",
  quota: "Our AI writer has done all its work for today. Please let the workshop helper know.",
  busy: "The AI writer is very busy right now. Please try again in a moment.",
  timeout: "The AI writer took too long. Please try again.",
  failed: "Something went wrong with the story. Please try again.",
  network: NETWORK,
};

export const THEME_MESSAGES: Record<ThemeErrorCode, string> = {
  invalid: INVALID,
  empty: "Tell AI what to change first.",
  "too-long": TOO_LONG,
  "rate-limited": "Lots of changes going on! Wait a few seconds, then try again.",
  quota: "Our AI designer has done all its work for today. Please let the workshop helper know.",
  busy: "The AI designer is very busy right now. Please try again in a moment.",
  timeout: "The AI designer took too long. Please try again.",
  failed: "Something went wrong. Please try again.",
  network: NETWORK,
  "not-understood": "AI didn't quite get that — try saying it differently.",
  "needs-feature": "AI can't do that yet — it would need a new feature. Try another idea!",
  "title-too-long": "That title is too long to fit on the cover. Try a shorter one!",
};

export const ERROR_STATUS: Record<ThemeErrorCode, number> = {
  invalid: 400,
  empty: 400,
  "too-long": 400,
  "rate-limited": 429,
  quota: 429,
  busy: 503,
  timeout: 504,
  failed: 502,
  network: 502,
  "not-understood": 422,
  "needs-feature": 422,
  "title-too-long": 422,
};
