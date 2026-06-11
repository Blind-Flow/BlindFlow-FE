// =============================================================================
// Office — GET /office/pickups/queue
// =============================================================================

import { officeFetcher } from "./office";
import type {
  GetOfficePickupQueueParams,
  OfficePickupQueueItem,
} from "@/types/officePickupSignature";

const BASE = "/office/pickups/queue";

function buildPickupQueueQuery(params?: GetOfficePickupQueueParams): string {
  const searchParams = new URLSearchParams();

  if (params?.include?.length) {
    for (const raw of params.include) {
      const token = String(raw).trim();
      if (token !== "") searchParams.append("include", token);
    }
  }
  if (params?.status?.length) {
    params.status.forEach((s) => searchParams.append("status", s));
  }
  if (params?.clientId != null) {
    searchParams.set("clientId", String(params.clientId));
  }
  if (params?.category != null && params.category !== "") {
    searchParams.set("category", params.category);
  }
  if (params?.priority != null && params.priority !== "") {
    searchParams.set("priority", params.priority);
  }
  if (params?.keyword != null && params.keyword.trim() !== "") {
    searchParams.set("keyword", params.keyword.trim());
  }
  if (params?.confirmedDate != null && params.confirmedDate !== "") {
    searchParams.set("confirmedDate", params.confirmedDate);
  } else {
    if (params?.confirmedDateStart != null && params.confirmedDateStart !== "") {
      searchParams.set("confirmedDateStart", params.confirmedDateStart);
    }
    if (params?.confirmedDateEnd != null && params.confirmedDateEnd !== "") {
      searchParams.set("confirmedDateEnd", params.confirmedDateEnd);
    }
  }
  // sortBy 없음 → 서버 queueSortAt 정렬 (파라미터 생략)
  if (params?.sortBy != null) {
    searchParams.set("sortBy", params.sortBy);
    const asc = params.sortDir?.trim().toUpperCase() === "ASC";
    searchParams.set("sortDir", asc ? "ASC" : "DESC");
  }

  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

/** GET /office/pickups/queue — 업무 큐(일정 요청·서명 필요 픽업 등). `include` 생략 시 전체 */
export function getOfficePickupQueue(
  params?: GetOfficePickupQueueParams
): Promise<OfficePickupQueueItem[]> {
  return officeFetcher<OfficePickupQueueItem[]>(
    `${BASE}${buildPickupQueueQuery(params)}`
  );
}
