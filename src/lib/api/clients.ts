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
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) searchParams.set('sort', params.sort);
  const keywordTrim = params?.keyword?.trim() ?? '';
  if (keywordTrim !== '') {
    searchParams.set('keyword', keywordTrim);
  } else {
    if (params?.code != null && params.code.trim() !== '')
      searchParams.set('code', params.code.trim());
    if (params?.name != null && params.name.trim() !== '')
      searchParams.set('name', params.name.trim());
  }
  const query = searchParams.toString();
  const url = query ? `${BASE}?${query}` : BASE;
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
