import { createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_HEADER = "x-admin-key";

/** True when the request carries the ADMIN_KEY. Admin requests skip rate limits and the daily count. */
export function isAdmin(req: Request): boolean {
  const expected = process.env.ADMIN_KEY;
  const given = req.headers.get(ADMIN_HEADER);
  if (!expected || !given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
