// =============================================================================
// Job 생성 (백엔드 DTO 기준 — POST /office/jobs)
// =============================================================================

import type { BayAssignment } from "@/types/bayAssignment";
import type { PendingPickupRequest } from "@/types/pickupSchedule";

/** 품목별 공정 한 단계 (생성 요청) */
export interface JobItemStepCreateDto {
  stepName: string;
  workstationId: number;
}

export interface SectionCreateDto {
  templateId: number;
  sectionName?: string;
  steps: JobItemStepCreateDto[];
  items: ItemCreateDto[];
}

export interface ItemCreateDto {
  itemData: Record<string, unknown>;
}

export interface JobCreateRequest {
  clientId: number;
  categoryId: number;
  /** 생략·null·"" → 서버 자동 부여 */
  jobNo?: string | null;
  orderNo: string;
  remarks?: string;
  /** Optional AUD amount (NUMERIC(12,2)). Omit when unset. */
  amount?: number | null;
  priority?: 0 | 1 | 2 | 3;
  pickupType?: string;
  orderAt?: string; // ISO datetime
  confirmAt?: string; // ISO datetime
  /** 다른 Job jobId 참조. 생략·null·[] → 참조 없음 */
  referencedJobIds?: number[];
  sections: SectionCreateDto[];
}

export interface JobCreateResponse {
  jobId: number;
  jobNo: string;
  createdAt: string; // ISO 8601
}

/** GET /office/jobs/next-job-no — Job 생성 폼 preview */
export interface NextJobNoResponse {
  jobNo: string;
  categoryId: number;
  categoryCode: string;
  yearMonth: string;
  nextSeq: number;
}

// =============================================================================
// Job 원본 파일 업로드/다운로드
// =============================================================================

export interface JobFileAttachment {
  attachmentId: number;
  fileName: string;
  objectKey: string;
}

export interface JobFileUploadPresignRequest {
  originalFilename: string;
  contentType?: string;
}

export interface JobFileUploadPresignResponse {
  uploadUrl: string;
  objectKey: string;
  expiresAt: string; // ISO datetime
}

export interface JobFileCompleteRequest {
  objectKey: string;
  fileName: string;
}

export interface JobFileDownloadPresignResponse {
  downloadUrl: string;
  expiresAt: string; // ISO datetime
}

// =============================================================================
// Template 그리드용 (섹션 컬럼 정의 — fieldsSchema = itemData 키)
// =============================================================================

export interface FieldSchemaItem {
  field_id?: string;
  name?: string;
  type: string;
  label?: string;
  required?: boolean;
  options?: {
    order?: number;
    required?: boolean;
    [key: string]: unknown;
  };
}

export interface TemplateDetailForGrid {
  templateId: number;
  name: string;
  fieldsSchema: FieldSchemaItem[];
}

// =============================================================================
// Office Job 대시보드 — 리스트/상세/수정/상태
// =============================================================================

/** GET /office/jobs — sortBy */
export type OfficeJobListSortBy = "priority" | "createdAt" | "updatedAt";

/** GET /office/jobs — scope (기본 active) */
export type OfficeJobListScope = "active" | "archive";

/** GET /office/jobs 쿼리 파라미터 (전부 선택) */
export interface OfficeJobListRequest {
  /** active(기본) | archive — shipped/cancelled는 archive */
  scope?: OfficeJobListScope;
  status?: string[];
  clientId?: number;
  /** 카테고리 코드(예: W, T, C) */
  category?: string;
  /** SUPER_URGENT | URGENT | NORMAL | LOW — 대소문자 무시, 그 외는 서버에서 무시 */
  priority?: string;
  /** jobNo·비고·고객 코드·고객명 등 통합 키워드(대소문자 무시; BE 스펙 기준) */
  keyword?: string;
  /** Sydney 기준 등록 월 필터 — createdMonth와 반드시 쌍 */
  createdYear?: number;
  /** 1–12 — createdYear와 반드시 쌍 */
  createdMonth?: number;
  page?: number;
  size?: number;
  /** Spring 표준, 예: sort=createdAt,desc */
  sort?: string;
  sortBy?: OfficeJobListSortBy;
  /** ASC만 오름차순, 그 외·생략 → 내림차순 */
  sortDir?: string;
}

/** GET /office/jobs/summary — active Job 탭 badge용 count (shipped/cancelled 제외) */
export interface OfficeJobsSummaryResponse {
  all: number;
  pending: number;
  inProgress: number;
  hold: number;
  readyForReview: number;
  readyForInvoice: number;
  invoiced: number;
  pickupScheduled: number;
  inTransit: number;
}

/** GET /office/jobs/summary 쿼리 */
export interface OfficeJobsSummaryParams {
  clientId?: number;
}

/** 리스트 한 행 (GET /office/jobs result.content) */
export interface JobSummaryResponse {
  jobId: number;
  jobNo: string;
  orderNo?: string | null;
  clientId: number;
  clientName: string;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  /** 0=초긴급, 1=긴급, 2=일반, 3=낮음 */
  priority: number;
  status: string;
  /** 0–100, 완료 스텝 ÷ 전체 스텝(정수 내림) */
  productionProgressPercent: number;
  orderAt: string | null; // ISO datetime
  /** Optional AUD amount (NUMERIC(12,2)); null/omit when unset */
  amount?: number | null;
  referencedJobIds: number[] | null;
  createdAt: string; // ISO 8601
  createdByUserId?: number;
  createdByName?: string | null;
  /** 백엔드 반영 전까지는 없을 수 있으므로 optional */
  updatedAt?: string; // ISO 8601
  /** 낙관적 락 버전 — 목록 응답엔 아직 없을 수 있어 optional(없으면 GET /office/jobs/{jobId}로 보강) */
  version?: number;
  /** OPEN + IN_PROGRESS 이슈 수 (soft-delete 제외). 없으면 0으로 취급 */
  openIssueCount?: number;
  /** PROPOSED 픽업 일정 요청이 있을 때만 populated */
  pendingPickupRequest?: PendingPickupRequest | null;
  /** job 전체 아이템 개수. 없으면 0으로 취급 */
  itemsTotal?: number;
  /** bay에 배치된 아이템 개수 합계(job_bay_assignment.ea 합). 없으면 0으로 취급 */
  itemsPlaced?: number;
}

/** GET /office/jobs/{jobId}/steps 의 sections[].steps 한 행 */
export interface StepDetailDto {
  stepId: number;
  sectionId: number;
  stepName: string | null;
  userId: number | null;
  /** DTO 변경 대응: 응답에 userName / user_name 으로 올 수 있음 */
  userName?: string | null;
  user_name?: string | null;
  workstationId: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  workerStartSig?: string | null;
  workerCompleteSig?: string | null;
  createdAt: string;
  updatedAt: string;
  workerSig?: string | null;
  /** This step's own item-check progress (job_item_step_progress). Always populated on this endpoint. */
  itemsDone: number;
  itemsTotal: number;
  /** Optimistic lock version — pass back in hold/resume/reset-start/rollback-complete requests. */
  version: number;
}

/** 상세 응답의 Item (GET /office/jobs/{jobId} sections[].items; 스텝은 /steps에서만) */
export interface ItemDetailDto {
  itemId: number;
  sectionId: number;
  /** Persisted keys for API/cutting plan (canonical field names). */
  itemData: Record<string, unknown>;
  /** Label-keyed display copy from API; not used for cutting calculate. */
  itemDisplayData?: Record<string, unknown> | null;
  /** OPEN/IN_PROGRESS issue linked via issue_items (read-only aggregate). */
  hasOpenIssue?: boolean;
  /** Kiosk step-scoped completion check (job_item_step_progress). Null when no step context (office). */
  done?: boolean | null;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

/** 상세 응답의 Section (sections[]) */
export interface SectionDetailDto {
  sectionId: number;
  jobId: number;
  templateId: number;
  sectionName: string;
  fieldsSchema?: FieldSchemaItem[];
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  items: ItemDetailDto[];
}

/** 상세/수정 폼용 (GET /office/jobs/{jobId}) */
export interface JobDetailResponse {
  jobId: number;
  clientId: number;
  userId: number | null;
  categoryId: number;
  jobNo: string;
  orderNo: string | null;
  remarks: string | null;
  /** Optional AUD amount (NUMERIC(12,2)); null/omit when unset */
  amount?: number | null;
  priority: string;
  pickupType: string | null;
  status: string;
  /** Bay assignments sorted by assignmentId ascending; empty array when none */
  assignments?: BayAssignment[];
  /** 리스트/요약과 동일 지표(선택) */
  productionProgressPercent?: number;
  orderAt: string | null; // ISO datetime
  confirmAt: string | null; // ISO datetime
  createdByName?: string | null;
  /** soft delete 시각 — 목록에서 숨김 처리된 Job */
  deletedAt?: string | null;
  /** 다른 Job jobId 참조 (GET JSON 배열; 없으면 null·[]) */
  referencedJobIds: number[] | null;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  /** Optimistic lock version — pass back in status/resume/ship-from-hold/remake/soft-delete requests. */
  version: number;
  sections: SectionDetailDto[];
}

/** GET /office/jobs/{jobId}/steps — 섹션별 스텝(공정)만; 상세 item과 분리 */
export interface JobStepsSectionDto {
  sectionId: number;
  sectionName: string;
  steps: StepDetailDto[];
}

export interface JobStepsResponse {
  jobId: number;
  sections: JobStepsSectionDto[];
}

/** POST /office/sections/{sectionId}/steps body */
export interface CreateSectionStepRequest {
  stepName: string;
  workstationId: number;
}

/** PATCH /office/steps/{stepId}/workstation body */
export interface UpdateStepWorkstationRequest {
  workstationId: number;
}

/** POST /office/steps/{stepId}/hold — reasonDetail 필수(≤2000), reasonType 선택(≤20) */
export interface JobSectionStepOfficeHoldRequest {
  reasonDetail: string;
  reasonType?: string;
  /** 스텝 낙관적 락 버전(StepDetailDto.version) — 필수, 불일치 시 409 */
  version: number;
}

/** POST /office/steps/{stepId}/resume — reasonType 넣지 말 것(알 수 없는 필드 400). */
export interface JobSectionStepOfficeResumeRequest {
  version: number;
}

/** POST /office/steps/{stepId}/reset-start — reasonType 없음 */
export interface JobSectionStepOfficeResetStartRequest {
  reasonDetail?: string;
  version: number;
}

/** POST /office/steps/{stepId}/rollback-complete — reasonDetail 필수 */
export interface JobSectionStepOfficeRollbackCompleteRequest {
  reasonDetail: string;
  reasonType?: string;
  version: number;
}

/** PATCH /office/jobs/{jobId} body */
export interface JobItemData {
  [key: string]: unknown;
  /** 이 Job 아이템이 실제로 어느 작업대에서 처리되는지 */
  workstationId?: number | null;
}

export interface JobUpdateItem {
  itemId?: number; // 없으면 새로 추가
  sectionId: number;
  itemData: JobItemData;
}

export interface JobUpdateRequest {
  remarks?: string;
  orderNo?: string;
  pickupType?: string;
  priority?: 0 | 1 | 2 | 3;
  /** ISO datetime. null이면 주문 일시 제거 */
  orderAt?: string | null;
  /**
   * Optional AUD amount (NUMERIC(12,2)).
   * Omit key (or null from BE) = no change. FE sends number only when changed;
   * clear is not supported.
   */
  amount?: number | null;
  /** 미전송 시 변경 없음, 빈 배열([])이면 참조 전부 제거 */
  referencedJobIds?: number[];
  items?: JobUpdateItem[];
}

/** PATCH /office/jobs/{jobId} 응답 */
export interface JobContentUpdateResponse {
  jobId: number;
  updatedFieldsCount: number;
}

/** PATCH /office/jobs/{jobId}/status body */
export interface JobStatusUpdateRequest {
  status: string;
  reasonType?: string;
  reasonDetail: string;
  version: number;
}

/** PATCH /office/jobs/{jobId}/status 응답 */
export interface JobStatusUpdateResponse {
  jobId: number;
  status: string;
  updatedAt: string;
  version: number;
}

export interface JobResumeRequest {
  version: number;
}

export interface JobShipFromHoldRequest {
  reasonType?: string;
  reasonDetail: string;
  version: number;
}

/** DELETE /office/jobs/{jobId} — soft delete (목록 숨김) */
export interface JobSoftDeleteRequest {
  reasonDetail?: string;
  version: number;
}

export interface JobRemakeRequest {
  reasonDetail: string;
  version: number;
}

export interface JobStatusActionResponse {
  jobId: number;
  status: string;
  updatedAt: string;
  version: number;
}

export interface JobReviewApproveBatchItem {
  jobId: number;
  version: number;
}

export interface JobReviewApproveBatchRequest {
  items: JobReviewApproveBatchItem[];
  reasonType?: string;
}

export interface JobReviewApproveBatchResultJob {
  jobId: number;
  status: string;
  updatedAt: string;
  version: number;
}

export interface JobReviewApproveBatchResponse {
  jobs: JobReviewApproveBatchResultJob[];
  failedJobIds?: number[] | null;
}

export interface JobReviewRejectRequest {
  reasonType?: string;
  reasonDetail: string;
  version: number;
}

export interface JobReviewRejectResponse {
  jobId: number;
  status: string;
  updatedAt: string;
  version: number;
}

// =============================================================================
// Invoice Queue — batch mark, skip, send, documents
// =============================================================================

export interface JobInvoiceMarkBatchItem {
  jobId: number;
  version: number;
}

export interface JobInvoiceMarkBatchRequest {
  items: JobInvoiceMarkBatchItem[];
  reasonType?: string;
}

export interface JobInvoiceMarkBatchResultJob {
  jobId: number;
  status: string;
  updatedAt: string;
  version: number;
}

/** 성공(200) 또는 부분 실패(409)에서 공통으로 사용 가능하도록 optional 처리 */
export interface JobInvoiceMarkBatchResponse {
  jobs?: JobInvoiceMarkBatchResultJob[] | null;
  failedJobIds?: number[] | null;
}

export interface JobInvoiceSkipRequest {
  reasonType?: string;
  reasonDetail: string;
  version: number;
}

export interface JobInvoiceStatusUpdate {
  jobId: number;
  status: string;
  updatedAt: string;
  version: number;
}

export interface JobInvoiceDocumentItem {
  invoiceDocumentId: number;
  fileName: string;
  uploadedAt: string;
}

/** POST upload / DELETE invoice document success — full job invoice document list */
export interface JobInvoiceDocumentsMutationResponse {
  jobId: number;
  updatedAt: string;
  documents: JobInvoiceDocumentItem[];
  version: number;
}

export interface JobInvoiceDocumentsResponse {
  jobId: number;
  updatedAt: string;
  documents: JobInvoiceDocumentItem[];
  version: number;
}

export interface JobInvoiceSendMailItem {
  jobId: number;
  version: number;
  invoiceDocumentIds: number[];
}

export interface JobInvoiceSendMailRequest {
  items: JobInvoiceSendMailItem[];
  subject: string;
  bodyHtml: string;
  recipientUserId: number;
}

/** POST /office/jobs/invoice/send-mail — BaseResponse.result */
export interface JobInvoiceSentDocumentItem {
  jobId: number;
  invoiceDocumentId: number;
  fileName?: string;
}

export interface JobInvoiceSendMailResponse {
  sentDocuments: JobInvoiceSentDocumentItem[];
  recipientEmail: string;
}

export interface JobInvoiceDocumentDeleteRequest {
  version: number;
}
