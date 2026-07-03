// =============================================================================
// Kiosk API fetcher — X-Kiosk-Device-Code + Bearer(raw stored token).
// Uses direct fetch (not fetchWithHttpStatus) so office 401 refresh never runs.
// =============================================================================

import type { BaseResponse } from "@/types/api";
import {
  clearKioskCredentials,
  getKioskDeviceCode,
  getKioskRawToken,
} from "@/lib/kiosk/kioskCredentials";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const SUCCESS_CODES = new Set(["COMMON200", "COMMON201"]);

/** Client-side: credentials not set before calling kiosk API */
export const KIOSK_CLIENT_CODE_NO_CREDENTIALS = "KIOSK_CLIENT_NO_CREDENTIALS";

/** Worker not clocked in on this kiosk (mutations only). */
export const KIOSK_CODE_WORKER_NOT_CLOCKED_IN = "KIOSK4031";

type Kiosk4031Listener = () => void;

let kiosk4031Listener: Kiosk4031Listener | null = null;

/** Register handler for mutation responses with KIOSK4031 (e.g. transfer on another device). */
export function setKiosk4031Listener(listener: Kiosk4031Listener | null): void {
  kiosk4031Listener = listener;
}

export class KioskApiError extends Error {
  code: string;

  readonly httpStatus: number;

  constructor(
    code: string,
    message: string,
    meta?: { httpStatus?: number }
  ) {
    super(message);
    this.name = "KioskApiError";
    this.code = code;
    this.httpStatus = meta?.httpStatus ?? 0;
  }
}

/**
 * Clears stored kiosk credentials. Call on kiosk 401 if product policy is to
 * force re-entry (optional; callers decide).
 */
export function clearKioskCredentialsOnAuthFailure(): void {
  clearKioskCredentials();
}

async function kioskFetchWithHttpStatus(
  endpoint: string,
  options?: RequestInit
): Promise<{ status: number; body: unknown }> {
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }

  const deviceCode = getKioskDeviceCode();
  const rawToken = getKioskRawToken();

  if (!deviceCode || !rawToken) {
    throw new KioskApiError(
      KIOSK_CLIENT_CODE_NO_CREDENTIALS,
      "Kiosk device code or token is not configured.",
      { httpStatus: 0 }
    );
  }

  const headers = new Headers(options?.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-Kiosk-Device-Code", deviceCode);
  headers.set("Authorization", `Bearer ${rawToken}`);

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Request failed (HTTP ${response.status})`);
  }

  return { status: response.status, body };
}

/**
 * Kiosk API: parses BaseResponse, returns result on success.
 * Does not attach office Authorization; kiosk headers are always applied.
 */
export async function kioskFetcher<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const { status, body } = await kioskFetchWithHttpStatus(endpoint, options);
  const data = body as BaseResponse<T>;

  if (typeof data !== "object" || data === null || !("code" in data)) {
    throw new KioskApiError(
      "KIOSK_CLIENT_INVALID_RESPONSE",
      "Invalid response from server.",
      { httpStatus: status }
    );
  }

  if (!SUCCESS_CODES.has(data.code)) {
    const method = (options?.method ?? "GET").toUpperCase();
    if (
      data.code === KIOSK_CODE_WORKER_NOT_CLOCKED_IN &&
      method !== "GET"
    ) {
      kiosk4031Listener?.();
    }
    throw new KioskApiError(data.code, data.message ?? "Request failed.", {
      httpStatus: status,
    });
  }

  return data.result as T;
}
