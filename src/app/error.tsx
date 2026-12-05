"use client";

// Friendly fallback if a page ever throws while rendering, so families never see a technical error page.
// "Try again" re-renders the page; if that doesn't help, "Start fresh" clears this tab's saved work and reloads.

import Link from "next/link";
import { clearSaved, SAVED_KEYS } from "@/lib/saved-state";

export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <span className="text-6xl" aria-hidden>
        🙈
      </span>
      <h1 className="font-display text-4xl font-bold">Oops, something went wrong.</h1>
      <p className="text-xl text-ink/70">Let’s try that again.</p>
      <div className="flex w-full flex-col gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-full bg-copper px-8 py-4 text-2xl font-bold text-white shadow-md hover:bg-copper-dark"
        >
          Try again
        </button>
        <button
          type="button"
          onClick={() => {
            clearSaved(Object.values(SAVED_KEYS));
            window.location.reload();
          }}
          className="rounded-full border-2 border-ink/10 bg-card px-8 py-3 text-xl font-semibold hover:bg-sand"
        >
          Start fresh
        </button>
        <p className="-mt-1 text-ink/60">Start fresh clears what you made on this page.</p>
        <Link href="/" className="py-2 text-lg font-semibold text-ink/70 underline">
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
