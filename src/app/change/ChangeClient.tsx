"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { StartOverButton, useHasMounted } from "@/app/tool-controls";
import { getAdminKeySnapshot } from "@/lib/admin-client";
import { MAX_FIELD_CHARS } from "@/lib/draw-config";
import { canRetry, postTool } from "@/lib/post-tool";
import { clearSaved, loadSaved, SAVED_KEYS, saveState } from "@/lib/saved-state";
import { DEFAULT_THEME, ThemeSchema, type Theme } from "@/lib/theme";
import { THEME_MESSAGES } from "@/lib/tool-messages";
import Cover from "./Cover";

type Step = { theme: Theme; asked: string | null; summary: string | null };

const IDEAS = ["make it look like outer space", "pink and sparkly", "put a cat sticker on it", "a handwritten font"];
const MAX_STEPS = 50;
const FIRST_STEP: Step = { theme: DEFAULT_THEME, asked: null, summary: null };

const noSubscribe = () => () => {};

const StepSchema = z.object({
  theme: ThemeSchema,
  asked: z.string().max(2000).nullable(),
  summary: z.string().max(2000).nullable(),
});
const SavedSchema = z.object({
  history: z.array(StepSchema).min(1).max(MAX_STEPS),
  undone: z.array(StepSchema).max(MAX_STEPS),
  input: z.string().max(MAX_FIELD_CHARS),
});
type Saved = z.infer<typeof SavedSchema>;

export default function ChangeClient() {
  // Render blank on the server and during hydration; then remount with whatever this tab saved.
  const mounted = useHasMounted();
  const saved = useMemo(() => (mounted ? loadSaved(SAVED_KEYS.change, SavedSchema) : null), [mounted]);
  return <ChangeTool key={mounted ? "restored" : "initial"} persist={mounted} saved={saved} />;
}

// persist is false for the blank first render: it must not overwrite what's saved before it has been read.
function ChangeTool({ persist, saved }: { persist: boolean; saved: Saved | null }) {
  // History stack: the last item is what's on screen. Undo moves it to `undone` so Redo can bring it back;
  // a new change clears `undone` (as in any editor). Nothing is sent to the server except the current theme
  // and this one request — no conversation history.
  const [history, setHistory] = useState<Step[]>(saved?.history ?? [FIRST_STEP]);
  const [undone, setUndone] = useState<Step[]>(saved?.undone ?? []);
  const [input, setInput] = useState(saved?.input ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retry: string | null } | null>(null);
  const adminKey = useSyncExternalStore(noSubscribe, getAdminKeySnapshot, () => null);

  useEffect(() => {
    if (persist) saveState(SAVED_KEYS.change, { history, undone, input });
  }, [persist, history, undone, input]);

  const current = history[history.length - 1] ?? FIRST_STEP;

  async function send(request: string) {
    const words = request.trim();
    if (loading || !words) return;
    setError(null);
    setLoading(true);
    const result = await postTool<{ theme: Theme; summary: string }>(
      "/api/theme",
      { request: words, current: current.theme },
      { adminKey, messages: THEME_MESSAGES },
    );
    setLoading(false);

    if (!result.ok) {
      setError({ message: result.message, retry: canRetry(result.code) ? words : null });
      return;
    }
    const theme = ThemeSchema.safeParse(result.data?.theme);
    if (!theme.success) {
      setError({ message: THEME_MESSAGES["not-understood"], retry: null });
      return;
    }
    const summary = typeof result.data.summary === "string" ? result.data.summary : null;
    // Keep the first step (the starting cover) when trimming very long histories.
    setHistory((h) => {
      const next = [...h, { theme: theme.data, asked: words, summary }];
      return next.length > MAX_STEPS ? [next[0], ...next.slice(next.length - MAX_STEPS + 1)] : next;
    });
    setUndone([]);
    setInput("");
  }

  function undo() {
    if (history.length <= 1) return;
    setError(null);
    setUndone((u) => [...u, history[history.length - 1]].slice(-MAX_STEPS));
    setHistory((h) => h.slice(0, -1));
  }

  function redo() {
    if (undone.length === 0) return;
    setError(null);
    setHistory((h) => [...h, undone[undone.length - 1]]);
    setUndone((u) => u.slice(0, -1));
  }

  function startOver() {
    clearSaved([SAVED_KEYS.change]);
    setHistory([FIRST_STEP]);
    setUndone([]);
    setInput("");
    setError(null);
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-6 sm:px-8 lg:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="rounded-full border-2 border-ink/10 bg-card px-4 py-2 text-lg font-semibold hover:bg-sand"
          >
            ← Home
          </Link>
          <h1 className="font-display text-4xl font-bold tracking-tight">③ Change it</h1>
        </div>
        <div className="flex items-center gap-3">
          {adminKey && (
            <span className="rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-paper" title="Admin key active">
              admin
            </span>
          )}
          <StartOverButton onConfirm={startOver} disabled={loading} />
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* ---------- Cover preview ---------- */}
        <section className="relative mx-auto w-full max-w-[26rem] lg:max-w-[calc((100dvh-10rem)*0.75)]" aria-live="polite">
          <Cover theme={current.theme} />
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-r-2xl bg-card/80">
              <span className="animate-pencil text-6xl" aria-hidden>
                🪄
              </span>
              <p className="font-display text-3xl font-bold">Changing…</p>
            </div>
          )}
        </section>

        {/* ---------- Ask, see what AI did, undo ---------- */}
        <section className="space-y-5">
          <form
            className="space-y-4 rounded-3xl bg-card p-6 shadow-sm"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <label className="block">
              <span className="mb-1.5 block text-xl font-bold">How should AI change the cover?</span>
              <span className="mb-3 block text-lg text-ink/70">Say it in one sentence.</span>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={input}
                  maxLength={MAX_FIELD_CHARS}
                  placeholder="Make it look like the ocean"
                  autoComplete="off"
                  onChange={(e) => setInput(e.target.value)}
                  className="min-w-0 flex-1 rounded-2xl border-2 border-sand bg-white px-4 py-3 text-lg placeholder:text-ink/35 focus:border-copper focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="rounded-full bg-copper px-8 py-3 text-2xl font-bold text-white shadow-md transition hover:bg-copper-dark disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Go
                </button>
              </div>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-ink/60">Ideas:</span>
              {IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setInput(idea)}
                  className="rounded-full border-2 border-sand bg-white px-3 py-1.5 text-base hover:border-copper/50"
                >
                  {idea}
                </button>
              ))}
            </div>
          </form>

          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-4 rounded-2xl bg-sun px-5 py-4 text-lg">
              <p className="flex-1 font-medium">{error.message}</p>
              {error.retry && (
                <button
                  type="button"
                  onClick={() => void send(error.retry!)}
                  disabled={loading}
                  className="rounded-full bg-ink px-6 py-2.5 font-semibold text-paper disabled:opacity-40"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {current.summary && (
            <div className="space-y-2 rounded-3xl bg-card p-6 text-lg shadow-sm">
              <p className="text-ink/60">You: “{current.asked}”</p>
              <p className="text-xl font-semibold">AI: {current.summary}</p>
              <p className="pt-1 text-ink/60">Does the cover match what AI said? If not, undo it.</p>
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={undo}
              disabled={history.length <= 1 || loading}
              className="flex-[2] rounded-full bg-ink px-6 py-4 text-xl font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-30"
            >
              ↩ Undo{history.length > 1 ? ` (${history.length - 1})` : ""}
            </button>
            {undone.length > 0 && (
              <button
                type="button"
                onClick={redo}
                disabled={loading}
                className="flex-1 rounded-full border-2 border-ink/15 bg-white px-6 py-4 text-xl font-bold transition disabled:cursor-not-allowed disabled:opacity-30"
              >
                Redo ↪
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
