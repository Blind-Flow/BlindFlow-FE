import type { TemplateDetailForGrid, JobCreateRequest } from "@/types/job";

/** 섹션 그리드 컬럼 정의용 — Template 선택 시 이 필드로 테이블 헤더 구성 */
export const mockTemplatesForGrid: TemplateDetailForGrid[] = [
  {
    templateId: 1,
    name: "Blinds template",
    fieldsSchema: [
      { field_id: "width", type: "NUMBER", required: true, options: [] },
      { field_id: "height", type: "NUMBER", required: true, options: [] },
      { field_id: "color", type: "TEXT", required: false, options: [] },
    ],
  },
  {
    templateId: 2,
    name: "Curtains template",
    fieldsSchema: [
      { field_id: "fabric", type: "TEXT", required: true, options: [] },
      { field_id: "length", type: "NUMBER", required: true, options: [] },
    ],
  },
  /** Test template: 18 columns for visibility testing */
  {
    templateId: 3,
    name: "Wide template (18 cols)",
    fieldsSchema: [
      { field_id: "width", type: "NUMBER", required: true, options: [] },
      { field_id: "height", type: "NUMBER", required: true, options: [] },
      { field_id: "depth", type: "NUMBER", required: false, options: [] },
      { field_id: "color", type: "TEXT", required: false, options: [] },
      { field_id: "fabric", type: "TEXT", required: false, options: [] },
      { field_id: "qty", type: "NUMBER", required: true, options: [] },
      { field_id: "unit", type: "TEXT", required: false, options: [] },
      { field_id: "lot_no", type: "TEXT", required: false, options: [] },
      { field_id: "due_date", type: "DATE", required: false, options: [] },
      { field_id: "notes", type: "TEXT", required: false, options: [] },
      { field_id: "spec_a", type: "TEXT", required: false, options: [] },
      { field_id: "spec_b", type: "TEXT", required: false, options: [] },
      { field_id: "spec_c", type: "NUMBER", required: false, options: [] },
      { field_id: "option_1", type: "TEXT", required: false, options: [] },
      { field_id: "option_2", type: "TEXT", required: false, options: [] },
      { field_id: "option_3", type: "TEXT", required: false, options: [] },
      { field_id: "remark_1", type: "TEXT", required: false, options: [] },
      { field_id: "remark_2", type: "TEXT", required: false, options: [] },
    ],
  },
];

/** Job 등록 폼 기본값/예시용 (참고용) */
export const mockJobCreatePayload: JobCreateRequest = {
  clientId: 1,
  categoryId: 1,
  jobNo: "JOB-2025-001",
  remarks: "긴급 주문",
  priority: 1,
  sections: [
    {
      templateId: 1,
      sectionName: "블라인드 섹션",
      items: [
        {
          itemData: { width: 1200, height: 1500, color: "white" },
        },
      ],
    },
  ],
};
