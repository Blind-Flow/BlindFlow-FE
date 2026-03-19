// =============================================================================
// Workstation 마스터 DTO (백엔드 스펙 반영)
// =============================================================================

// POST /office/workstations
export interface WorkstationCreateRequest {
  code: string; // 작업대 코드 (<= 30자)
  name: string; // 작업대 이름 (<= 50자)
}

// PATCH /office/workstations/{workstationId}
export interface WorkstationUpdateRequest {
  code?: string; // null/undefined면 변경 없음
  name?: string;
}

// 공통 응답 DTO
export interface WorkstationResponse {
  workstationId: number;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string; // ISO datetime
}

