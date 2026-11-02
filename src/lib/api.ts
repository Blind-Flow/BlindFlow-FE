import { handleOfficeDeactivatedSession } from '@/lib/auth/deactivatedAccount';
import { getAccessToken, getRefreshToken } from '@/lib/auth/tokens';
import { refreshSessionSingleFlight } from '@/lib/auth/refreshSession';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const NO_REFRESH_PATHS = new Set<string>(['/auth/login', '/auth/reissue']);

const AUTH_REISSUE_RESPONSE_CODES = new Set<string>([
  'COMMON401',
  'AUTH401',
  'AUTH402',
  'AUTH403',
  'TOKEN_EXPIRED',
  'JWT_EXPIRED',
]);

function isAuthReissueResponseBody(body: unknown): boolean {
  if (typeof body !== 'object' || body === null || !('code' in body)) {
    return false;
  }
  const code = (body as { code: unknown }).code;
  return typeof code === 'string' && AUTH_REISSUE_RESPONSE_CODES.has(code);
}

function endpointPath(endpoint: string): string {
  const q = endpoint.indexOf('?');
  return q === -1 ? endpoint : endpoint.slice(0, q);
}

function shouldAttemptRefresh(
  endpoint: string,
  response: Response,
  isAfterRefresh: boolean,
  parsedBody?: unknown
): boolean {
  if (isAfterRefresh) return false;
  if (NO_REFRESH_PATHS.has(endpointPath(endpoint))) return false;
  if (response.status === 401) return true;
  if (
    parsedBody !== undefined &&
    getRefreshToken() &&
    isAuthReissueResponseBody(parsedBody)
  ) {
    return true;
  }
  return false;
}

export interface FetchWithHttpStatusResult {
  status: number;
  body: unknown;
}

async function fetcherInternal(
  endpoint: string,
  options?: RequestInit,
  isAfterRefresh = false
): Promise<FetchWithHttpStatusResult> {
  if (!API_URL) {
    throw new Error('NEXT_PUBLIC_API_URL is not set');
  }

  const token = getAccessToken();
  const headers = new Headers(options?.headers);
  const requestBody = options?.body;
  const isFormDataBody =
    typeof FormData !== 'undefined' && requestBody instanceof FormData;

  if (!headers.has('Content-Type') && !isFormDataBody) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    if (shouldAttemptRefresh(endpoint, response, isAfterRefresh)) {
      await refreshSessionSingleFlight();
      return fetcherInternal(endpoint, options, true);
    }
    throw new Error(`Request failed (HTTP ${response.status})`);
  }

  if (shouldAttemptRefresh(endpoint, response, isAfterRefresh, body)) {
    await refreshSessionSingleFlight();
    return fetcherInternal(endpoint, options, true);
  }

  handleOfficeDeactivatedSession(endpoint, body);

  return { status: response.status, body };
}

export const fetcher = async (
  endpoint: string,
  options?: RequestInit
): Promise<unknown> => {
  const { body } = await fetcherInternal(endpoint, options, false);
  return body;
};

/**
 * 파일 다운로드용 — 인증·재발급은 {@link fetcher}와 같고, 본문을 JSON으로 읽지 않고 Response 그대로 돌려준다.
 * 오류 응답(JSON BaseResponse)이면 재발급 판단·비활성 계정 처리만 하고, 본문 해석은 호출부 몫(예: officeDownload).
 */
export async function fetchResponseWithAuth(
  endpoint: string,
  options?: RequestInit,
  isAfterRefresh = false
): Promise<Response> {
  if (!API_URL) {
    throw new Error('NEXT_PUBLIC_API_URL is not set');
  }
  const token = getAccessToken();
  const headers = new Headers(options?.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

  const isJson = response.headers.get('Content-Type')?.includes('application/json') ?? false;
  let body: unknown;
  if (isJson) {
    try {
      body = await response.clone().json();
    } catch {
      body = undefined;
    }
  }
  if (shouldAttemptRefresh(endpoint, response, isAfterRefresh, body)) {
    await refreshSessionSingleFlight();
    return fetchResponseWithAuth(endpoint, options, true);
  }
  if (body !== undefined) {
    handleOfficeDeactivatedSession(endpoint, body);
  }
  return response;
}

/** Same auth/refresh as {@link fetcher}, but includes HTTP status (for office BaseResponse errors). */
export async function fetchWithHttpStatus(
  endpoint: string,
  options?: RequestInit
): Promise<FetchWithHttpStatusResult> {
  return fetcherInternal(endpoint, options, false);
}
