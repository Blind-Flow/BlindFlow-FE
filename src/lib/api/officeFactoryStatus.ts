// =============================================================================
// Factory Status 엑셀 업로드 API
// =============================================================================

import { officeFetcher } from './office';
import type {
  FactoryStatusSyncResultResponse,
  OfficeFactoryStatusListResponse,
} from '@/types/factoryStatus';

const BASE = '/office/factory-status';

export function uploadFactoryStatusExcel(
  file: File
): Promise<FactoryStatusSyncResultResponse> {
  const formData = new FormData();
  formData.append('file', file);
  return officeFetcher<FactoryStatusSyncResultResponse>(`${BASE}/excel`, {
    method: 'POST',
    body: formData,
  });
}

export function getFactoryStatusSummary(): Promise<FactoryStatusSyncResultResponse> {
  return officeFetcher<FactoryStatusSyncResultResponse>(BASE);
}

// Client에게 노출되는 행 전체 (WIP + Picked up, 등록된 Client 매칭 행만) — 필터·검색은 FE에서 (#356)
export function getFactoryStatusItems(): Promise<OfficeFactoryStatusListResponse> {
  return officeFetcher<OfficeFactoryStatusListResponse>(`${BASE}/items`);
}
