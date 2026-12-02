// Friendly, non-technical messages shown to families. UK/NZ spelling.

export type DrawErrorCode =
  | "invalid"
  | "empty"
  | "too-long"
  | "rate-limited"
  | "daily-limit"
  | "quota"
  | "busy"
  | "timeout"
  | "failed"
  | "network";

export const DRAW_MESSAGES: Record<DrawErrorCode, string> = {
  invalid: "Something didn't look right. Please try again.",
  empty: "Tell us at least one thing about your picture.",
  "too-long": "That's a lot of words! Try making it a little shorter.",
  "rate-limited": "Lots of drawing going on! Wait a few seconds, then try again.",
  "daily-limit": "Our AI artist has done all its drawing for today. Please let the workshop helper know.",
  quota: "Our AI artist has done all its drawing for today. Please let the workshop helper know.",
  busy: "The AI artist is very busy right now. Please try again in a moment.",
  timeout: "The AI artist took too long. Please try again.",
  failed: "Something went wrong with the drawing. Please try again.",
  network: "We couldn't reach the internet. Check the Wi-Fi, then try again.",
};
