/**
 * 거래처 포털(`/client`) 전용 JWT.
 * 오피스(`tokens.ts`)와 키를 분리해 동일 브라우저에서 두 세션을 섞지 않음.
 */

const ACCESS_KEY = "bf_client_access_token";
const REFRESH_KEY = "bf_client_refresh_token";

export function getClientAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACCESS_KEY);
}

export function getClientRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(REFRESH_KEY);
}

export function persistClientAuthTokens(tokens: {
  accessToken: string;
  refreshToken: string;
}): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ACCESS_KEY, tokens.accessToken);
  sessionStorage.setItem(REFRESH_KEY, tokens.refreshToken);
}

export function clearClientAuthTokens(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
}
