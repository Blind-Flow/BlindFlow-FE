// =============================================================================
// Workstation 마스터 API
// - 목록 조회, 단건 조회, 생성, 수정, 삭제(비활성화)
// =============================================================================

import { officeFetcher } from './office';
import type {
  WorkstationCreateRequest,
  WorkstationUpdateRequest,
  WorkstationResponse,
} from '@/types/workstation';

const BASE = '/office/workstations';

export function getWorkstations(): Promise<WorkstationResponse[]> {
  return officeFetcher<WorkstationResponse[]>(BASE);
}

export function getWorkstation(
  workstationId: number
): Promise<WorkstationResponse> {
  return officeFetcher<WorkstationResponse>(`${BASE}/${workstationId}`);
}

export function createWorkstation(
  body: WorkstationCreateRequest
): Promise<WorkstationResponse> {
  return officeFetcher<WorkstationResponse>(BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function updateWorkstation(
  workstationId: number,
  body: WorkstationUpdateRequest
): Promise<WorkstationResponse> {
  return officeFetcher<WorkstationResponse>(`${BASE}/${workstationId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function deleteWorkstation(workstationId: number): Promise<void> {
  return officeFetcher<void>(`${BASE}/${workstationId}`, {
    method: 'DELETE',
  });
}
