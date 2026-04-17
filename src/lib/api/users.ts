// =============================================================================
// Office Users (Staff) API
// =============================================================================

import { officeFetcher } from './office';
import type {
  UserListResponse,
  RegisterUserRequest,
  UserUpdateRequest,
  RegisterUserResponse,
} from '@/types/user';
import type { PageResponse } from '@/types/api';

const BASE = '/office/users';

export interface GetUsersParams {
  /** 0-based */
  page?: number;
  size?: number;
  sort?: string;
  /** Filter by role (backend query param) */
  role?: 'OFFICE' | 'WORKER' | 'CLIENT';
}

export function getUsers(
  params?: GetUsersParams
): Promise<PageResponse<UserListResponse>> {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) searchParams.set('sort', params.sort);
  if (params?.role != null) searchParams.set('role', params.role);
  const query = searchParams.toString();
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<PageResponse<UserListResponse>>(url);
}

export function getUser(userId: number): Promise<UserListResponse> {
  return officeFetcher<UserListResponse>(`${BASE}/${userId}`);
}

export function registerUser(
  body: RegisterUserRequest
): Promise<RegisterUserResponse> {
  return officeFetcher<RegisterUserResponse>(BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateUser(
  userId: number,
  body: UserUpdateRequest
): Promise<RegisterUserResponse> {
  return officeFetcher<RegisterUserResponse>(`${BASE}/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteUser(userId: number): Promise<void> {
  return officeFetcher<void>(`${BASE}/${userId}`, { method: 'DELETE' });
}

export function resetPassword(userId: number): Promise<void> {
  return officeFetcher<void>(`${BASE}/${userId}/reset-password`, {
    method: 'POST',
  });
}
