// =============================================================================
// Auth API — POST /auth/login, POST /auth/reissue, POST /auth/logout,
//            POST /auth/change-password
// Public (no token): forgot/reset — see @/lib/api/publicAuth
// =============================================================================

import {
  refreshWithRefreshToken,
  tryRefreshSession,
} from "@/lib/auth/refreshSession";
import { clearClientAuthTokens } from "@/lib/auth/clientTokens";
import type { BaseResponse } from "@/types/api";
import { clientFetcher } from "./clientFetcher";
import { officeFetcher } from "./office";
import { PublicAuthApiError } from "./publicAuth";

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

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
 * POST /auth/login — `Authorization`을 붙이지 않음.
 * 오피스 세션이 있어도 access 토큰이 로그인 요청에 실리지 않도록, 거래처 포털 로그인 등에 사용.
 */
export async function postAuthLogin(body: LoginRequest): Promise<LoginResult> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }

  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  let data: BaseResponse<LoginResult>;
  try {
    data = (await res.json()) as BaseResponse<LoginResult>;
  } catch {
    throw new Error("Could not read login response.");
  }

  // 호출부가 BE 에러 코드(예: AUTH424 미활성, AUTH425 Client 비활성)로 분기할 수 있도록 code를 보존한다.
  if (data.code !== "COMMON200") {
    throw new PublicAuthApiError(data.code, data.message ?? "Sign-in failed.", {
      httpStatus: res.status,
    });
  }
  const result = data.result;
  if (!result?.accessToken || !result?.refreshToken) {
    throw new Error("Sign-in failed.");
  }
  return result;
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

/** 거래처 포털 세션 종료 — 클라이언트 JWT로 `/auth/logout` 호출 후 스토리지 정리 */
export async function logoutClientPortal(): Promise<void> {
  try {
    await clientFetcher<string>("/auth/logout", { method: "POST" });
  } catch {
    // 서버 실패와 무관하게 로컬 세션은 제거
  } finally {
    clearClientAuthTokens();
  }
}

/** POST /auth/change-password — Office 세션 access token 필요 */
export function changeOfficePassword(body: ChangePasswordRequest): Promise<void> {
  return officeFetcher<void>("/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** POST /auth/change-password — 거래처 포털 access token 필요 */
export function changeClientPassword(body: ChangePasswordRequest): Promise<void> {
  return clientFetcher<void>("/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
