// =============================================================================
// Office API common response — BaseResponse, Spring Data Page
// =============================================================================

import { Convergence } from "next/font/google";

/** Backend common wrapper. Use result when code === "COMMON200" */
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
