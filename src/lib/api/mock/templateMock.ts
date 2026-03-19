import type {
  GetTemplateListResponse,
  TemplateDetailDto,
  DeleteTemplateResponse,
} from "@/types/template";

/** 리스트 조회 mock — 빈 목록 + 샘플 2개로 UI 확인용 */
export const mockTemplateList: GetTemplateListResponse = {
  templates: [
    {
      templateId: 1,
      name: "Default job template",
      description: "Default template for manufacturing steps",
      isActive: true,
      createdAt: "2025-01-15T09:00:00.000Z",
      updatedAt: "2025-03-10T14:30:00.000Z",
    },
    {
      templateId: 2,
      name: "Quality inspection template",
      description: "Fields for inspection steps",
      isActive: true,
      createdAt: "2025-02-01T10:00:00.000Z",
      updatedAt: "2025-03-12T11:00:00.000Z",
    },
  ],
  totalCount: 2,
};

/** 단건 조회/수정 mock — templateId 1, 2에 대응 (필드=템플릿 레벨, 공정=필드 없음) */
export const mockTemplateDetails: Record<number, TemplateDetailDto> = {
  1: {
    templateId: 1,
    name: "Default job template",
    description: "Default template for manufacturing steps",
    isActive: true,
    fields: [
      {
        fieldId: 1001,
        name: "height",
        label: "Height",
        type: "NUMBER",
        options: { required: true, order: 0, placeholder: "mm" },
      },
      {
        fieldId: 1002,
        name: "width",
        label: "Width",
        type: "NUMBER",
        options: { required: true, order: 1, placeholder: "mm" },
      },
      {
        fieldId: 1003,
        name: "lot_number",
        label: "LOT number",
        type: "TEXT",
        options: { required: true, order: 2, placeholder: "LOT-YYYYMMDD-001" },
      },
      {
        fieldId: 1004,
        name: "status",
        label: "Status",
        type: "SELECT",
        options: { required: true, order: 3 },
        selectOptions: [
          { value: "done", label: "Done" },
          { value: "pending", label: "Pending" },
        ],
      },
    ],
    steps: [
      { stepId: 101, name: "Material check", order: 0, description: "Incoming material inspection", defaultWorkstationId: 1 },
      { stepId: 102, name: "Work complete", order: 1, description: "Step completion check", defaultWorkstationId: 9 },
    ],
    createdAt: "2025-01-15T09:00:00.000Z",
    updatedAt: "2025-03-10T14:30:00.000Z",
  },
  2: {
    templateId: 2,
    name: "Quality inspection template",
    description: "Fields for inspection steps",
    isActive: true,
    fields: [
      {
        fieldId: 2001,
        name: "result",
        label: "Pass/Fail",
        type: "RADIO",
        options: { required: true, order: 0 },
        selectOptions: [
          { value: "pass", label: "Pass" },
          { value: "fail", label: "Fail" },
        ],
      },
    ],
    steps: [
      { stepId: 201, name: "Inspection", order: 0, defaultWorkstationId: 10 },
    ],
    createdAt: "2025-02-01T10:00:00.000Z",
    updatedAt: "2025-03-12T11:00:00.000Z",
  },
};

/** DELETE 응답 mock */
export const mockDeleteResponse: DeleteTemplateResponse = {
  success: true,
};
