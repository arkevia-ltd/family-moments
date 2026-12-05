"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { StartOverButton, useHasMounted, VersionNav } from "@/app/tool-controls";
import { getAdminKeySnapshot } from "@/lib/admin-client";
import { DRAW_FIELDS, MAX_FIELD_CHARS, MAX_REDRAWS, MAX_TOTAL_CHARS, type DrawFieldKey } from "@/lib/draw-config";
import { DRAW_MESSAGES, type DrawErrorCode } from "@/lib/draw-messages";
import { deviceHeaders } from "@/lib/device-id";
import {
  addVersion,
  clearSaved,
  emptyVersions,
  loadSaved,
  SAVED_KEYS,
  saveState,
  saveVersions,
  showVersion,
  versionsSchema,
  type Versions,
} from "@/lib/saved-state";

type StyleOption = { id: string; label: string; emoji?: string };
type Kind = "draw" | "redraw";

const CLIENT_TIMEOUT_MS = 45_000;
// Pictures kept on the page (each about 0.7 MB as text). Storage keeps only the newest few: iPad Safari allows
// about 5 MB per site and Write it / Change it need room too.
const MAX_PICTURES = 8;
const MAX_STORED_PICTURES = 3;
const noSubscribe = () => () => {};
const EMPTY_FIELDS = Object.fromEntries(DRAW_FIELDS.map((f) => [f.key, ""])) as Record<DrawFieldKey, string>;
const MIMES = ["image/jpeg", "image/png", "image/webp"] as const;

// One drawn picture and the fixes that led to it (its redraw chain).
const PictureSchema = z.object({
  base64: z.string().min(1).regex(/^[A-Za-z0-9+/]+=*$/),
  mime: z.enum(MIMES),
  fixes: z.array(z.string().max(MAX_FIELD_CHARS)).max(MAX_REDRAWS),
});
type DrawnPicture = z.infer<typeof PictureSchema>;
const PicturesSchema = versionsSchema(PictureSchema, MAX_PICTURES);

const FormSchema = z.object({
  fields: z.record(z.string(), z.string().max(MAX_FIELD_CHARS)),
  style: z.string(),
  fixInput: z.string().max(MAX_FIELD_CHARS),
});
type DrawForm = { fields: Record<DrawFieldKey, string>; style: string; fixInput: string };

type View = { dataUrl: string; ext: string };

function toView(p: DrawnPicture): View {
  return { dataUrl: `data:${p.mime};base64,${p.base64}`, ext: p.mime === "image/png" ? "png" : p.mime === "image/webp" ? "webp" : "jpg" };
}

/** Upstream sometimes says image/jpg; anything not png/webp is treated as JPEG (browsers sniff the bytes anyway). */
function normaliseMime(m: unknown): (typeof MIMES)[number] {
  return m === "image/png" || m === "image/webp" ? m : "image/jpeg";
}

/**
 * Made at the moment Download is tapped, so it can never be a URL that was already freed (the page may be
 * hidden and shown again when going Home and back). Freed a minute later. Falls back to the data URL.
 */
function pointAtFreshBlobUrl(e: React.MouseEvent<HTMLAnchorElement>, p: DrawnPicture) {
  try {
    const bytes = Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: p.mime }));
    e.currentTarget.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    // keep the data URL already in href
  }
}

function loadForm(styles: StyleOption[]): DrawForm | null {
  const saved = loadSaved(SAVED_KEYS.drawForm, FormSchema);
  if (!saved) return null;
  const fields = { ...EMPTY_FIELDS };
  for (const f of DRAW_FIELDS) fields[f.key] = saved.fields[f.key] ?? "";
  // A style removed since it was saved falls back to the first one.
  const style = styles.some((s) => s.id === saved.style) ? saved.style : (styles[0]?.id ?? "");
  return { fields, style, fixInput: saved.fixInput };
}

export default function DrawClient({ styles }: { styles: StyleOption[] }) {
  // Render blank on the server and during hydration; then remount with whatever this tab saved.
  const mounted = useHasMounted();
  const saved = useMemo(
    () => (mounted ? { form: loadForm(styles), pictures: loadSaved(SAVED_KEYS.drawPictures, PicturesSchema) } : null),
    [mounted, styles],
  );
  return <DrawTool key={mounted ? "restored" : "initial"} persist={mounted} styles={styles} savedForm={saved?.form ?? null} savedPictures={saved?.pictures ?? null} />;
}

function DrawTool({
  persist,
  styles,
  savedForm,
  savedPictures,
}: {
  /** False for the blank first render: it must not overwrite what's saved before it has been read. */
  persist: boolean;
  styles: StyleOption[];
  savedForm: DrawForm | null;
  savedPictures: Versions<DrawnPicture> | null;
}) {
  const [fields, setFields] = useState(savedForm?.fields ?? EMPTY_FIELDS);
  const [style, setStyle] = useState(savedForm?.style ?? styles[0]?.id ?? "");
  const [fixInput, setFixInput] = useState(savedForm?.fixInput ?? "");
  const [pictures, setPictures] = useState<Versions<DrawnPicture>>(savedPictures ?? emptyVersions());
  const [loading, setLoading] = useState<Kind | null>(null);
  const [error, setError] = useState<{ message: string; retry: Kind | null } | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Admin key: open /draw#admin=KEY once on your own device; #admin=off clears it.
  const adminKey = useSyncExternalStore(noSubscribe, getAdminKeySnapshot, () => null);
  const isTouch = useSyncExternalStore(noSubscribe, () => navigator.maxTouchPoints > 0, () => false);

  // Save as things change. The form is small and saved on every keystroke; pictures only when they change.
  useEffect(() => {
    if (persist) saveState(SAVED_KEYS.drawForm, { fields, style, fixInput });
  }, [persist, fields, style, fixInput]);
  useEffect(() => {
    if (persist) saveVersions(SAVED_KEYS.drawPictures, pictures, { maxStored: MAX_STORED_PICTURES });
  }, [persist, pictures]);

  const current = pictures.index >= 0 ? (pictures.items[pictures.index] ?? null) : null;
  const view = useMemo(() => (current ? toView(current) : null), [current]);

  const fixes = current?.fixes ?? [];
  const redrawsLeft = MAX_REDRAWS - fixes.length;
  const hasAnyField = Object.values(fields).some((v) => v.trim() !== "");

  function startOver() {
    clearSaved([SAVED_KEYS.drawForm, SAVED_KEYS.drawPictures]);
    setFields(EMPTY_FIELDS);
    setStyle(styles[0]?.id ?? "");
    setFixInput("");
    setPictures(emptyVersions());
    setError(null);
  }

  async function send(kind: Kind) {
    if (loading) return;
    const pendingFix = fixInput.trim();
    if (kind === "redraw" && (!pendingFix || redrawsLeft <= 0)) return;
    const sentFixes = kind === "redraw" ? [...fixes, pendingFix] : [];

    const total = [...Object.values(fields), ...sentFixes].reduce((n, s) => n + s.trim().length, 0);
    if (total > MAX_TOTAL_CHARS) {
      setError({ message: DRAW_MESSAGES["too-long"], retry: null });
      return;
    }

    setError(null);
    setLoading(kind);
    if (!current) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });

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

      const ok = PictureSchema.safeParse({ base64: data?.base64, mime: normaliseMime(data?.mime), fixes: sentFixes });
      if (!res.ok || !ok.success) {
        const code = (data?.error as DrawErrorCode) ?? "failed";
        const canRetry = !["empty", "too-long", "invalid"].includes(code);
        setError({ message: data?.message ?? DRAW_MESSAGES.failed, retry: canRetry ? kind : null });
        return;
      }

      // Every new picture is added, never replacing an earlier one: ← Previous gets back to it.
      setPictures((v) => addVersion(v, ok.data, MAX_PICTURES));
      if (kind === "redraw") setFixInput("");
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } catch (e) {
      const timedOut = (e as Error)?.name === "AbortError";
      setError({ message: DRAW_MESSAGES[timedOut ? "timeout" : "network"], retry: kind });
    } finally {
      clearTimeout(timer);
      setLoading(null);
    }
  }

  // On wide screens the page is exactly one screen tall: the picture takes whatever height is left.
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-6 sm:px-8 lg:flex lg:h-dvh lg:flex-col lg:py-5">
      <header className="mb-6 lg:mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="rounded-full border-2 border-ink/10 bg-card px-4 py-2 text-lg font-semibold hover:bg-sand"
          >
            ← Home
          </Link>
          <h1 className="font-display text-4xl font-bold tracking-tight">① Draw it</h1>
        </div>
        <div className="flex items-center gap-3">
          {adminKey && (
            <span className="rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-paper" title="Admin key active">
              admin
            </span>
          )}
          <StartOverButton onConfirm={startOver} disabled={loading !== null} />
        </div>
      </header>

      <div className="grid gap-8 lg:min-h-0 lg:flex-1 lg:grid-cols-2">
        {/* ---------- Describe ---------- */}
        <form
          className="space-y-4 rounded-3xl bg-card p-6 shadow-sm lg:space-y-3 lg:self-start lg:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void send("draw");
          }}
        >
          <p className="text-lg text-ink/75">Tell AI what to draw. The more you say, the better it gets!</p>

          {DRAW_FIELDS.map((f) => (
            <label key={f.key} className="block lg:grid lg:grid-cols-[11rem_1fr] lg:items-center lg:gap-3">
              <span className="mb-1.5 block text-lg font-semibold lg:mb-0 lg:whitespace-nowrap">{f.label}</span>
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
            className="w-full rounded-full bg-copper px-8 py-4 text-2xl font-bold text-white lg:py-3 shadow-md transition hover:bg-copper-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading === "draw" ? "Drawing…" : "Draw it"}
          </button>
          {!hasAnyField && <p className="text-center text-ink/60">Fill in at least one box to start.</p>}
        </form>

        {/* ---------- Picture, check, redraw, download ---------- */}
        <section ref={resultRef} className="scroll-mt-4 space-y-5 lg:flex lg:min-h-0 lg:flex-col lg:space-y-3" aria-live="polite">
          <div className="lg:min-h-0 lg:flex-1 lg:[container-type:size]">
            <div className="relative mx-auto flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border-2 border-sand bg-card shadow-sm lg:w-[min(100cqw,100cqh)]">
              {view ? (
                // eslint-disable-next-line @next/next/no-img-element -- generated data URL; must stay long-press-savable on iPad
                <img
                  src={view.dataUrl}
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

          <VersionNav
            index={pictures.index}
            count={pictures.items.length}
            noun="Picture"
            onShow={(i) => setPictures((v) => showVersion(v, i))}
            disabled={loading !== null}
          />

          {view && (
            <>
              {isTouch && (
                <p className="text-center text-ink/60">Tip: press and hold the picture to save it.</p>
              )}

              <div className="space-y-3 rounded-3xl bg-card p-6 shadow-sm lg:p-5">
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
                    className="flex-1 rounded-full bg-ink px-6 py-4 text-xl lg:py-3 font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {loading === "redraw"
                      ? "Drawing…"
                      : redrawsLeft > 0
                        ? `Redraw (${redrawsLeft} left)`
                        : "No redraws left"}
                  </button>
                  <a
                    href={view.dataUrl}
                    download={`family-moments-drawing.${view.ext}`}
                    onClick={(e) => current && pointAtFreshBlobUrl(e, current)}
                    className="flex-1 rounded-full bg-mint px-6 py-4 lg:py-3 text-center text-xl font-bold ring-2 ring-ink/10 transition hover:ring-ink/25"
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
