"use client";

// Small shared pieces for the three tool pages: restore-after-mount, Start over, and Previous/Next.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * False during server render and hydration, true after. Pages render blank first, then remount with what
 * was saved in sessionStorage, so the server HTML and the first client render always match.
 */
export function useHasMounted(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

const ARM_MS = 4000;
const MIN_SECOND_TAP_MS = 600;

/**
 * Clears the page. Needs two separate taps ("Start over" → "Tap again to clear"), so a stray tap or a
 * quick double-tap doesn't wipe a family's work.
 */
export function StartOverButton({ onConfirm, disabled }: { onConfirm: () => void; disabled?: boolean }) {
  const [armedAt, setArmedAt] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function tap() {
    const now = Date.now();
    if (armedAt !== null && now - armedAt >= MIN_SECOND_TAP_MS) {
      if (timer.current) clearTimeout(timer.current);
      setArmedAt(null);
      onConfirm();
      return;
    }
    if (armedAt !== null) return; // too quick: treat as the same tap
    setArmedAt(now);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setArmedAt(null), ARM_MS);
  }

  const armed = armedAt !== null;
  return (
    <button
      type="button"
      onClick={tap}
      disabled={disabled}
      className={`rounded-full border-2 px-4 py-2 text-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
        armed ? "border-copper bg-sun" : "border-ink/10 bg-card hover:bg-sand"
      }`}
    >
      {armed ? "Tap again to clear" : "Start over"}
    </button>
  );
}

/** "← Previous · 2 of 3 · Next →". Shown only when there is more than one version. */
export function VersionNav({
  index,
  count,
  noun,
  onShow,
  disabled,
}: {
  index: number;
  count: number;
  noun: string;
  onShow: (index: number) => void;
  disabled?: boolean;
}) {
  if (count < 2) return null;
  const btn =
    "rounded-full border-2 border-sand bg-white px-5 py-2.5 text-lg font-semibold transition hover:border-copper/50 disabled:cursor-not-allowed disabled:opacity-35";
  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" className={btn} disabled={disabled || index <= 0} onClick={() => onShow(index - 1)}>
        ← Previous
      </button>
      <span className="text-lg text-ink/70">
        {noun} {index + 1} of {count}
      </span>
      <button type="button" className={btn} disabled={disabled || index >= count - 1} onClick={() => onShow(index + 1)}>
        Next →
      </button>
    </div>
  );
}
