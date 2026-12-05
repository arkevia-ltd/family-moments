"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { StartOverButton, useHasMounted, VersionNav } from "@/app/tool-controls";
import { getAdminKeySnapshot } from "@/lib/admin-client";
import { MAX_FIELD_CHARS } from "@/lib/draw-config";
import { canRetry, postTool } from "@/lib/post-tool";
import {
  addVersion,
  clearSaved,
  emptyVersions,
  loadSaved,
  SAVED_KEYS,
  saveState,
  showVersion,
  updateCurrent,
  versionsSchema,
  type Versions,
} from "@/lib/saved-state";
import { STORY_MESSAGES } from "@/lib/tool-messages";

const noSubscribe = () => () => {};
const MAX_STORIES = 20;

// Generous limits: these only guard against a corrupted save, families' edits are never cut.
const StoryVersion = z.object({ title: z.string().max(2000), story: z.string().max(20000) });
type StoryVersion = z.infer<typeof StoryVersion>;
const SavedSchema = z.object({
  telling: z.string().max(MAX_FIELD_CHARS),
  stories: versionsSchema(StoryVersion, MAX_STORIES),
});
type Saved = z.infer<typeof SavedSchema>;

export default function WriteClient() {
  // Render blank on the server and during hydration; then remount with whatever this tab saved.
  const mounted = useHasMounted();
  const saved = useMemo(() => (mounted ? loadSaved(SAVED_KEYS.write, SavedSchema) : null), [mounted]);
  return <WriteTool key={mounted ? "restored" : "initial"} persist={mounted} saved={saved} />;
}

// persist is false for the blank first render: it must not overwrite what's saved before it has been read.
function WriteTool({ persist, saved }: { persist: boolean; saved: Saved | null }) {
  const [telling, setTelling] = useState(saved?.telling ?? "");
  // Every "Write it" adds a version; edits change the version on screen. Nothing is overwritten.
  const [stories, setStories] = useState<Versions<StoryVersion>>(saved?.stories ?? emptyVersions());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retry: boolean } | null>(null);
  const adminKey = useSyncExternalStore(noSubscribe, getAdminKeySnapshot, () => null);

  useEffect(() => {
    if (persist) saveState(SAVED_KEYS.write, { telling, stories });
  }, [persist, telling, stories]);

  const current = stories.index >= 0 ? (stories.items[stories.index] ?? null) : null;
  const title = current?.title ?? "";
  const story = current ? current.story : null;
  const edit = (patch: Partial<StoryVersion>) =>
    setStories((v) => {
      const on = v.items[v.index];
      return on ? updateCurrent(v, { ...on, ...patch }) : v;
    });

  function startOver() {
    clearSaved([SAVED_KEYS.write]);
    setTelling("");
    setStories(emptyVersions());
    setError(null);
  }

  async function send() {
    if (loading || !telling.trim()) return;
    setError(null);
    setLoading(true);
    const result = await postTool<{ title: string; story: string }>(
      "/api/story",
      { telling },
      { adminKey, messages: STORY_MESSAGES },
    );
    setLoading(false);
    if (!result.ok) {
      setError({ message: result.message, retry: canRetry(result.code) });
      return;
    }
    const next = StoryVersion.safeParse({ title: String(result.data.title ?? ""), story: String(result.data.story ?? "") });
    if (!next.success || !next.data.story.trim()) {
      setError({ message: STORY_MESSAGES.failed, retry: true });
      return;
    }
    setStories((v) => addVersion(v, next.data, MAX_STORIES));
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
          <h1 className="font-display text-4xl font-bold tracking-tight">② Write it</h1>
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

      <div className="grid items-start gap-8 lg:grid-cols-2">
        {/* ---------- Tell ---------- */}
        <form
          className="space-y-4 rounded-3xl bg-card p-6 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-xl font-bold">Tell us what happened</span>
            <span className="mb-3 block text-lg text-ink/70">Grown-ups: type what your child says, in their words.</span>
            <textarea
              value={telling}
              maxLength={MAX_FIELD_CHARS}
              rows={7}
              placeholder="We went to the beach with Nana. We found a crab and it pinched Dad's toe!"
              onChange={(e) => setTelling(e.target.value)}
              className="w-full resize-none rounded-2xl border-2 border-sand bg-white px-4 py-3 text-lg leading-relaxed placeholder:text-ink/35 focus:border-copper focus:outline-none"
            />
            <span className="block text-right text-ink/50">
              {telling.length} / {MAX_FIELD_CHARS}
            </span>
          </label>
          <button
            type="submit"
            disabled={!telling.trim() || loading}
            className="w-full rounded-full bg-copper px-8 py-4 text-2xl font-bold text-white shadow-md transition hover:bg-copper-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Writing…" : story ? "Write it again" : "Write it"}
          </button>
        </form>

        {/* ---------- Story: check and fix ---------- */}
        <section className="space-y-5" aria-live="polite">
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-4 rounded-2xl bg-sun px-5 py-4 text-lg">
              <p className="flex-1 font-medium">{error.message}</p>
              {error.retry && (
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={loading}
                  className="rounded-full bg-ink px-6 py-2.5 font-semibold text-paper disabled:opacity-40"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          <div className="relative min-h-80 rounded-3xl border-2 border-sand bg-card p-6 shadow-sm">
            {story === null ? (
              !loading && <p className="py-24 text-center text-xl text-ink/45">Your story will appear here.</p>
            ) : (
              <div className="space-y-4">
                <label className="block">
                  <span className="sr-only">Title</span>
                  <input
                    type="text"
                    value={title}
                    maxLength={2000}
                    onChange={(e) => edit({ title: e.target.value })}
                    className="w-full rounded-xl border-2 border-transparent bg-transparent px-2 py-1 font-display text-3xl font-bold hover:border-sand focus:border-copper focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="sr-only">Story</span>
                  <textarea
                    value={story}
                    maxLength={20000}
                    rows={8}
                    onChange={(e) => edit({ story: e.target.value })}
                    className="w-full resize-y rounded-2xl border-2 border-sand bg-white px-4 py-3 text-xl leading-relaxed focus:border-copper focus:outline-none"
                  />
                </label>
              </div>
            )}
            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-3xl bg-card/85">
                <span className="animate-pencil text-6xl" aria-hidden>
                  ✍️
                </span>
                <p className="font-display text-3xl font-bold">Writing…</p>
              </div>
            )}
          </div>

          <VersionNav
            index={stories.index}
            count={stories.items.length}
            noun="Story"
            onShow={(i) => setStories((v) => showVersion(v, i))}
            disabled={loading}
          />

          {story !== null && (
            <div className="rounded-3xl bg-blush px-6 py-5 text-xl">
              <p className="font-bold">Did AI add anything that didn’t happen? Fix it!</p>
              <p className="mt-1 text-lg text-ink/70">Tap the story to change the words.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
