// =============================================================================
// Job History API — GET /office/jobs/history
// =============================================================================

import { officeFetcher } from "./office";
import type {
  JobHistoryTimelineItemDto,
  JobHistoryTimelineQueryDto,
  SliceDto,
} from "@/types/jobHistory";

const BASE = "/office/jobs/history";

/** Spring Data Page와 유사한 result (hasNext 생략 시 first/last로 유도) */
type JobHistoryPageLike<T> = {
  content?: T[];
  number?: number;
  size?: number;
  numberOfElements?: number;
  first?: boolean;
  last?: boolean;
  hasNext?: boolean;
  hasPrevious?: boolean;
};

function normalizePageToSlice<T>(raw: JobHistoryPageLike<T>): SliceDto<T> {
  const content = Array.isArray(raw.content) ? raw.content : [];
  const number = typeof raw.number === "number" ? raw.number : 0;
  const size = typeof raw.size === "number" ? raw.size : content.length;
  const numberOfElements =
    typeof raw.numberOfElements === "number" ? raw.numberOfElements : content.length;
  const first =
    typeof raw.first === "boolean" ? raw.first : number === 0;
  const last =
    typeof raw.last === "boolean"
      ? raw.last
      : size > 0 && content.length < size;
  const hasNext = typeof raw.hasNext === "boolean" ? raw.hasNext : !last;
  const hasPrevious =
    typeof raw.hasPrevious === "boolean" ? raw.hasPrevious : !first;
  return {
    content,
    number,
    size,
    numberOfElements,
    first,
    last,
    hasNext,
    hasPrevious,
  };
}

function buildHistoryQuery(params?: JobHistoryTimelineQueryDto): string {
  const searchParams = new URLSearchParams();

  if (params?.jobId != null && Number.isFinite(params.jobId)) {
    searchParams.set("jobId", String(params.jobId));
  } else if (params?.jobNo != null && params.jobNo.trim() !== "") {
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

export async function getJobHistory(
  params?: JobHistoryTimelineQueryDto
): Promise<SliceDto<JobHistoryTimelineItemDto>> {
  const query = buildHistoryQuery(params);
  const url = query ? `${BASE}?${query}` : BASE;
  const raw = await officeFetcher<JobHistoryPageLike<JobHistoryTimelineItemDto>>(url);
  return normalizePageToSlice(raw);
}
