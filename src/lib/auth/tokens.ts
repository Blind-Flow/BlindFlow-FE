/**
 * 클라이언트 전용 JWT 보관.
 * - 서버가 JSON으로 access/refresh를 내려줄 때의 기본 패턴.
 * - sessionStorage: 탭 단위, 브라우저 종료 시 정리에 유리 (localStorage보다 노출 기간 짧음).
 * - XSS에 토큰이 노출될 수 있으므로, 장기적으로는 Route Handler + HttpOnly 쿠키 권장.
 */

const ACCESS_KEY = "bf_access_token";
const REFRESH_KEY = "bf_refresh_token";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(REFRESH_KEY);
}

export function persistAuthTokens(tokens: {
  accessToken: string;
  refreshToken: string;
}): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ACCESS_KEY, tokens.accessToken);
  sessionStorage.setItem(REFRESH_KEY, tokens.refreshToken);
}

export function clearAuthTokens(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
}
