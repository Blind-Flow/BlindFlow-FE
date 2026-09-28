import {
  AUTH_DEACTIVATED_CODE,
  DeactivatedAccountError,
  redirectClientLoginForDeactivatedAccount,
  redirectOfficeLoginForDeactivatedAccount,
} from '@/lib/auth/deactivatedAccount';
import { clearAuthTokens, getRefreshToken, persistAuthTokens } from '@/lib/auth/tokens';

const SUCCESS_CODE = 'COMMON200';

export interface RefreshedTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * POST /auth/reissue — `fetcher`를 쓰지 않아 갱신 루프·순환 참조를 피함.
 * 서버: `Authorization: Bearer <refreshToken>`
 */
export async function refreshWithRefreshToken(
  refreshToken: string
): Promise<RefreshedTokens> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL;
  if (!API_URL) {
    throw new Error('NEXT_PUBLIC_API_URL is not set');
  }

  const res = await fetch(`${API_URL}/auth/reissue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${refreshToken}`,
    },
  });

  let data: { code?: string; message?: string; result?: RefreshedTokens };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    clearAuthTokens();
    throw new Error('Could not read token refresh response.');
  }

  const result = data.result;
  if (data.code === AUTH_DEACTIVATED_CODE) {
    clearAuthTokens();
    redirectOfficeLoginForDeactivatedAccount();
    throw new DeactivatedAccountError(data.message ?? 'This account has been deactivated.');
  }
  if (
    data.code === SUCCESS_CODE &&
    result?.accessToken &&
    result?.refreshToken
  ) {
    persistAuthTokens(result);
    return result;
  }

  clearAuthTokens();
  throw new Error(data.message ?? 'Token refresh failed.');
}

/** sessionStorage의 refresh 토큰으로 갱신 후 저장 */
export async function tryRefreshSession(): Promise<RefreshedTokens> {
  const refresh = getRefreshToken();
  if (!refresh) {
    clearAuthTokens();
    throw new Error('No refresh token.');
  }
  return refreshWithRefreshToken(refresh);
}

let refreshInFlight: Promise<void> | null = null;

/**
 * 동시에 여러 곳(HTTP 401 재시도, Office STOMP 재연결)에서 갱신이 필요해도
 * `/auth/reissue`는 한 번만 호출되도록 in-flight Promise를 공유.
 */
export function refreshSessionSingleFlight(): Promise<void> {
  if (!refreshInFlight) {
    refreshInFlight = tryRefreshSession()
      .then(() => undefined)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}
