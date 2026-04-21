// =============================================================================
// Office API fetcher — BaseResponse unwrap, code check
// =============================================================================

import { fetcher } from '../api';
import type { BaseResponse } from '@/types/api';

const SUCCESS_CODES = new Set(['COMMON200', 'COMMON201']);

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
    throw new Error(data.message ?? 'Request failed.');
  }
  return data.result as T;
}
