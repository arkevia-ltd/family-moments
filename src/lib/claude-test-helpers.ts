// Test-only helpers: fake Claude API responses for a stubbed global fetch.

/** A Messages API reply whose text block is `json` (stringified unless already a string). */
export function claudeOk(json: unknown, stopReason = "end_turn") {
  const text = typeof json === "string" ? json : JSON.stringify(json);
  return new Response(
    JSON.stringify({
      id: "msg_test",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [
        { type: "thinking", thinking: "", signature: "sig" },
        { type: "text", text },
      ],
      stop_reason: stopReason,
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

export function claudeErr(status: number, type: string, message = "x") {
  return new Response(JSON.stringify({ type: "error", error: { type, message } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** URL and parsed JSON body of a recorded fetch call, whether the SDK passed (url, init) or a Request. */
export async function sentRequest(call: unknown[]): Promise<{ url: string; body: Record<string, unknown> }> {
  const [input, init] = call as [RequestInfo | URL, RequestInit | undefined];
  if (input instanceof Request) return { url: input.url, body: await input.clone().json() };
  return { url: String(input), body: JSON.parse(String(init?.body)) };
}
