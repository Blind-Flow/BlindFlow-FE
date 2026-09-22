// =============================================================================
// Factory Status 엑셀 업로드 DTO (백엔드 스펙 반영)
// =============================================================================

export type FactoryJobStatus =
  | 'READY'
  | 'IN_PROGRESS'
  | 'HOLD_CANCELLED'
  | 'UNKNOWN';

// POST /office/factory-status/excel, GET /office/factory-status
export interface FactoryStatusSyncResultResponse {
  totalParsed: number;
  byStatus: Record<FactoryJobStatus, number>;
  unknownRows: number[];
  uploadedAt: string | null; // ISO datetime, null이면 업로드 이력 없음
}

// GET /client/factory-status
export interface FactoryStatusItemResponse {
  orderNo: string;
  jobNo: string | null;
  details: string;
  status: FactoryJobStatus;
  orderDate: string | null; // ISO date (yyyy-MM-dd)
}

// GET /client/factory-status
export interface ClientFactoryStatusResponse {
  syncedAt: string | null; // ISO datetime, null이면 업로드 이력 없음
  items: FactoryStatusItemResponse[];
}
