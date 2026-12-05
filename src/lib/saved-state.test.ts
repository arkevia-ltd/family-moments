import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  addVersion,
  clearSaved,
  emptyVersions,
  fixIndex,
  loadSaved,
  saveState,
  saveVersions,
  showVersion,
  updateCurrent,
  versionsSchema,
} from "./saved-state";

/** In-memory sessionStorage with an optional size cap (in characters). */
function fakeStore(capChars = Infinity) {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      let used = 0;
      for (const [key, val] of map) if (key !== k) used += key.length + val.length;
      if (used + k.length + v.length > capChars) throw new DOMException("full", "QuotaExceededError");
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  };
}

const throwingStore = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

const Schema = z.object({ name: z.string() });

describe("loadSaved / saveState", () => {
  it("round-trips valid data", () => {
    const s = fakeStore();
    expect(saveState("k", { name: "a" }, s)).toBe(true);
    expect(loadSaved("k", Schema, s)).toEqual({ name: "a" });
  });

  it("returns null and removes the key for broken JSON or the wrong shape", () => {
    const s = fakeStore();
    s.map.set("k", "{not json");
    expect(loadSaved("k", Schema, s)).toBeNull();
    expect(s.map.has("k")).toBe(false);
    s.map.set("k", JSON.stringify({ name: 5 }));
    expect(loadSaved("k", Schema, s)).toBeNull();
    expect(s.map.has("k")).toBe(false);
  });

  it("never throws when storage is missing or blocked", () => {
    expect(loadSaved("k", Schema, null)).toBeNull();
    expect(saveState("k", { name: "a" }, null)).toBe(false);
    expect(loadSaved("k", Schema, throwingStore)).toBeNull();
    expect(saveState("k", { name: "a" }, throwingStore)).toBe(false);
    expect(() => clearSaved(["k"], throwingStore)).not.toThrow();
  });

  it("returns false when storage is full", () => {
    expect(saveState("k", "x".repeat(100), fakeStore(50))).toBe(false);
  });
});

describe("versions", () => {
  it("adds and shows the newest, dropping the oldest past the cap", () => {
    let v = emptyVersions<number>();
    for (let i = 1; i <= 5; i++) v = addVersion(v, i, 3);
    expect(v).toEqual({ items: [3, 4, 5], index: 2 });
  });

  it("clamps the index", () => {
    expect(showVersion({ items: [1, 2], index: 0 }, 9).index).toBe(1);
    expect(showVersion({ items: [1, 2], index: 1 }, -3).index).toBe(0);
    expect(fixIndex({ items: [], index: 4 })).toEqual({ items: [], index: -1 });
    expect(fixIndex({ items: [1], index: Number.NaN }).index).toBe(0);
  });

  it("updates only the item on screen", () => {
    expect(updateCurrent({ items: ["a", "b"], index: 0 }, "z")).toEqual({ items: ["z", "b"], index: 0 });
    expect(updateCurrent({ items: [], index: -1 }, "z")).toEqual({ items: [], index: -1 });
  });

  it("schema rejects too many items and fixes a bad index", () => {
    const schema = versionsSchema(z.number(), 2);
    expect(schema.safeParse({ items: [1, 2, 3], index: 0 }).success).toBe(false);
    expect(schema.parse({ items: [1, 2], index: 7 })).toEqual({ items: [1, 2], index: 1 });
  });
});

describe("saveVersions", () => {
  it("saves everything when it fits", () => {
    const s = fakeStore();
    expect(saveVersions("p", { items: ["a", "b"], index: 0 }, { store: s })).toBe(2);
  });

  it("drops the oldest from storage until it fits, keeping the index on the same item", () => {
    const s = fakeStore(260);
    const big = (c: string) => c.repeat(100);
    const kept = saveVersions("p", { items: [big("a"), big("b"), big("c")], index: 2 }, { store: s });
    expect(kept).toBe(2);
    const saved = JSON.parse(s.map.get("p")!);
    expect(saved.items[saved.index]).toBe(big("c"));
  });

  it("stores at most maxStored, the newest ones", () => {
    const s = fakeStore();
    expect(saveVersions("p", { items: ["a", "b", "c"], index: 0 }, { maxStored: 2, store: s })).toBe(2);
    expect(JSON.parse(s.map.get("p")!)).toEqual({ items: ["b", "c"], index: 1 });
  });

  it("removes the key when not even one fits", () => {
    const s = fakeStore(10);
    s.map.set("p", "old");
    expect(saveVersions("p", { items: ["x".repeat(100)], index: 0 }, { store: s })).toBe(0);
    expect(s.map.has("p")).toBe(false);
  });
});
