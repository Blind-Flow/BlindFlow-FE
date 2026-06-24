import type { ClientPickupRequestStatus } from "@/constants/clientPickupRequest";

// =============================================================================
// 거래처 `/client/jobs/{jobId}/pickup-requests` DTO
// =============================================================================

/** 목록·단건 응답 result 객체 */
export interface ClientPickupRequest {
  requestId: number;
  jobId: number;
  status: ClientPickupRequestStatus;
  /** LocalDate YYYY-MM-DD */
  proposedDate: string;
  /** LocalTime JSON, 예: "09:00:00" — 없을 수 있음 */
  proposedTimeStart: string | null;
  proposedTimeEnd: string | null;
  note: string | null;
  confirmedDate: string | null;
  confirmedTimeStart: string | null;
  confirmedTimeEnd: string | null;
  officeComment: string | null;
  rejectReason: string | null;
  pickupId: number | null;
  version: number;
  /** ISO LocalDateTime */
  createdAt: string;
  updatedAt: string;
}

/** GET …/pickup-requests — 쿼리 */
export interface ClientJobPickupRequestsParams {
  /** true면 CANCELLED 포함. 생략/false면 취소 행 제외(서버 기본). */
  includeCancelled?: boolean;
}

/** POST …/pickup-requests — proposedDate만 필수 */
export interface ClientPickupRequestCreateBody {
  proposedDate: string;
  proposedTimeStart?: string | null;
  proposedTimeEnd?: string | null;
  note?: string | null;
}

/** PATCH …/pickup-requests/{requestId} — expectedVersion 필수, 나머지 부분 수정 */
export interface ClientPickupRequestPatchBody {
  expectedVersion: number;
  proposedDate?: string | null;
  proposedTimeStart?: string | null;
  proposedTimeEnd?: string | null;
  clearProposedTimeEnd?: boolean;
  note?: string | null;
}

// =============================================================================
// POST /client/jobs/pickup-requests/batch — 일괄 제안 (all-or-nothing)
// =============================================================================

export interface ClientPickupBatchCreateItem {
  jobId: number;
}

/** POST …/pickup-requests/batch — proposedDate 필수, items 1~50·jobId 중복 불가 */
export interface ClientPickupBatchCreateBody {
  items: ClientPickupBatchCreateItem[];
  proposedDate: string;
  proposedTimeStart?: string | null;
  proposedTimeEnd?: string | null;
  note?: string | null;
}

/** 409 result.failed[] 한 줄 */
export interface ClientPickupBatchCreateFailureItem {
  jobId: number;
  code: string;
}

export interface ClientPickupBatchCreateFailureResult {
  failed: ClientPickupBatchCreateFailureItem[];
}

/** 201 성공 result */
export interface ClientPickupBatchCreateResponse {
  created: ClientPickupRequest[];
}
