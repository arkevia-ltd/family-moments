// Browser only (safe to import anywhere). Keeps each tool's work in sessionStorage so a refresh, the Home
// button or a back-swipe doesn't lose it. Closing the tab clears it, so nothing is left for the next family
// on a shared iPad. Nothing here goes to the server.
//
// Every read is validated; anything unreadable is thrown away and the page starts blank instead of crashing.
// Every write is best-effort: if storage is full or blocked, the page keeps working, it just isn't saved.

import { z } from "zod";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // blocked (some private modes)
  }
}

export const SAVED_KEYS = {
  drawForm: "fm-draw-form-v1",
  drawPictures: "fm-draw-pictures-v1",
  write: "fm-write-v1",
  change: "fm-change-v1",
} as const;

export function loadSaved<T>(key: string, schema: z.ZodType<T>, store: Store | null = browserStore()): T | null {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (raw === null) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
  } catch {
    // unreadable: fall through and drop it
  }
  try {
    store.removeItem(key);
  } catch {
    // ignore
  }
  return null;
}

/** Returns false when it couldn't be saved (full or blocked). Never throws. */
export function saveState(key: string, value: unknown, store: Store | null = browserStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearSaved(keys: string[], store: Store | null = browserStore()): void {
  if (!store) return;
  for (const k of keys) {
    try {
      store.removeItem(k);
    } catch {
      // ignore
    }
  }
}

// ---------- Versions: a list of results with one on screen. Nothing is ever overwritten. ----------

export type Versions<T> = { items: T[]; index: number };

export function emptyVersions<T>(): Versions<T> {
  return { items: [], index: -1 };
}

/** Index pointing at a real item (or -1 when empty). */
export function fixIndex<T>(v: Versions<T>): Versions<T> {
  if (v.items.length === 0) return { items: [], index: -1 };
  const index = Number.isInteger(v.index) ? Math.min(Math.max(v.index, 0), v.items.length - 1) : v.items.length - 1;
  return { items: v.items, index };
}

/** Adds a new result and shows it. Keeps at most `max`, dropping the oldest. */
export function addVersion<T>(v: Versions<T>, item: T, max: number): Versions<T> {
  const items = [...v.items, item].slice(-Math.max(1, max));
  return { items, index: items.length - 1 };
}

export function showVersion<T>(v: Versions<T>, index: number): Versions<T> {
  return fixIndex({ items: v.items, index });
}

/** Replaces the item on screen (e.g. the family edited the story). */
export function updateCurrent<T>(v: Versions<T>, item: T): Versions<T> {
  if (v.index < 0 || v.index >= v.items.length) return v;
  const items = v.items.slice();
  items[v.index] = item;
  return { items, index: v.index };
}

export function versionsSchema<T>(item: z.ZodType<T>, max: number) {
  return z
    .object({ items: z.array(item).max(max), index: z.number() })
    .transform((v) => fixIndex(v as Versions<T>));
}

/**
 * Saves versions, dropping the oldest ones from storage (not from the page) until it fits.
 * Pictures are big; this keeps as many as the browser allows. Returns how many were saved.
 */
export function saveVersions<T>(
  key: string,
  v: Versions<T>,
  { maxStored = Infinity, store = browserStore() }: { maxStored?: number; store?: Store | null } = {},
): number {
  if (!store) return 0;
  const n = v.items.length;
  for (let keep = Math.min(n, maxStored); keep >= 1; keep--) {
    const items = v.items.slice(n - keep);
    let index = v.index - (n - keep);
    if (index < 0) index = items.length - 1;
    if (saveState(key, { items, index }, store)) return keep;
  }
  clearSaved([key], store);
  return 0;
}
