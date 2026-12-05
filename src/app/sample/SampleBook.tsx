"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Cover from "@/app/change/Cover";
import { SAMPLE_COVER, SAMPLE_COVER_PICTURE, SAMPLE_PAGES } from "@/lib/sample-book";

export default function SampleBook() {
  // 0 = cover, 1..n = pages
  const [at, setAt] = useState(0);
  const last = SAMPLE_PAGES.length;
  const page = at > 0 ? SAMPLE_PAGES[at - 1] : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") setAt((n) => Math.min(last, n + 1));
      if (e.key === "ArrowLeft") setAt((n) => Math.max(0, n - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 py-6 sm:px-8 lg:py-8">
      <header className="mb-6 flex items-center gap-4">
        <Link
          href="/"
          className="rounded-full border-2 border-ink/10 bg-card px-4 py-2 text-lg font-semibold hover:bg-sand"
        >
          ← Home
        </Link>
        <h1 className="font-display text-4xl font-bold tracking-tight">Our sample book</h1>
      </header>

      <div className="flex flex-1 items-center justify-center">
        {page === null ? (
          <div className="w-full max-w-[24rem] lg:max-w-[calc((100dvh-16rem)*0.75)]">
            <Cover theme={SAMPLE_COVER} picture={SAMPLE_COVER_PICTURE} />
          </div>
        ) : (
          <article className="grid w-full items-center gap-8 rounded-3xl bg-card p-6 shadow-sm lg:grid-cols-2 lg:p-10">
            <div className="mx-auto flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl bg-sand lg:max-w-[calc(100dvh-20rem)]">
              {page.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- static files from public/
                <img src={page.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xl text-ink/40">Picture coming soon</span>
              )}
            </div>
            <p className="font-display text-3xl leading-snug font-semibold lg:text-4xl">{page.text}</p>
          </article>
        )}
      </div>

      <nav className="mt-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setAt((n) => Math.max(0, n - 1))}
          disabled={at === 0}
          className="rounded-full bg-ink px-8 py-4 text-xl font-bold text-paper disabled:opacity-25"
        >
          ← Back
        </button>
        <span className="text-lg text-ink/60">{at === 0 ? "Cover" : `Page ${at} of ${last}`}</span>
        <button
          type="button"
          onClick={() => setAt((n) => Math.min(last, n + 1))}
          disabled={at === last}
          className="rounded-full bg-copper px-8 py-4 text-xl font-bold text-white disabled:opacity-25"
        >
          Next →
        </button>
      </nav>
    </main>
  );
}
