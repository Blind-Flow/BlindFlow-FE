import { getAccessToken } from "@/lib/auth/tokens";

/** 서명 검증 없이 JWT payload만 디코딩 (UI 판단용). 실패 시 null. */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * `exp`가 지났거나 `skewMs` 안에 만료되면 true.
 * `exp`를 읽을 수 없으면 false — 판단은 서버에 맡김.
 */
export function isJwtExpiringSoon(token: string, skewMs = 0): boolean {
  const exp = decodeJwtPayload(token)?.exp;
  if (typeof exp !== "number" || !Number.isFinite(exp)) return false;
  return exp * 1000 - skewMs <= Date.now();
}

/** Best-effort user id from office JWT for UI gating (author-only delete). */
export function getOfficeUserIdFromToken(): number | null {
  const token = getAccessToken();
  if (!token) return null;
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const candidates = [payload.userId, payload.user_id, payload.id, payload.sub];
  for (const c of candidates) {
    if (typeof c === "number" && Number.isFinite(c)) return c;
    if (typeof c === "string" && /^\d+$/.test(c.trim())) {
      return parseInt(c.trim(), 10);
    }
  }
  return null;
}
