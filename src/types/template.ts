// =============================================================================
// 공통 타입
// =============================================================================

export interface TemplateFieldOption {
  required: boolean;
  placeholder?: string;
  defaultValue?: string | number | boolean | null;
  order: number;
}

export interface SelectOption {
  value: string;
  label: string;
}

export type TemplateFieldType =
  | 'TEXT'
  | 'TEXTAREA'
  | 'NUMBER'
  | 'DATE'
  | 'SELECT'
  | 'CHECKBOX'
  | 'RADIO';

// =============================================================================
// Office API (Swagger) — `/office/templates` result / list `content[]`
// =============================================================================

/** 단건·등록·수정 응답 및 목록 `content` 항목과 동일한 형태 */
export interface TemplateDocumentApi {
  templateId: number;
  name: string;
  fieldsSchema: unknown[];
  stepsSchema: unknown[];
  isActive: boolean;
  /** Smart fabric cutting plan target section template */
  isFabricCuttingTarget?: boolean;
  createdAt: string;
}

/** 목록 그리드용 — API `content[]` 항목과 동일 */
export type TemplateSummaryDto = TemplateDocumentApi;

// =============================================================================
// 화면/폼용 DTO (fieldsSchema·stepsSchema를 파싱한 형태)
// =============================================================================

export interface TemplateFieldDto {
  fieldId: number;
  name: string;
  label: string;
  type?: TemplateFieldType;
  options: TemplateFieldOption;
  selectOptions?: SelectOption[];
}

export interface TemplateStepDto {
  stepId: number;
  name: string;
  order: number;
  description?: string;
  /** 이 Step을 사용할 때 기본으로 쓰는 작업대 */
  defaultWorkstationId?: number | null;
}

export interface TemplateDetailDto {
  templateId: number;
  name: string;
  description?: string;
  isActive: boolean;
  isFabricCuttingTarget: boolean;
  fields: TemplateFieldDto[];
  steps: TemplateStepDto[];
  createdAt: string;
  /** 스웨거 단건 응답에 없을 수 있음 */
  updatedAt?: string;
}

export type GetTemplateDetailResponse = TemplateDetailDto;

// =============================================================================
// 요청 DTO (폼 → API 매퍼에서 fieldsSchema / stepsSchema 로 직렬화)
// =============================================================================

export interface CreateTemplateFieldRequest {
  name: string;
  label: string;
  type?: TemplateFieldType;
  options: TemplateFieldOption;
  selectOptions?: SelectOption[];
}

export interface CreateTemplateStepRequest {
  name: string;
  order: number;
  description?: string;
  defaultWorkstationId?: number | null;
}

export interface CreateTemplateRequest {
  name: string;
  description?: string;
  isFabricCuttingTarget?: boolean;
  fields: CreateTemplateFieldRequest[];
  steps: CreateTemplateStepRequest[];
}

export interface UpdateTemplateFieldRequest {
  fieldId?: number; // 기존: 있음, 신규: 없음
  name: string;
  label: string;
  type?: TemplateFieldType;
  options: TemplateFieldOption;
  selectOptions?: SelectOption[];
}

export interface UpdateTemplateStepRequest {
  stepId?: number;
  name: string;
  order: number;
  description?: string;
  defaultWorkstationId?: number | null;
}

export interface UpdateTemplateRequest {
  name?: string;
  description?: string;
  isFabricCuttingTarget?: boolean;
  fields?: UpdateTemplateFieldRequest[];
  steps?: UpdateTemplateStepRequest[];
}
