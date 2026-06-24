import type { ClientJobPhase } from "@/constants/clientJobPhase";
import type { PageResponse } from "@/types/api";
import type { PendingPickupRequest } from "@/types/pickupSchedule";

// =============================================================================
// 거래처 포털 `/client/jobs` DTO (백엔드 ClientJob* 응답과 대응)
// =============================================================================

export interface ClientJobConfirmedPickup {
  pickupScheduleRequestId: number;
  /** YYYY-MM-DD */
  confirmedDate: string;
  /** LocalTime 직렬화, 예: "09:00:00" */
  confirmedTimeStart: string;
  confirmedTimeEnd: string;
  /** LocalDateTime, 없을 수 있음 */
  scheduledAt: string | null;
}

/** GET /client/jobs — scope (기본 active) */
export type ClientJobListScope = "active" | "archive";

/** 목록·상세 공통 필드 세트 */
export interface ClientJobSummary {
  jobId: number;
  jobNo: string;
  orderNo: string;
  /** LocalDateTime ISO 문자열, 없을 수 있음 */
  orderAt: string | null;
  clientPhase: ClientJobPhase;
  /** 0–100, 완료 스텝 ÷ 전체 스텝(정수 내림). 오피스 Job API `productionProgressPercent`와 동일 의미 */
  productionProgressPercent: number;
  pickupType: string | null;
  confirmedPickup: ClientJobConfirmedPickup | null;
  /**
   * Delivery 1차 인계 서명 시각 (LocalDateTime).
   * pickupType DELIVER 계열 + canonical pickup step1 완료 시만, 그 외 null.
   */
  step1SignedAt: string | null;
  /** clientPhase === shipped 일 때만 출고 시각 (ISO datetime), 그 외 null */
  shippedAt: string | null;
  /** PROPOSED 픽업 일정 요청이 있을 때만 populated (BE 반영 전 optional) */
  pendingPickupRequest?: PendingPickupRequest | null;
}

export type ClientJobListItem = ClientJobSummary;
export type ClientJobDetail = ClientJobSummary;

export type ClientJobPage = PageResponse<ClientJobListItem>;

// -----------------------------------------------------------------------------
// GET /client/jobs/{jobId}/production-steps — ClientJobProductionStepsResponse
// -----------------------------------------------------------------------------

export interface ClientJobProductionStepItemResponse {
  stepId: number;
  sectionId: number;
  /** 행 단위 표시용, 없을 수 있음 */
  sectionName: string | null;
  stepName: string | null;
  /** 예: PENDING, IN_PROGRESS, COMPLETED, HOLD */
  status: string;
  /** ISO-8601 date-time, 없을 수 있음 */
  startedAt: string | null;
  /** ISO-8601 date-time, 없을 수 있음 */
  completedAt: string | null;
}

export interface ClientJobProductionStepsSectionResponse {
  sectionId: number;
  sectionName: string | null;
  steps: ClientJobProductionStepItemResponse[];
}

export interface ClientJobProductionStepsResponse {
  jobId: number;
  totalSteps: number;
  completedSteps: number;
  /** 완료가 아닌 스텝 수 (= totalSteps - completedSteps) */
  remainingSteps: number;
  sections: ClientJobProductionStepsSectionResponse[];
}

export interface ClientJobInvoiceDocumentRow {
  invoiceDocumentId: number;
  fileName: string;
  /** LocalDateTime */
  uploadedAt: string;
}

export interface ClientJobInvoiceDocumentsResult {
  jobId: number;
  documents: ClientJobInvoiceDocumentRow[];
}

export interface ClientJobInvoiceDocumentPresignResult {
  downloadUrl: string;
  /** Instant, 보통 ISO-8601 UTC (…Z) */
  expiresAt: string;
}

/** GET /client/jobs/summary — active phase badge count */
export interface ClientJobsSummaryResponse {
  all: number;
  pending: number;
  /** hold, ready_for_review 등 in_progress 계열 묶음 */
  inProgress: number;
  invoiced: number;
  pickupScheduled: number;
  inTransit: number;
  remakeInProgress: number;
}

/** GET /client/jobs 쿼리 */
export interface ClientJobsListParams {
  /** active(기본) | archive — shipped/cancelled는 archive */
  scope?: ClientJobListScope;
  clientPhase?: ClientJobPhase;
  /** jobNo, orderNo 부분 일치 (archive 검색 등) */
  keyword?: string;
  page?: number;
  size?: number;
  /**
   * Spring `sort` — `"field,dir"` 또는 다중 시 배열(쿼리에서 `sort` 반복).
   * 생략 시 BE scope별 기본 정렬.
   */
  sort?: string | readonly string[];
}
