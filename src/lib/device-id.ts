// Browser only. A random id for this tab, used by the server's per-device rate limit.
// Kept in sessionStorage: survives a refresh (so refreshing doesn't reset the limit), gone when the tab closes,
// so nothing is left on a shared library iPad. Contains nothing about the family.

const KEY = "fm-device-id";

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

let memoryId: string | null = null;

export function getDeviceId(): string {
  try {
    let id = sessionStorage.getItem(KEY);
    if (!id) {
      id = randomId();
      sessionStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Storage blocked (e.g. some private modes): fall back to an id for this page load only.
    memoryId ??= randomId();
    return memoryId;
  }
}

/** Header to add to every tool request. */
export function deviceHeaders(): Record<string, string> {
  return { "x-device-id": getDeviceId() };
}
