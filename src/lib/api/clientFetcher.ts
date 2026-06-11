// =============================================================================
// Client portal (`/client`) API — BaseResponse unwrap, code check
// =============================================================================

import { fetchClientWithHttpStatus } from "@/lib/api/clientHttp";
import type { BaseResponse } from "@/types/api";

/** 거래처 `/client/**` API 성공 코드 (COMMON200 + Job 도메인 JOB200 등) */
const SUCCESS_CODES = new Set<string>(["COMMON200", "JOB200"]);

function fieldErrorsFromBaseResult(result: unknown): Record<string, string> | null {
  if (result == null || typeof result !== "object" || Array.isArray(result)) {
    return null;
  }
  const rec = result as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(rec)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export class ClientPortalApiError extends Error {
  code: string;

  readonly httpStatus: number;

  readonly fieldErrors: Record<string, string> | null;
  readonly result: unknown;

  constructor(
    code: string,
    message: string,
    meta?: {
      httpStatus?: number;
      fieldErrors?: Record<string, string> | null;
      result?: unknown;
    }
  ) {
    super(message);
    this.name = "ClientPortalApiError";
    this.code = code;
    this.httpStatus = meta?.httpStatus ?? 0;
    this.fieldErrors = meta?.fieldErrors ?? null;
    this.result = meta?.result ?? null;
  }
}

export function isClientPortalForbiddenError(error: unknown): boolean {
  return error instanceof ClientPortalApiError && error.httpStatus === 403;
}

/**
 * 거래처 포털 API. `fetchClientWithHttpStatus` + BaseResponse unwrap.
 */
export async function clientFetcher<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const { status, body } = await fetchClientWithHttpStatus(endpoint, options);
  const data = body as BaseResponse<T>;
  if (!SUCCESS_CODES.has(data.code)) {
    throw new ClientPortalApiError(data.code, data.message ?? "Request failed.", {
      httpStatus: status,
      fieldErrors: status === 400 ? fieldErrorsFromBaseResult(data.result) : null,
      result: data.result,
    });
  }
  return data.result as T;
}
