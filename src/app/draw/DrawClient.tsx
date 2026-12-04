"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getAdminKeySnapshot } from "@/lib/admin-client";
import { DRAW_FIELDS, MAX_FIELD_CHARS, MAX_REDRAWS, MAX_TOTAL_CHARS, type DrawFieldKey } from "@/lib/draw-config";
import { DRAW_MESSAGES, type DrawErrorCode } from "@/lib/draw-messages";
import { deviceHeaders } from "@/lib/device-id";

type StyleOption = { id: string; label: string; emoji?: string };
type Picture = { dataUrl: string; blobUrl: string; ext: string };
type Kind = "draw" | "redraw";

const CLIENT_TIMEOUT_MS = 45_000;
const noSubscribe = () => () => {};
const EMPTY_FIELDS = Object.fromEntries(DRAW_FIELDS.map((f) => [f.key, ""])) as Record<DrawFieldKey, string>;

function toPicture(base64: string, mime: string): Picture {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: mime });
  return {
    dataUrl: `data:${mime};base64,${base64}`,
    blobUrl: URL.createObjectURL(blob),
    ext: mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg",
  };
}

export default function DrawClient({ styles }: { styles: StyleOption[] }) {
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [style, setStyle] = useState(styles[0]?.id ?? "");
  const [loading, setLoading] = useState<Kind | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [fixes, setFixes] = useState<string[]>([]);
  const [fixInput, setFixInput] = useState("");
  const [error, setError] = useState<{ message: string; retry: Kind | null } | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Admin key: open /draw#admin=KEY once on your own device; #admin=off clears it.
  const adminKey = useSyncExternalStore(noSubscribe, getAdminKeySnapshot, () => null);
  const isTouch = useSyncExternalStore(noSubscribe, () => navigator.maxTouchPoints > 0, () => false);

  // Free the previous blob URL whenever the picture changes.
  useEffect(() => {
    return () => {
      if (picture) URL.revokeObjectURL(picture.blobUrl);
    };
  }, [picture]);

  const redrawsLeft = MAX_REDRAWS - fixes.length;
  const hasAnyField = Object.values(fields).some((v) => v.trim() !== "");

  async function send(kind: Kind) {
    if (loading) return;
    const pendingFix = fixInput.trim();
    const sentFixes = kind === "redraw" ? [...fixes, pendingFix] : [];

    const total = [...Object.values(fields), ...sentFixes].reduce((n, s) => n + s.trim().length, 0);
    if (total > MAX_TOTAL_CHARS) {
      setError({ message: DRAW_MESSAGES["too-long"], retry: null });
      return;
    }

    setError(null);
    setLoading(kind);
    if (!picture) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    try {
      const res = await fetch("/api/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...deviceHeaders(), ...(adminKey ? { "x-admin-key": adminKey } : {}) },
        body: JSON.stringify({ ...fields, style, fixes: sentFixes }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.base64) {
        const code = (data?.error as DrawErrorCode) ?? "failed";
        const canRetry = !["empty", "too-long", "invalid"].includes(code);
        setError({ message: data?.message ?? DRAW_MESSAGES.failed, retry: canRetry ? kind : null });
        return;
      }

      setPicture(toPicture(data.base64, data.mime ?? "image/jpeg"));
      if (kind === "redraw") {
        setFixes(sentFixes);
        setFixInput("");
      } else {
        setFixes([]);
      }
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } catch (e) {
      const timedOut = (e as Error)?.name === "AbortError";
      setError({ message: DRAW_MESSAGES[timedOut ? "timeout" : "network"], retry: kind });
    } finally {
      clearTimeout(timer);
      setLoading(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-6 sm:px-8 lg:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="rounded-full border-2 border-ink/10 bg-card px-4 py-2 text-lg font-semibold hover:bg-sand"
          >
            ← Home
          </Link>
          <h1 className="font-display text-4xl font-bold tracking-tight">① Draw it</h1>
        </div>
        {adminKey && (
          <span className="rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-paper" title="Admin key active">
            admin
          </span>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* ---------- Describe ---------- */}
        <form
          className="space-y-4 rounded-3xl bg-card p-6 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void send("draw");
          }}
        >
          <p className="text-lg text-ink/75">Tell AI what to draw. The more you say, the better it gets!</p>

          {DRAW_FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1.5 block text-lg font-semibold">{f.label}</span>
              <input
                type="text"
                value={fields[f.key]}
                maxLength={MAX_FIELD_CHARS}
                placeholder={f.placeholder}
                autoComplete="off"
                onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="w-full rounded-2xl border-2 border-sand bg-white px-4 py-2.5 text-lg placeholder:text-ink/35 focus:border-copper focus:outline-none"
              />
            </label>
          ))}

          <fieldset>
            <legend className="mb-2 text-lg font-semibold">Pick a style</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {styles.map((s) => {
                const on = s.id === style;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setStyle(s.id)}
                    className={`flex min-h-16 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-2xl border-2 px-1 py-2 text-base font-semibold transition ${
                      on ? "border-copper bg-blush shadow-inner" : "border-sand bg-white hover:border-copper/50"
                    }`}
                  >
                    {s.emoji && (
                      <span className="text-2xl leading-none" aria-hidden>
                        {s.emoji}
                      </span>
                    )}
                    {s.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={!hasAnyField || loading !== null}
            className="w-full rounded-full bg-copper px-8 py-4 text-2xl font-bold text-white shadow-md transition hover:bg-copper-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading === "draw" ? "Drawing…" : "Draw it"}
          </button>
          {!hasAnyField && <p className="text-center text-ink/60">Fill in at least one box to start.</p>}
        </form>

        {/* ---------- Picture, check, redraw, download ---------- */}
        <section ref={resultRef} className="scroll-mt-4 space-y-5" aria-live="polite">
          <div className="relative mx-auto flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border-2 border-sand bg-card shadow-sm lg:max-w-[calc(100dvh-18rem)]">
            {picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL; must stay long-press-savable on iPad
              <img
                src={picture.dataUrl}
                alt="The picture AI drew from your description"
                className="h-full w-full object-contain"
              />
            ) : (
              !loading && (
                <p className="px-8 text-center text-xl text-ink/45">Your picture will appear here.</p>
              )
            )}
            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-card/85">
                <span className="animate-pencil text-6xl" aria-hidden>
                  ✏️
                </span>
                <p className="font-display text-3xl font-bold">Drawing…</p>
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-4 rounded-2xl bg-sun px-5 py-4 text-lg">
              <p className="flex-1 font-medium">{error.message}</p>
              {error.retry && (
                <button
                  type="button"
                  onClick={() => void send(error.retry!)}
                  disabled={loading !== null}
                  className="rounded-full bg-ink px-6 py-2.5 font-semibold text-paper disabled:opacity-40"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {picture && (
            <>
              {isTouch && (
                <p className="text-center text-ink/60">Tip: press and hold the picture to save it.</p>
              )}

              <div className="space-y-3 rounded-3xl bg-card p-6 shadow-sm">
                <label className="block">
                  <span className="mb-1.5 block text-xl font-bold">Did AI get anything wrong?</span>
                  <input
                    type="text"
                    value={fixInput}
                    maxLength={MAX_FIELD_CHARS}
                    disabled={redrawsLeft <= 0}
                    placeholder={redrawsLeft > 0 ? "There are 3 kids — there should only be 2" : ""}
                    autoComplete="off"
                    onChange={(e) => setFixInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && fixInput.trim() && redrawsLeft > 0) {
                        e.preventDefault();
                        void send("redraw");
                      }
                    }}
                    className="w-full rounded-2xl border-2 border-sand bg-white px-4 py-3 text-lg placeholder:text-ink/35 focus:border-copper focus:outline-none disabled:bg-sand/50"
                  />
                </label>

                {fixes.length > 0 && (
                  <ul className="space-y-1 text-ink/70">
                    {fixes.map((f, i) => (
                      <li key={i}>✓ You told AI: “{f}”</li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void send("redraw")}
                    disabled={redrawsLeft <= 0 || !fixInput.trim() || loading !== null}
                    className="flex-1 rounded-full bg-ink px-6 py-4 text-xl font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {loading === "redraw"
                      ? "Drawing…"
                      : redrawsLeft > 0
                        ? `Redraw (${redrawsLeft} left)`
                        : "No redraws left"}
                  </button>
                  <a
                    href={picture.blobUrl}
                    download={`family-moments-drawing.${picture.ext}`}
                    className="flex-1 rounded-full bg-mint px-6 py-4 text-center text-xl font-bold ring-2 ring-ink/10 transition hover:ring-ink/25"
                  >
                    Download
                  </a>
                </div>
                {redrawsLeft > 0 && !fixInput.trim() && (
                  <p className="text-ink/60">Say what to fix, then press Redraw.</p>
                )}
                {redrawsLeft <= 0 && (
                  <p className="text-ink/60">Happy with it? Download it! Or change your words and press Draw it.</p>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
