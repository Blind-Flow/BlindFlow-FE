// =============================================================================
// Job History (GET /office/jobs/history)
// =============================================================================

import type { BaseResponse } from "./api";

// -----------------------------------------------------------------------------
// 1) 요청 DTO (쿼리 파라미터)
// -----------------------------------------------------------------------------

export type JobHistoryTimelineQueryDto = {
  // 없으면 전체 변경 이력(페이지의 기본 필터만 적용)
  /** 주문번호 문자열 — GET /office/jobs/history?jobNo= */
  jobNo?: string;
  /** #106 — 있으면 이 Job만 조회(jobNo 무시). 같은 번호가 두 연도에 있을 때 Job을 정확히 지정 */
  jobId?: number;
  // users.full_name 부분 일치(예: "조앤")
  changedBy?: string;
  // Spring pageable의 page (기본 0)
  page?: number;
  // 기본 20
  size?: number;
  // 기본 "changedAt,desc"
  sort?: string;
};

// -----------------------------------------------------------------------------
// 2) 응답 DTO (BaseResponse + Slice 형태)
// -----------------------------------------------------------------------------

/** FE 페이징 UI용 — 백엔드는 Spring Page를 줄 수 있어 API 레이어에서 정규화 */
export type SliceDto<T> = {
  content: T[];
  number: number;
  size: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
};

export type JobHistoryTimelineResponseDto = {
  items: JobHistoryTimelineItemDto[];
  pageInfo: {
    page: number;
    size: number;
    hasNext: boolean;
  };
};

export type JobHistoryTimelineApiResponseDto = BaseResponse<
  SliceDto<JobHistoryTimelineItemDto>
>;

// -----------------------------------------------------------------------------
// 3) 타임라인 아이템 DTO (FE용 discriminated union)
// -----------------------------------------------------------------------------

export type JobHistoryTimelineEventType = "CONTENT_CHANGED" | "STATUS_CHANGED";

export type JobHistoryTimelineItemBaseDto = {
  // history_id 또는 log_id
  id: number;
  eventType: JobHistoryTimelineEventType;
  jobId: number;
  // Job No (화면에 표시되는 식별자)
  jobNo: string;
  /** 백엔드 선택 필드 */
  displaySubject?: string | null;
  // ISO-8601
  changedAt: string;
  // 변경자 user_id
  userId: number;
  // 변경자 full_name
  changedByName: string;
};

export type JobHistoryContentChangedDto = JobHistoryTimelineItemBaseDto & {
  eventType: "CONTENT_CHANGED";
  // CONTENT_CHANGED일 때 값 있음(예: remarks)
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  reasonType: string | null;
  reasonDetail: string | null;
};

export type JobHistoryStatusChangedDto = JobHistoryTimelineItemBaseDto & {
  eventType: "STATUS_CHANGED";
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  reasonType: string | null;
  reasonDetail: string | null;
};

export type JobHistoryTimelineItemDto =
  | JobHistoryContentChangedDto
  | JobHistoryStatusChangedDto;

