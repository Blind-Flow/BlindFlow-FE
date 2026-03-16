// =============================================================================
// Office Clients API
// =============================================================================

import { officeFetcher } from './office';
import type {
  ClientResponse,
  ClientCreateRequest,
  ClientUpdateRequest,
} from '@/types/client';
import type { PageResponse } from '@/types/api';
import {
  getMockClients,
  getMockClient,
  createMockClient,
  updateMockClient,
  deleteMockClient,
} from './mock/clientMock';

const BASE = '/office/clients';
const useMock = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

export interface GetClientsParams {
  /** 0-based */
  page?: number;
  size?: number;
  sort?: string;
}

export function getClients(
  params?: GetClientsParams
): Promise<PageResponse<ClientResponse>> {
  if (useMock) {
    return getMockClients({ page: params?.page, size: params?.size });
  }
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) searchParams.set('sort', params.sort);
  const query = searchParams.toString();
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<PageResponse<ClientResponse>>(url);
}

export function getClient(clientId: number): Promise<ClientResponse> {
  if (useMock) {
    return getMockClient(clientId).then((c) => {
      if (!c) throw new Error('Client not found.');
      return c;
    });
  }
  return officeFetcher<ClientResponse>(`${BASE}/${clientId}`);
}

export function createClient(
  body: ClientCreateRequest
): Promise<ClientResponse> {
  if (useMock) return createMockClient(body);
  return officeFetcher<ClientResponse>(BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateClient(
  clientId: number,
  body: ClientUpdateRequest
): Promise<ClientResponse> {
  if (useMock) {
    return updateMockClient(clientId, body).then((c) => {
      if (!c) throw new Error('Client not found.');
      return c;
    });
  }
  return officeFetcher<ClientResponse>(`${BASE}/${clientId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteClient(clientId: number): Promise<void> {
  if (useMock) return deleteMockClient(clientId);
  return officeFetcher<void>(`${BASE}/${clientId}`, { method: 'DELETE' });
}
