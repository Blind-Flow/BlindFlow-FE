import type { FactoryStatusLedgerRow } from "@/types/factoryStatusLedger";

// =============================================================================
// 장부 검색·필터 (#358 F1) — 전부 FE에서 처리(Picked up 기간만 서버 from)
// Client 선택·상태 칩은 두지 않음(2026-10-26): 엑셀처럼 검색 하나로 찾고(JOB#가 Client 코드로 시작),
// 상태는 행 색으로 구분한다.
// =============================================================================

/**
 * 검색 범위(2026-11-02) — "38번 베이에 뭐 있지?"처럼 한 컬럼만 찾기.
 * all·JOB#·#·DETAILS = 부분 일치, BAY# = 정확히 일치("38"이 W09-385·C10-38에 걸리지 않게).
 */
export type LedgerSearchField = "all" | "orderNo" | "jobNo" | "details" | "bayNo";

export const LEDGER_SEARCH_FIELD_LABELS: Record<LedgerSearchField, string> = {
  all: "All",
  orderNo: "JOB#",
  jobNo: "#",
  details: "DETAILS",
  bayNo: "BAY#",
};

export interface LedgerFilters {
  query: string; // searchIn 범위에서 찾기(대소문자 무시) — all이면 JOB#·#·DETAILS·BAY# 부분 일치
  searchIn: LedgerSearchField;
  unmatchedOnly: boolean; // Client 미매칭 행만
  inquiryOnly: boolean; // 문의 표시 행만
  orderDateFrom: string | null; // WIP 탭만, ISO date(포함)
  orderDateTo: string | null; // WIP 탭만, ISO date(포함)
}

export const EMPTY_LEDGER_FILTERS: LedgerFilters = {
  query: "",
  searchIn: "all",
  unmatchedOnly: false,
  inquiryOnly: false,
  orderDateFrom: null,
  orderDateTo: null,
};

/**
 * [Filters] 패널 안에서 걸린 필터 수(버튼 배지). 검색어는 밖에 보이므로 세지 않는다.
 * WIP 전용 필터는 Picked up 탭에서 적용되지 않으므로 세지 않는다.
 */
export function panelFilterCount(filters: LedgerFilters, isWip: boolean): number {
  let count = 0;
  if (filters.unmatchedOnly) count += 1;
  if (filters.inquiryOnly) count += 1;
  if (isWip && (filters.orderDateFrom || filters.orderDateTo)) count += 1;
  return count;
}

function includesIgnoreCase(value: string | null, keyword: string): boolean {
  return value !== null && value.toLowerCase().includes(keyword);
}

function matchesSearch(row: FactoryStatusLedgerRow, keyword: string, searchIn: LedgerSearchField): boolean {
  switch (searchIn) {
    case "all":
      return (
        includesIgnoreCase(row.orderNo, keyword) ||
        includesIgnoreCase(row.jobNo, keyword) ||
        includesIgnoreCase(row.details, keyword) ||
        includesIgnoreCase(row.bayNo, keyword)
      );
    case "orderNo":
      return includesIgnoreCase(row.orderNo, keyword);
    case "jobNo":
      return includesIgnoreCase(row.jobNo, keyword);
    case "details":
      return includesIgnoreCase(row.details, keyword);
    case "bayNo":
      return row.bayNo !== null && row.bayNo.trim().toLowerCase() === keyword;
  }
}

/**
 * 화면에 그릴 행(BE 정렬 순서 유지).
 * 탭 전용 필터(주문일 범위)는 isWip일 때만 적용 — 탭을 바꿔도 값은 남겨 둔다.
 */
export function filterLedgerRows(
  rows: FactoryStatusLedgerRow[],
  filters: LedgerFilters,
  isWip: boolean
): FactoryStatusLedgerRow[] {
  const keyword = filters.query.trim().toLowerCase();
  const useOrderDate = isWip && (filters.orderDateFrom !== null || filters.orderDateTo !== null);

  return rows.filter((row) => {
    if (filters.unmatchedOnly && row.clientName !== null) return false;
    if (filters.inquiryOnly && !row.hasInquiry) return false;

    if (keyword && !matchesSearch(row, keyword, filters.searchIn)) return false;

    if (useOrderDate) {
      // 주문일 범위를 걸면 주문일 없는 행은 뺀다. ISO 문자열은 사전순 = 날짜순
      if (!row.orderDate) return false;
      if (filters.orderDateFrom && row.orderDate < filters.orderDateFrom) return false;
      if (filters.orderDateTo && row.orderDate > filters.orderDateTo) return false;
    }
    return true;
  });
}
