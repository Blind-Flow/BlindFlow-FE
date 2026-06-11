// =============================================================================
// Office API common response — BaseResponse, Spring Data Page
// =============================================================================

/**
 * Backend common wrapper.
 * 성공 시 code는 COMMON200·JOB200 등 실제 문자열.
 * 실패 응답에서는 result가 null일 수 있으므로 원시 파싱 시 optional 처리 권장.
 */
export interface BaseResponse<T> {
  timestamp: string;
  code: string;
  message: string;
  result: T | null;
}

/** Spring Data Page shape. List APIs return BaseResponse<PageResponse<Item>> */
export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  /** 0-based page index */
  number: number;
  first: boolean;
  last: boolean;
  numberOfElements: number;
  empty: boolean;
}

/** Offset-style page (e.g. kiosk job bay assignment job list) */
export interface OffsetPageResponse<T> {
  content: T[];
  /** 0-based */
  page: number;
  size: number;
  totalElements: number;
}
