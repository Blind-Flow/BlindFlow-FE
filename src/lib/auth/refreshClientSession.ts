import {
  AUTH_DEACTIVATED_CODE,
  DeactivatedAccountError,
  redirectClientLoginForDeactivatedAccount,
} from "@/lib/auth/deactivatedAccount";
import {
  clearClientAuthTokens,
  getClientRefreshToken,
  persistClientAuthTokens,
} from "@/lib/auth/clientTokens";

const SUCCESS_CODE = "COMMON200";

export interface RefreshedClientTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * POST /auth/reissue — 오피스 `refreshWithRefreshToken`과 동일 엔드포인트,
 * Bearer에는 거래처 포털 refresh만 사용. `fetcher`/`clientHttp`를 쓰지 않아 갱신 루프 방지.
 */
export async function refreshClientWithRefreshToken(
  refreshToken: string
): Promise<RefreshedClientTokens> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }

  const res = await fetch(`${API_URL}/auth/reissue`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${refreshToken}`,
    },
  });

  let data: {
    code?: string;
    message?: string;
    result?: RefreshedClientTokens;
  };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    clearClientAuthTokens();
    throw new Error("Could not read token refresh response.");
  }

  const result = data.result;
  if (data.code === AUTH_DEACTIVATED_CODE) {
    clearClientAuthTokens();
    redirectClientLoginForDeactivatedAccount();
    throw new DeactivatedAccountError(
      data.message ?? "This account has been deactivated."
    );
  }
  if (
    data.code === SUCCESS_CODE &&
    result?.accessToken &&
    result?.refreshToken
  ) {
    persistClientAuthTokens(result);
    return result;
  }

  clearClientAuthTokens();
  throw new Error(data.message ?? "Token refresh failed.");
}

/** 거래처 포털 refresh 토큰으로 갱신 후 client 전용 스토리지에 저장 */
export async function tryRefreshClientSession(): Promise<RefreshedClientTokens> {
  const refresh = getClientRefreshToken();
  if (!refresh) {
    clearClientAuthTokens();
    throw new Error("No refresh token.");
  }
  return refreshClientWithRefreshToken(refresh);
}
