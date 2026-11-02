// =============================================================================
// Office API fetcher — BaseResponse unwrap, code check
// =============================================================================

import { fetchResponseWithAuth, fetchWithHttpStatus } from '../api';
import { filenameFromContentDisposition } from '../download';
import type { BaseResponse } from '@/types/api';

/** Office job 도메인은 `COMMON200` 대신 `JOB200`/`JOB201` 등을 쓰는 엔드포인트가 있음 */
const SUCCESS_CODES = new Set([
  'COMMON200',
  'COMMON201',
  'JOB200',
  'JOB201',
]);

/** @Valid(MethodArgumentNotValidException) 시 result가 필드명→메시지 맵으로 올 때 파싱 */
function fieldErrorsFromBaseResult(result: unknown): Record<string, string> | null {
  if (result == null || typeof result !== 'object' || Array.isArray(result)) {
    return null;
  }
  const rec = result as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(rec)) {
    if (typeof value === 'string') {
      out[key] = value;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export class OfficeApiError extends Error {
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
    this.name = 'OfficeApiError';
    this.code = code;
    this.httpStatus = meta?.httpStatus ?? 0;
    this.fieldErrors = meta?.fieldErrors ?? null;
    this.result = meta?.result ?? null;
  }
}

/** 서버가 HTTP 403으로 거절한 Office API 오류 (권한 없음 UI용). */
export function isOfficeForbiddenError(error: unknown): boolean {
  return error instanceof OfficeApiError && error.httpStatus === 403;
}

/**
 * Office API fetcher. Parses response as BaseResponse, unwraps and returns result only.
 * Throws with message when code is not success. Returns result on success (null for DELETE).
 */
export async function officeFetcher<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const { status, body } = await fetchWithHttpStatus(endpoint, options);
  const data = body as BaseResponse<T>;
  if (!SUCCESS_CODES.has(data.code)) {
    throw new OfficeApiError(data.code, data.message ?? 'Request failed.', {
      httpStatus: status,
      // 400 @Valid만 result에 Map; 그 외 실패는 보통 result null
      fieldErrors: status === 400 ? fieldErrorsFromBaseResult(data.result) : null,
      result: data.result,
    });
  }
  return data.result as T;
}

/** 성공 시 `result`와 최상위 `message`(예: 배치 인계 안내 문구)를 함께 반환 */
export async function officeFetcherWithMessage<T>(
  endpoint: string,
  options?: RequestInit
): Promise<{ result: T; message: string }> {
  const { status, body } = await fetchWithHttpStatus(endpoint, options);
  const data = body as BaseResponse<T>;
  if (!SUCCESS_CODES.has(data.code)) {
    throw new OfficeApiError(data.code, data.message ?? 'Request failed.', {
      httpStatus: status,
      fieldErrors: status === 400 ? fieldErrorsFromBaseResult(data.result) : null,
      result: data.result,
    });
  }
  return {
    result: data.result as T,
    message: data.message?.trim() ?? '',
  };
}

/**
 * Office 파일 다운로드(엑셀 내보내기 등). 성공 = 본문 Blob + `Content-Disposition` 파일 이름(BE CORS 노출 헤더, 없으면 null).
 * 실패 응답(JSON BaseResponse)은 {@link officeFetcher}와 같은 {@link OfficeApiError}로 던진다.
 */
export async function officeDownload(
  endpoint: string,
  options?: RequestInit
): Promise<{ blob: Blob; filename: string | null }> {
  const response = await fetchResponseWithAuth(endpoint, options);
  const isJson = response.headers.get('Content-Type')?.includes('application/json') ?? false;
  if (!response.ok || isJson) {
    let data: Partial<BaseResponse<unknown>> = {};
    try {
      data = (await response.json()) as BaseResponse<unknown>;
    } catch {
      // 본문 없는 오류(프록시 502 등)
    }
    throw new OfficeApiError(data.code ?? `HTTP${response.status}`, data.message ?? `Download failed (HTTP ${response.status}).`, {
      httpStatus: response.status,
      result: data.result ?? null,
    });
  }
  return {
    blob: await response.blob(),
    filename: filenameFromContentDisposition(response.headers.get('Content-Disposition')),
  };
}
