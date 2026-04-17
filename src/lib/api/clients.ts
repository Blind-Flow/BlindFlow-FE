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

const BASE = '/office/clients';

export interface GetClientsParams {
  /** 0-based */
  page?: number;
  size?: number;
  sort?: string;
  /** Filter: client code (e.g. contains). Backend may combine with name as OR for search. */
  code?: string;
  /** Filter: client name (e.g. contains). Backend may combine with code as OR for search. */
  name?: string;
}

export function getClients(
  params?: GetClientsParams
): Promise<PageResponse<ClientResponse>> {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) searchParams.set('sort', params.sort);
  if (params?.code != null && params.code.trim() !== '')
    searchParams.set('code', params.code.trim());
  if (params?.name != null && params.name.trim() !== '')
    searchParams.set('name', params.name.trim());
  const query = searchParams.toString();
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<PageResponse<ClientResponse>>(url);
}

export function getClient(clientId: number): Promise<ClientResponse> {
  return officeFetcher<ClientResponse>(`${BASE}/${clientId}`);
}

/**
 * Search clients by code + name (office: one query matches code or name).
 * Uses GET /office/clients with code and name params (same value → backend typically OR).
 */
export function searchClients(params?: {
  q?: string;
  page?: number;
  size?: number;
}): Promise<PageResponse<ClientResponse>> {
  const q = (params?.q ?? '').trim();
  return getClients({
    page: params?.page ?? 0,
    size: params?.size ?? 25,
    ...(q ? { code: q, name: q } : {}),
  });
}

export function createClient(
  body: ClientCreateRequest
): Promise<ClientResponse> {
  return officeFetcher<ClientResponse>(BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateClient(
  clientId: number,
  body: ClientUpdateRequest
): Promise<ClientResponse> {
  return officeFetcher<ClientResponse>(`${BASE}/${clientId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteClient(clientId: number): Promise<void> {
  return officeFetcher<void>(`${BASE}/${clientId}`, { method: 'DELETE' });
}
