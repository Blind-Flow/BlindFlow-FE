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
import { mockWorkstations } from './mock/workstationMock';

const BASE = '/office/workstations';

// NEXT_PUBLIC_USE_MOCK=true 인 환경에서는 백엔드 대신 mock 사용
const useMock = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

// ----------------------------------------------------------------------------- 
// 목록 / 단건 조회
// -----------------------------------------------------------------------------

export function getWorkstations(): Promise<WorkstationResponse[]> {
  if (useMock) {
    return Promise.resolve(mockWorkstations);
  }
  return officeFetcher<WorkstationResponse[]>(BASE);
}

export function getWorkstation(
  workstationId: number
): Promise<WorkstationResponse> {
  if (useMock) {
    const found = mockWorkstations.find(
      (w) => w.workstationId === workstationId
    );
    if (!found) {
      return Promise.reject(new Error('Workstation not found (mock).'));
    }
    return Promise.resolve(found);
  }
  return officeFetcher<WorkstationResponse>(`${BASE}/${workstationId}`);
}

// ----------------------------------------------------------------------------- 
// 생성 / 수정 / 삭제(비활성화)
// -----------------------------------------------------------------------------

export function createWorkstation(
  body: WorkstationCreateRequest
): Promise<WorkstationResponse> {
  if (useMock) {
    // TODO: mock 사용 시 생성 로직 구현
    const now = new Date().toISOString();
    const mock: WorkstationResponse = {
      workstationId: Math.floor(Math.random() * 100000),
      code: body.code,
      name: body.name,
      isActive: true,
      createdAt: now,
    };
    return Promise.resolve(mock);
  }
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
  if (useMock) {
    // TODO: mock 사용 시 수정 로직 구현
    return Promise.reject(new Error('Workstation mock is not implemented.'));
  }
  return officeFetcher<WorkstationResponse>(`${BASE}/${workstationId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function deleteWorkstation(workstationId: number): Promise<void> {
  if (useMock) {
    // TODO: mock 사용 시 삭제(비활성화) 로직 구현
    return Promise.resolve();
  }
  return officeFetcher<void>(`${BASE}/${workstationId}`, {
    method: 'DELETE',
  });
}

