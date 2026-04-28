// =============================================================================
// Job 생성 (백엔드 DTO 기준 — POST /office/jobs)
// =============================================================================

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
  jobNo: string;
  orderNo: string;
  remarks?: string;
  priority?: 1 | 2 | 3;
  pickupType?: string;
  orderAt?: string; // ISO datetime
  confirmAt?: string; // ISO datetime
  estimateDelivery?: string; // YYYY-MM-DD
  /** 다른 Job jobId 참조. 생략·null·[] → 참조 없음 */
  referencedJobIds?: number[];
  sections: SectionCreateDto[];
}

export interface JobCreateResponse {
  jobId: number;
  jobNo: string;
  createdAt: string; // ISO 8601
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

/** GET /office/jobs — sortBy (dueDate → DB estimateDelivery) */
export type OfficeJobListSortBy = "dueDate" | "priority" | "createdAt";

/** GET /office/jobs 쿼리 파라미터 (전부 선택) */
export interface OfficeJobListRequest {
  status?: string[];
  clientId?: number;
  /** 카테고리 코드(예: W, T, C) */
  category?: string;
  /** URGENT | NORMAL | LOW — 대소문자 무시, 그 외는 서버에서 무시 */
  priority?: string;
  /** jobNo·비고·고객 코드·고객명 등 통합 키워드(대소문자 무시; BE 스펙 기준) */
  keyword?: string;
  bayNumber?: number;
  dueStartDate?: string; // yyyy-MM-dd
  dueEndDate?: string; // yyyy-MM-dd
  page?: number;
  size?: number;
  /** Spring 표준, 예: sort=createdAt,desc */
  sort?: string;
  sortBy?: OfficeJobListSortBy;
  /** ASC만 오름차순, 그 외·생략 → 내림차순 */
  sortDir?: string;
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
  /** 1=긴급, 2=일반, 3=낮음 (0은 비정형일 수 있음) */
  priority: number;
  status: string;
  progressRate: number;
  bayNumber: number | null;
  estimateDelivery: string | null; // date
  orderAt: string | null; // ISO datetime
  referencedJobIds: number[] | null;
  createdAt: string; // ISO 8601
  /** 백엔드 반영 전까지는 없을 수 있으므로 optional */
  updatedAt?: string; // ISO 8601
}

/** GET /office/jobs/{jobId}/steps 의 sections[].steps 한 행 */
export interface StepDetailDto {
  stepId: number;
  sectionId: number;
  stepName: string | null;
  userId: number | null;
  workstationId: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  workerStartSig?: string | null;
  workerCompleteSig?: string | null;
  createdAt: string;
  updatedAt: string;
  workerSig?: string | null;
}

/** 상세 응답의 Item (GET /office/jobs/{jobId} sections[].items; 스텝은 /steps에서만) */
export interface ItemDetailDto {
  itemId: number;
  sectionId: number;
  itemData: Record<string, unknown>;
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
  priority: string;
  pickupType: string | null;
  status: string;
  /** 리스트/요약과 동일 지표(선택) */
  progressRate?: number;
  bayNumber: number | null;
  orderAt: string | null; // ISO datetime
  confirmAt: string | null; // ISO datetime
  estimateDelivery: string | null; // date
  /** 다른 Job jobId 참조 (GET JSON 배열; 없으면 null·[]) */
  referencedJobIds: number[] | null;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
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
  /** 생략·null이면 검사 안 함. non-null이면 스텝 updatedAt과 바이트 단위 일치 필요 */
  expectedUpdatedAt?: string | null;
}

/** POST /office/steps/{stepId}/resume — reasonType 넣지 말 것(알 수 없는 필드 400). */
export interface JobSectionStepOfficeResumeRequest {
  expectedUpdatedAt?: string | null;
}

/** POST /office/steps/{stepId}/reset-start — reasonType 없음 */
export interface JobSectionStepOfficeResetStartRequest {
  reasonDetail?: string;
  expectedUpdatedAt?: string | null;
}

/** POST /office/steps/{stepId}/rollback-complete — reasonDetail 필수 */
export interface JobSectionStepOfficeRollbackCompleteRequest {
  reasonDetail: string;
  reasonType?: string;
  expectedUpdatedAt?: string | null;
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
  bayNumber?: number;
  priority?: 1 | 2 | 3;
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
  reasonType: string;
  reasonDetail: string;
  expectedUpdatedAt: string;
}

/** PATCH /office/jobs/{jobId}/status 응답 */
export interface JobStatusUpdateResponse {
  jobId: number;
  status: string;
  updatedAt: string;
}

export interface JobResumeRequest {
  expectedUpdatedAt: string;
}

export interface JobShipFromHoldRequest {
  reasonType: string;
  reasonDetail: string;
  expectedUpdatedAt: string;
}

export interface JobRemakeRequest {
  reasonDetail: string;
  expectedUpdatedAt: string;
}

export interface JobStatusActionResponse {
  jobId: number;
  status: string;
  updatedAt: string;
}

export interface JobReviewApproveBatchItem {
  jobId: number;
  expectedUpdatedAt: string;
}

export interface JobReviewApproveBatchRequest {
  items: JobReviewApproveBatchItem[];
  reasonType?: string;
}

export interface JobReviewApproveBatchResultJob {
  jobId: number;
  status: string;
  updatedAt: string;
}

export interface JobReviewApproveBatchResponse {
  jobs: JobReviewApproveBatchResultJob[];
  failedJobIds?: number[] | null;
}

export interface JobReviewRejectRequest {
  reasonType?: string;
  reasonDetail: string;
  expectedUpdatedAt: string;
}

export interface JobReviewRejectResponse {
  jobId: number;
  status: string;
  updatedAt: string;
}
