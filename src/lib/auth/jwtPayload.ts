import { getAccessToken } from "@/lib/auth/tokens";

/** Best-effort user id from office JWT for UI gating (author-only delete). */
export function getOfficeUserIdFromToken(): number | null {
  const token = getAccessToken();
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    const payload = JSON.parse(json) as Record<string, unknown>;
    const candidates = [payload.userId, payload.user_id, payload.id, payload.sub];
    for (const c of candidates) {
      if (typeof c === "number" && Number.isFinite(c)) return c;
      if (typeof c === "string" && /^\d+$/.test(c.trim())) {
        return parseInt(c.trim(), 10);
      }
    }
  } catch {
    return null;
  }
  return null;
}
