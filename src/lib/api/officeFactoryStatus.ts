// =============================================================================
// Factory Status 엑셀 업로드 API
// =============================================================================

import { officeFetcher } from './office';
import type { FactoryStatusSyncResultResponse } from '@/types/factoryStatus';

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
