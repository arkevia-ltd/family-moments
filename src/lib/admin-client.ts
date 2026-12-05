// Browser side of the admin bypass. The key travels in the URL hash (never sent to the server or logged),
// is saved in localStorage on that one device, and the hash is wiped from the address bar straight away.
//   /draw#admin=YOUR_KEY   → turn on
//   /draw#admin=off        → turn off

export const ADMIN_STORAGE_KEY = "fm-admin-key";

/** Never throws: blocked storage (e.g. Safari "Block All Cookies") or a mistyped hash just means "not admin". */
export function readAdminKeyFromHash(): string | null {
  try {
    const match = window.location.hash.match(/^#admin=(.+)$/);
    if (match) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      const value = decodeURIComponent(match[1]);
      if (value === "off") localStorage.removeItem(ADMIN_STORAGE_KEY);
      else localStorage.setItem(ADMIN_STORAGE_KEY, value);
    }
    return localStorage.getItem(ADMIN_STORAGE_KEY);
  } catch {
    return null;
  }
}

let cached: string | null | undefined;

/** Reads the hash once per page load, then returns the cached key. For useSyncExternalStore. */
export function getAdminKeySnapshot(): string | null {
  if (cached === undefined) cached = readAdminKeyFromHash();
  return cached;
}
