// =============================================================================
// Job History API — GET /office/jobs/history
// =============================================================================

import { officeFetcher } from "./office";
import type { JobHistoryTimelineItemDto, JobHistoryTimelineQueryDto, SliceDto } from "@/types/jobHistory";
import { getJobHistoryMock } from "./mock/jobHistoryMock";

const BASE = "/office/jobs/history";

// 기존 `jobs.ts`처럼 1차는 mock을 사용
const useMock = true;

function buildHistoryQuery(params?: JobHistoryTimelineQueryDto): string {
  const searchParams = new URLSearchParams();

  if (params?.jobNo != null && params.jobNo.trim() !== "") {
    searchParams.set("jobNo", params.jobNo.trim());
  }
  if (params?.changedBy != null && params.changedBy.trim() !== "") {
    searchParams.set("changedBy", params.changedBy.trim());
  }
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  if (params?.sort != null && params.sort.trim() !== "") {
    searchParams.set("sort", params.sort.trim());
  } else {
    searchParams.set("sort", "changedAt,desc");
  }

  return searchParams.toString();
}

export function getJobHistory(
  params?: JobHistoryTimelineQueryDto
): Promise<SliceDto<JobHistoryTimelineItemDto>> {
  if (useMock) {
    return getJobHistoryMock(params);
  }

  const query = buildHistoryQuery(params);
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<SliceDto<JobHistoryTimelineItemDto>>(url);
}

