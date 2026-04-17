// =============================================================================
// Auth API — POST /auth/login, POST /auth/reissue, POST /auth/logout
// =============================================================================

import { persistAuthTokens, getRefreshToken } from "@/lib/auth/tokens";
import { officeFetcher } from "./office";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
}

export function login(body: LoginRequest): Promise<LoginResult> {
  return officeFetcher<LoginResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/**
 * 토큰 재발급. 서버는 `Authorization: Bearer <refreshToken>` 헤더를 기대함.
 * (요청에 명시한 Authorization이 있으면 fetcher는 access 토큰을 덮어쓰지 않음.)
 */
export function reissueWithRefreshToken(
  refreshToken: string
): Promise<LoginResult> {
  return officeFetcher<LoginResult>("/auth/reissue", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${refreshToken}`,
    },
  });
}

/** sessionStorage의 refresh로 재발급 후, 새 access/refresh를 저장하고 반환 */
export function reissue(): Promise<LoginResult> {
  const refresh = getRefreshToken();
  if (!refresh) {
    return Promise.reject(new Error("Refresh token이 없습니다."));
  }
  return reissueWithRefreshToken(refresh).then((tokens) => {
    persistAuthTokens(tokens);
    return tokens;
  });
}

/**
 * 로그아웃. `Authorization: Bearer <accessToken>` — fetcher가 access 토큰을 자동 첨부.
 * `result`는 문자열(서버 메시지 등).
 */
export function logout(): Promise<string> {
  return officeFetcher<string>("/auth/logout", {
    method: "POST",
  });
}
