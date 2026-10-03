import type { OfficeJobListSortBy } from "@/types/job";

/**
 * Active jobs list (`/office/jobs`) — page·정렬·필터·검색어를 URL query로 보관.
 * 상세 → Back to list 시 보던 queue/목차로 복원하기 위함.
 */
const QUERY_KEY = {
  page: "page",
  sortBy: "sortBy",
  sortDir: "sortDir",
  status: "status",
  priority: "priority",
  category: "category",
  clientId: "clientId",
  clientCode: "clientCode",
  clientName: "clientName",
  keyword: "q",
} as const;

const SORT_BY_VALUES: readonly OfficeJobListSortBy[] = [
  "priority",
  "createdAt",
  "updatedAt",
];

export type OfficeJobsListSortDir = "asc" | "desc";

export type OfficeJobsListClientFilter = {
  clientId: number;
  code: string;
  name: string;
};

export type OfficeJobsListQuery = {
  /** 0-based */
  page: number;
  manualSort: { sortBy: OfficeJobListSortBy; sortDir: OfficeJobsListSortDir } | null;
  statusFilter: string;
  priorityFilter: string;
  categoryFilter: string;
  clientFilter: OfficeJobsListClientFilter | null;
  keyword: string;
};

function parsePositiveInt(raw: string | null): number | null {
  if (raw == null || raw.trim() === "") return null;
  const n = Number.parseInt(raw.trim(), 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function parseOfficeJobsListQuery(
  searchParams: Pick<URLSearchParams, "get">
): OfficeJobsListQuery {
  // URL은 1-based page (사람이 읽는 값), 내부는 0-based
  const pageOneBased = parsePositiveInt(searchParams.get(QUERY_KEY.page));

  const rawSortBy = searchParams.get(QUERY_KEY.sortBy);
  const sortBy = SORT_BY_VALUES.find((v) => v === rawSortBy);
  const rawSortDir = searchParams.get(QUERY_KEY.sortDir);
  const sortDir: OfficeJobsListSortDir | null =
    rawSortDir === "asc" || rawSortDir === "desc" ? rawSortDir : null;
  const manualSort = sortBy && sortDir ? { sortBy, sortDir } : null;

  const clientId = parsePositiveInt(searchParams.get(QUERY_KEY.clientId));
  const clientFilter =
    clientId != null
      ? {
          clientId,
          code: searchParams.get(QUERY_KEY.clientCode)?.trim() ?? "",
          name: searchParams.get(QUERY_KEY.clientName)?.trim() ?? "",
        }
      : null;

  return {
    page: pageOneBased != null ? pageOneBased - 1 : 0,
    manualSort,
    statusFilter: searchParams.get(QUERY_KEY.status)?.trim() ?? "",
    priorityFilter: searchParams.get(QUERY_KEY.priority)?.trim() ?? "",
    categoryFilter: searchParams.get(QUERY_KEY.category)?.trim() ?? "",
    clientFilter,
    keyword: searchParams.get(QUERY_KEY.keyword) ?? "",
  };
}

function setOrDelete(next: URLSearchParams, key: string, value: string) {
  if (value.trim()) next.set(key, value);
  else next.delete(key);
}

/** patch에 있는 필드만 반영. page는 0이면 query에서 제거. */
export function applyOfficeJobsListQueryPatch(
  next: URLSearchParams,
  patch: Partial<OfficeJobsListQuery>
): void {
  if (patch.page !== undefined) {
    if (patch.page > 0) next.set(QUERY_KEY.page, String(patch.page + 1));
    else next.delete(QUERY_KEY.page);
  }
  if (patch.manualSort !== undefined) {
    if (patch.manualSort) {
      next.set(QUERY_KEY.sortBy, patch.manualSort.sortBy);
      next.set(QUERY_KEY.sortDir, patch.manualSort.sortDir);
    } else {
      next.delete(QUERY_KEY.sortBy);
      next.delete(QUERY_KEY.sortDir);
    }
  }
  if (patch.statusFilter !== undefined) {
    setOrDelete(next, QUERY_KEY.status, patch.statusFilter);
  }
  if (patch.priorityFilter !== undefined) {
    setOrDelete(next, QUERY_KEY.priority, patch.priorityFilter);
  }
  if (patch.categoryFilter !== undefined) {
    setOrDelete(next, QUERY_KEY.category, patch.categoryFilter);
  }
  if (patch.clientFilter !== undefined) {
    if (patch.clientFilter) {
      next.set(QUERY_KEY.clientId, String(patch.clientFilter.clientId));
      setOrDelete(next, QUERY_KEY.clientCode, patch.clientFilter.code);
      setOrDelete(next, QUERY_KEY.clientName, patch.clientFilter.name);
    } else {
      next.delete(QUERY_KEY.clientId);
      next.delete(QUERY_KEY.clientCode);
      next.delete(QUERY_KEY.clientName);
    }
  }
  if (patch.keyword !== undefined) {
    setOrDelete(next, QUERY_KEY.keyword, patch.keyword);
  }
}
