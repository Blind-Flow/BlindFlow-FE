// =============================================================================
// Office Clients API
// =============================================================================

import { officeFetcher } from './office';
import { normalizeGetClientsParams } from '@/lib/clients/listQuery';
import type {
  ClientResponse,
  ClientCreateRequest,
  ClientUpdateRequest,
} from '@/types/client';
import type { PageResponse } from '@/types/api';
import type { UserListResponse } from '@/types/user';

const BASE = '/office/clients';

export interface GetClientsParams {
  /** 0-based */
  page?: number;
  size?: number;
  sort?: string;
  /**
   * 비어 있지 않으면 code/name은 무시되고 고객 코드·고객명 통합 부분 검색(OR).
   * 없거나 공백만이면 code/name 필터만 사용.
   */
  keyword?: string;
  /** keyword가 없을 때: client code 필터 */
  code?: string;
  /** keyword가 없을 때: client name 필터 */
  name?: string;
  /** Filter by active state (undefined = no filter) */
  isActive?: boolean;
}

export interface GetClientUsersParams {
  /** 0-based */
  page?: number;
  size?: number;
  sort?: string;
}

export function getClients(
  params?: GetClientsParams
): Promise<PageResponse<ClientResponse>> {
  const normalized = normalizeGetClientsParams(params);
  const searchParams = new URLSearchParams();
  searchParams.set('page', String(normalized.page));
  searchParams.set('size', String(normalized.size));
  searchParams.set('sort', normalized.sort);
  if (normalized.keyword != null) {
    searchParams.set('keyword', normalized.keyword);
  } else {
    if (normalized.code != null) searchParams.set('code', normalized.code);
    if (normalized.name != null) searchParams.set('name', normalized.name);
  }
  if (normalized.isActive != null) searchParams.set('isActive', String(normalized.isActive));
  const url = `${BASE}?${searchParams.toString()}`;
  return officeFetcher<PageResponse<ClientResponse>>(url);
}

export function getClient(clientId: number): Promise<ClientResponse> {
  return officeFetcher<ClientResponse>(`${BASE}/${clientId}`);
}

export function getClientUsers(
  clientId: number,
  params?: GetClientUsersParams
): Promise<PageResponse<UserListResponse>> {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) searchParams.set('sort', params.sort);
  const query = searchParams.toString();
  const url = query ? `${BASE}/${clientId}/users?${query}` : `${BASE}/${clientId}/users`;
  return officeFetcher<PageResponse<UserListResponse>>(url);
}

/** 통합 검색: GET /office/clients?keyword=… (code/name 중복 미전송) */
export function searchClients(params?: {
  q?: string;
  page?: number;
  size?: number;
}): Promise<PageResponse<ClientResponse>> {
  const q = (params?.q ?? '').trim();
  return getClients({
    page: params?.page ?? 0,
    size: params?.size ?? 25,
    ...(q ? { keyword: q } : {}),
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

export function activateClient(clientId: number): Promise<ClientResponse> {
  return officeFetcher<ClientResponse>(`${BASE}/${clientId}/activate`, {
    method: 'PATCH',
  });
}
