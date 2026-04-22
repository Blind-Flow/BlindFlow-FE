// =============================================================================
// Office API fetcher — BaseResponse unwrap, code check
// =============================================================================

import { fetcher } from '../api';
import type { BaseResponse } from '@/types/api';

const SUCCESS_CODES = new Set(['COMMON200', 'COMMON201']);

export class OfficeApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'OfficeApiError';
    this.code = code;
  }
}

/**
 * Office API fetcher. Parses response as BaseResponse, unwraps and returns result only.
 * Throws with message when code is not success. Returns result on success (null for DELETE).
 */
export async function officeFetcher<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const data = (await fetcher(endpoint, options)) as BaseResponse<T>;
  if (!SUCCESS_CODES.has(data.code)) {
    throw new OfficeApiError(data.code, data.message ?? 'Request failed.');
  }
  return data.result as T;
}
