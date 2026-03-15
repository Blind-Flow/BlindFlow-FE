// =============================================================================
// Job 생성 (백엔드 DTO 기준)
// =============================================================================

export interface SectionCreateDto {
  templateId: number;
  sectionName?: string;
  items: ItemCreateDto[];
}

export interface ItemCreateDto {
  itemData: Record<string, unknown>;
}

export interface JobCreateRequest {
  clientId: number;
  categoryId: number;
  jobNo: string;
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
