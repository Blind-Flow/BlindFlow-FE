// =============================================================================
// Job 생성 (백엔드 DTO 기준)
// =============================================================================

/** 섹션별 Step–Workstation 매핑 (Job 생성 시 Office 조정값) */
export interface StepWorkstationAssignment {
  stepId: number;
  workstationId: number | null;
}

export interface SectionCreateDto {
  templateId: number;
  sectionName?: string;
  items: ItemCreateDto[];
  /** Step별 작업대 (템플릿 default에서 시작, Office 조정 가능). BE 연동 시 사용 */
  stepWorkstations?: StepWorkstationAssignment[];
}

export interface ItemCreateDto {
  itemData: Record<string, unknown>;
}

export interface JobCreateRequest {
  clientId: number;
  categoryId: number;
  jobNo: string;
  orderNo?: string;
  remarks?: string;
  priority?: 1 | 2 | 3;
  pickupType?: string;
  orderAt?: string; // ISO datetime
  confirmAt?: string; // ISO datetime
  estimateDelivery?: string; // date
  sections: SectionCreateDto[];
}

export interface JobCreateResponse {
  jobId: number;
  jobNo: string;
  createdAt: string; // ISO 8601
}

// =============================================================================
// Template 그리드용 (섹션 컬럼 정의 — fieldsSchema = itemData 키)
// =============================================================================

export interface FieldSchemaItem {
  field_id: string;
  type: string;
  required: boolean;
  options?: string[];
}

export interface TemplateDetailForGrid {
  templateId: number;
  name: string;
  fieldsSchema: FieldSchemaItem[];
}

// =============================================================================
// Office Job 대시보드 — 리스트/상세/수정/상태
// =============================================================================

/** GET /office/jobs — keyword 검색 대상 (keyword와 함께 사용) */
export type JobListKeywordField = "jobNo" | "orderNo" | "bay" | "clientName";

/** GET /office/jobs 쿼리 파라미터 */
export interface OfficeJobListRequest {
  status?: string[];
  clientId?: number;
  category?: string;
  priority?: string;
  keyword?: string;
  /** keyword가 적용될 필드. 생략 시 백엔드 기본(또는 전체 검색) 처리 */
  keywordField?: JobListKeywordField;
  bayNumber?: number;
  dueStartDate?: string; // ISO 8601 date
  dueEndDate?: string; // ISO 8601 date
  page?: number;
  size?: number;
  sortBy?: string;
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
  priority: string;
  status: string;
  bayNumber: number | null;
  estimateDelivery: string | null; // date
  orderAt: string | null; // ISO datetime
  confirmAt: string | null; // ISO datetime
  createdAt: string; // ISO 8601
  /** 전체 공정 단계 수 (리스트 공정률 표시용, 백엔드 계산 권장) */
  totalSteps?: number;
  /** 완료된 공정 단계 수 */
  completedSteps?: number;
}

/** 상세 응답의 Step (items[].steps) */
export interface StepDetailDto {
  stepId: number;
  itemId: number;
  userId: number | null;
  workstationId: number | null;
  status: string;
  startedAt: string | null; // ISO datetime
  completedAt: string | null; // ISO datetime
  workerSig: string | null;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

/** 상세 응답의 Item (sections[].items) */
export interface ItemDetailDto {
  itemId: number;
  sectionId: number;
  itemData: Record<string, unknown>;
  status: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  steps: StepDetailDto[];
}

/** 상세 응답의 Section (sections[]) */
export interface SectionDetailDto {
  sectionId: number;
  jobId: number;
  templateId: number;
  sectionName: string;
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
  bayNumber: number | null;
  orderAt: string | null; // ISO datetime
  confirmAt: string | null; // ISO datetime
  estimateDelivery: string | null; // date
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  sections: SectionDetailDto[];
}

/** PATCH /office/jobs/{jobId} body — 전체 행 스냅샷 */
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
  jobNo?: string;
  orderNo?: string | null;
  priority?: string;
  pickupType?: string;
  clientId?: number;
  categoryId?: number;
  bayNumber?: number | null;
  orderAt?: string | null;
  confirmAt?: string | null;
  estimateDelivery?: string | null;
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
  reasonDetail?: string;
}

/** PATCH /office/jobs/{jobId}/status 응답 */
export interface JobStatusUpdateResponse {
  jobId: number;
  status: string;
}
