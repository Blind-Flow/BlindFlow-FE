// =============================================================================
// Office API fetcher — BaseResponse unwrap, code check
// =============================================================================

import { fetcher } from '../api';
import type { BaseResponse } from '@/types/api';

const SUCCESS_CODE = 'COMMON200';

/**
 * Office API fetcher. Parses response as BaseResponse, unwraps and returns result only.
 * Throws with message when code !== "COMMON200". Returns result on success (null for DELETE).
 */
export async function officeFetcher<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const data = (await fetcher(endpoint, options)) as BaseResponse<T>;
  if (data.code !== SUCCESS_CODE) {
    throw new Error(data.message ?? 'Request failed.');
  }
  return data.result as T;
}
