import type { ClientPickupRequestStatus } from "@/constants/clientPickupRequest";
import type { BaseResponse, PageResponse } from "@/types/api";

// =============================================================================
// Office — `/office/pickup-requests`, `/office/jobs/{jobId}/pickup-schedule/phone-confirm`
// PickupScheduleRequestStatus · OfficePickupScheduleRequestAction — 백엔드 enum 문자열과 동기화
// =============================================================================

/** GET /office/pickup-requests — `content[]` 한 줄 (OfficePickupScheduleRequestItemResponse) */
export interface OfficePickupScheduleRequestItemResponse {
  requestId: number;
  jobId: number;
  jobNo: string;
  clientName: string;
  /** JobStatus - 백엔드에서 목록에 포함 시 shipped/cancelled 제외에 사용 */
  jobStatus?: string | null;
  /** PickupScheduleRequestStatus — PROPOSED | OFFICE_CONFIRMED | OFFICE_REJECTED | CANCELLED */
  status: ClientPickupRequestStatus | string;
  /** LocalDate ISO — YYYY-MM-DD */
  proposedDate: string;
  /** LocalTime JSON — 보통 "HH:mm:ss", 없으면 null */
  proposedTimeStart: string | null;
  proposedTimeEnd: string | null;
  note: string | null;
  /** 목록에 내려올 때 확정 필드가 포함되면 PATCH 초기값으로 사용 */
  confirmedDate?: string | null;
  confirmedTimeStart?: string | null;
  confirmedTimeEnd?: string | null;
  officeComment?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** Spring Sort 메타(페이지 응답에 동봉되는 경우) */
export interface SpringSortMeta {
  empty: boolean;
  sorted: boolean;
  unsorted: boolean;
}

/** Spring Pageable 일부(스웨거 예시와 동일 계열) */
export interface SpringPageableMeta {
  unpaged: boolean;
  pageNumber: number;
  paged: boolean;
  pageSize: number;
  offset: number;
  sort?: SpringSortMeta;
}

/**
 * GET /office/pickup-requests — `result` (Spring Page).
 * {@link PageResponse} 필드 외 sort·pageable 등이 올 수 있음.
 */
export interface OfficePickupRequestsPageResponse
  extends PageResponse<OfficePickupScheduleRequestItemResponse> {
  sort?: SpringSortMeta;
  pageable?: SpringPageableMeta;
}

/** 정렬 필드 — 미지정 시 서버 기본(createdAt DESC 등) */
export type PickupScheduleRequestSortBy = "createdAt" | "updatedAt" | "proposedDate";

export type PickupScheduleRequestSortDir = "asc" | "desc";

/** GET /office/pickup-requests — 쿼리 (page 기본 0, size 기본 20은 서버) */
export interface GetOfficePickupRequestsParams {
  /** 0-based */
  page?: number;
  size?: number;
  /**
   * PickupScheduleRequestStatus — 필터 시 enum 이름 사용(PROPOSED 등).
   * 서버는 trim 후 대문자 처리(parseStatusFilter).
   */
  status?: ClientPickupRequestStatus | string;
  jobId?: number;
  /**
   * backend-first hook:
   * 백엔드가 지원하면 shipped/cancelled 제외를 쿼리 기반으로 이 필드에 전달.
   */
  excludeJobStatuses?: string[];
  sortBy?: PickupScheduleRequestSortBy;
  sortDir?: PickupScheduleRequestSortDir;
}

/**
 * 원시 HTTP 응답 파싱용 — 성공이어도 규격상 `result`가 null일 수 있는 실패 페이로드 고려.
 * `officeFetcher`는 성공 코드일 때만 unwrap 하므로 통상 Promise 타입에는 사용하지 않음.
 */
export type OfficePickupRequestsListApiEnvelope = BaseResponse<
  OfficePickupRequestsPageResponse | null
>;

/** PATCH /office/pickup-requests/{requestId} — OfficePickupScheduleRequestAction */
export type OfficePickupScheduleRequestReviewBody =
  | {
      action: "CONFIRM";
      expectedVersion: number;
      /** CONFIRM 시 서비스 레벨 필수 검증 */
      confirmedDate: string;
      confirmedTimeStart?: string | null;
      confirmedTimeEnd?: string | null;
      officeComment?: string | null;
    }
  | {
      action: "REJECT";
      expectedVersion: number;
      rejectReason?: string | null;
      officeComment?: string | null;
    };

/** PATCH /office/pickup-requests/{requestId}/confirmed-schedule — 일정·메모 변경 (hasAtLeastOneChange 검증은 서버) */
export interface OfficePickupScheduleRequestConfirmedScheduleBody {
  expectedVersion: number;
  confirmedDate?: string | null;
  confirmedTimeStart?: string | null;
  confirmedTimeEnd?: string | null;
  officeComment?: string | null;
}

/**
 * PATCH …/{requestId}, …/confirmed-schedule 및 POST phone-confirm 성공 `result`
 * (OfficePickupScheduleRequestPatchResponse).
 * REJECT 후 등으로 확정·픽업 필드는 null 가능 — UI null-safe.
 */
export interface OfficePickupScheduleRequestPatchResponse {
  requestId: number;
  jobId: number;
  requestStatus: string;
  jobStatus: string;
  confirmedDate: string | null;
  confirmedTimeStart: string | null;
  confirmedTimeEnd: string | null;
  pickupId: number | null;
  version: number;
  updatedAt: string;
}

/** 원시 응답 — 실패 시 result null 가능 */
export type OfficePickupScheduleRequestPatchApiEnvelope =
  BaseResponse<OfficePickupScheduleRequestPatchResponse | null>;

/** POST /office/jobs/{jobId}/pickup-schedule/phone-confirm */
export interface OfficeJobPickupPhoneConfirmBody {
  confirmedDate: string;
  confirmedTimeStart?: string | null;
  confirmedTimeEnd?: string | null;
  officeComment?: string | null;
}

// =============================================================================
// POST /office/pickup-requests/review-batch — 일괄 검토 (all-or-nothing)
// =============================================================================

export interface OfficePickupBatchReviewItem {
  requestId: number;
  expectedVersion: number;
}

/** 409 result.failed[] 한 줄 */
export interface OfficePickupBatchReviewFailureItem {
  requestId: number;
  code: string;
}

export interface OfficePickupBatchReviewFailureResult {
  failed: OfficePickupBatchReviewFailureItem[];
}

/** 200 성공 result */
export interface OfficePickupBatchReviewResponse {
  results: OfficePickupScheduleRequestPatchResponse[];
}

type OfficePickupBatchReviewBase = {
  items: OfficePickupBatchReviewItem[];
  officeComment?: string | null;
};

/** CONFIRM — 클라이언트 제안 일정 그대로 */
export type OfficePickupBatchReviewConfirmAsProposedBody =
  OfficePickupBatchReviewBase & {
    action: "CONFIRM";
    confirmMode: "AS_PROPOSED";
  };

/** CONFIRM — 오피스 통일 확정 일정 */
export type OfficePickupBatchReviewConfirmCustomBody =
  OfficePickupBatchReviewBase & {
    action: "CONFIRM";
    confirmMode: "CUSTOM";
    confirmedDate: string;
    confirmedTimeStart?: string | null;
    confirmedTimeEnd?: string | null;
  };

export type OfficePickupBatchReviewRejectBody = OfficePickupBatchReviewBase & {
  action: "REJECT";
  rejectReason?: string | null;
};

export type OfficePickupBatchReviewBody =
  | OfficePickupBatchReviewConfirmAsProposedBody
  | OfficePickupBatchReviewConfirmCustomBody
  | OfficePickupBatchReviewRejectBody;

// --- 이전 이름 호환 (점진적 마이그레이션용) ----------------------------------------

/** @deprecated {@link OfficePickupScheduleRequestItemResponse} 사용 */
export type OfficePickupRequestListItem = OfficePickupScheduleRequestItemResponse;

/** @deprecated {@link OfficePickupScheduleRequestReviewBody} 사용 */
export type OfficePickupRequestReviewBody = OfficePickupScheduleRequestReviewBody;

/** @deprecated {@link OfficePickupScheduleRequestConfirmedScheduleBody} 사용 */
export type OfficePickupRequestConfirmedScheduleBody =
  OfficePickupScheduleRequestConfirmedScheduleBody;

/** @deprecated {@link OfficePickupScheduleRequestPatchResponse} 사용 */
export type OfficePickupRequestMutationResult = OfficePickupScheduleRequestPatchResponse;
