// =============================================================================
// Factory Status 엑셀 업로드 DTO (백엔드 스펙 반영)
// =============================================================================

export type FactoryJobStatus =
  | 'READY'
  | 'IN_PROGRESS'
  | 'HOLD_CANCELLED'
  | 'UNKNOWN'
  | 'PICKED_UP'; // Picked up 시트 행 전용 — 색 판정 없이 고정 (#351)

// 엑셀의 어느 시트에서 온 행인지 (#351)
export type FactoryStatusSheet = 'WIP' | 'PICKED_UP';

// 시트 하나의 업로드 반영 결과
export interface FactoryStatusSheetSummary {
  totalParsed: number;
  // 그 시트에서 나올 수 있는 상태만 담김 (WIP: 색 판정 상태 4개, Picked up: PICKED_UP)
  byStatus: Partial<Record<FactoryJobStatus, number>>;
  unknownRows: number[]; // WIP만 해당, Picked up은 항상 빈 배열
  // JOB#는 있지만 스킵 규칙에 걸려 빠진 엑셀 행 번호. 업로드 응답에만 있고 GET 요약에서는 null
  skippedRows: number[] | null;
}

// POST /office/factory-status/excel, GET /office/factory-status
export interface FactoryStatusSyncResultResponse {
  wip: FactoryStatusSheetSummary;
  pickedUp: FactoryStatusSheetSummary;
  uploadedAt: string | null; // ISO datetime, null이면 업로드 이력 없음
}

// GET /client/factory-status
export interface FactoryStatusItemResponse {
  id: number; // 스냅샷 내 유일한 행 식별자 (Order No + Job# 중복 행이 있고, 두 시트의 엑셀 행 번호도 겹침)
  orderNo: string;
  jobNo: string | null;
  details: string;
  status: FactoryJobStatus;
  orderDate: string | null; // ISO date (yyyy-MM-dd)
  sheet: FactoryStatusSheet;
  pickedUpDate: string | null; // ISO date (yyyy-MM-dd), Picked up 행만 있음
  excelRowNumber: number;
}

// GET /client/factory-status
export interface ClientFactoryStatusResponse {
  syncedAt: string | null; // ISO datetime, null이면 업로드 이력 없음 (전체 기준 — 이 Client 행이 0개여도 채워짐)
  pickedUpFrom: string | null; // ISO date, Picked up 시트 전체(Client 구분 없음)의 가장 이른 픽업일
  pickedUpTo: string | null; // ISO date, 가장 늦은 픽업일
  items: FactoryStatusItemResponse[];
}

// GET /office/factory-status/items — Client에게 노출되는 행 (#356)
// 등록된 Client에 매칭된 행만 내려오고, HOLD_CANCELLED는 포함 (숨김은 FE가 Client 화면과 같은 규칙으로 처리)
export interface OfficeFactoryStatusItemResponse extends FactoryStatusItemResponse {
  clientCode: string; // 이 행이 노출되는 Client의 code (clients.code)
  clientName: string;
  // 엑셀 E열 BAY#, 비었으면 null (#378). Office 전용 — Client 응답에는 없으므로 FactoryStatusItemResponse에 넣지 말 것.
  // optional: BE 배포 전 응답에는 필드 자체가 없을 수 있음
  bayNo?: string | null;
}

// GET /office/factory-status/items (#356)
export interface OfficeFactoryStatusListResponse {
  syncedAt: string | null; // ISO datetime, null이면 업로드 이력 없음
  pickedUpFrom: string | null; // ISO date, Picked up 시트 전체의 가장 이른 픽업일
  pickedUpTo: string | null; // ISO date, 가장 늦은 픽업일
  items: OfficeFactoryStatusItemResponse[];
}
