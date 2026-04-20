import { getAccessToken } from '@/lib/auth/tokens';
import { tryRefreshSession } from '@/lib/auth/refreshSession';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const NO_REFRESH_PATHS = new Set<string>(['/auth/login', '/auth/reissue']);

function endpointPath(endpoint: string): string {
  const q = endpoint.indexOf('?');
  return q === -1 ? endpoint : endpoint.slice(0, q);
}

let refreshInFlight: Promise<void> | null = null;

function runSingleFlightRefresh(): Promise<void> {
  if (!refreshInFlight) {
    refreshInFlight = tryRefreshSession()
      .then(() => undefined)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

function shouldAttemptRefresh(
  endpoint: string,
  response: Response,
  isAfterRefresh: boolean
): boolean {
  if (isAfterRefresh) return false;
  if (NO_REFRESH_PATHS.has(endpointPath(endpoint))) return false;
  return response.status === 401;
}

async function fetcherInternal(
  endpoint: string,
  options?: RequestInit,
  isAfterRefresh = false
): Promise<unknown> {
  if (!API_URL) {
    throw new Error('NEXT_PUBLIC_API_URL is not set');
  }

  const token = getAccessToken();
  const headers = new Headers(options?.headers);

  if (!headers.has('Content-Type')) {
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
      await runSingleFlightRefresh();
      return fetcherInternal(endpoint, options, true);
    }
    throw new Error(`Request failed (HTTP ${response.status})`);
  }

  if (shouldAttemptRefresh(endpoint, response, isAfterRefresh)) {
    await runSingleFlightRefresh();
    return fetcherInternal(endpoint, options, true);
  }

  return body;
}

export const fetcher = async (
  endpoint: string,
  options?: RequestInit
): Promise<unknown> => fetcherInternal(endpoint, options, false);
