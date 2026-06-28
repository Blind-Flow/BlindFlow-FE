import { handleClientDeactivatedSession } from "@/lib/auth/deactivatedAccount";
import { getClientAccessToken, getClientRefreshToken } from "@/lib/auth/clientTokens";
import { tryRefreshClientSession } from "@/lib/auth/refreshClientSession";
import type { FetchWithHttpStatusResult } from "@/lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const NO_REFRESH_PATHS = new Set<string>(["/auth/login", "/auth/reissue"]);

const AUTH_REISSUE_RESPONSE_CODES = new Set<string>([
  "COMMON401",
  "AUTH401",
  "AUTH402",
  "AUTH403",
  "TOKEN_EXPIRED",
  "JWT_EXPIRED",
]);

function isAuthReissueResponseBody(body: unknown): boolean {
  if (typeof body !== "object" || body === null || !("code" in body)) {
    return false;
  }
  const code = (body as { code: unknown }).code;
  return typeof code === "string" && AUTH_REISSUE_RESPONSE_CODES.has(code);
}

function endpointPath(endpoint: string): string {
  const q = endpoint.indexOf("?");
  return q === -1 ? endpoint : endpoint.slice(0, q);
}

let refreshClientInFlight: Promise<void> | null = null;

function runSingleFlightClientRefresh(): Promise<void> {
  if (!refreshClientInFlight) {
    refreshClientInFlight = tryRefreshClientSession()
      .then(() => undefined)
      .finally(() => {
        refreshClientInFlight = null;
      });
  }
  return refreshClientInFlight;
}

function shouldAttemptClientRefresh(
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
    getClientRefreshToken() &&
    isAuthReissueResponseBody(parsedBody)
  ) {
    return true;
  }
  return false;
}

async function fetchClientInternal(
  endpoint: string,
  options?: RequestInit,
  isAfterRefresh = false
): Promise<FetchWithHttpStatusResult> {
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }

  const token = getClientAccessToken();
  const headers = new Headers(options?.headers);
  const requestBody = options?.body;
  const isFormDataBody =
    typeof FormData !== "undefined" && requestBody instanceof FormData;

  if (!headers.has("Content-Type") && !isFormDataBody) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    if (shouldAttemptClientRefresh(endpoint, response, isAfterRefresh)) {
      await runSingleFlightClientRefresh();
      return fetchClientInternal(endpoint, options, true);
    }
    throw new Error(`Request failed (HTTP ${response.status})`);
  }

  if (shouldAttemptClientRefresh(endpoint, response, isAfterRefresh, body)) {
    await runSingleFlightClientRefresh();
    return fetchClientInternal(endpoint, options, true);
  }

  handleClientDeactivatedSession(endpoint, body);

  return { status: response.status, body };
}

/**
 * 거래처 포털 전용 access + refresh. 오피스 `fetchWithHttpStatus`와 분리
 * (토큰 스토어·갱신 단일 비행이 office와 섞이지 않음).
 */
export async function fetchClientWithHttpStatus(
  endpoint: string,
  options?: RequestInit
): Promise<FetchWithHttpStatusResult> {
  return fetchClientInternal(endpoint, options, false);
}
