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
// 조회용 DTO
// =============================================================================

export interface TemplateSummaryDto {
  templateId: number;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface GetTemplateListResponse {
  templates: TemplateSummaryDto[];
  totalCount: number;
}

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
  fields: TemplateFieldDto[];
  steps: TemplateStepDto[];
  createdAt: string;
  updatedAt: string;
}

export type GetTemplateDetailResponse = TemplateDetailDto;

// =============================================================================
// 요청 DTO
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
  fields?: UpdateTemplateFieldRequest[];
  steps?: UpdateTemplateStepRequest[];
}

export interface DeleteTemplateResponse {
  success: boolean;
}
