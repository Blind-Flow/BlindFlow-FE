// =============================================================================
// Auth API — POST /auth/login, POST /auth/reissue, POST /auth/logout
// =============================================================================

import {
  refreshWithRefreshToken,
  tryRefreshSession,
} from "@/lib/auth/refreshSession";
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
 * (`fetcher`를 거치지 않고 재발급만 수행 — 자동 갱신과 동일 경로)
 */
export function reissueWithRefreshToken(
  refreshToken: string
): Promise<LoginResult> {
  return refreshWithRefreshToken(refreshToken);
}

/** sessionStorage의 refresh로 재발급 후, 새 access/refresh를 저장하고 반환 */
export function reissue(): Promise<LoginResult> {
  return tryRefreshSession();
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
