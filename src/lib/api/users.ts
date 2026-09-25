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

import { normalizeGetUsersParams } from '@/lib/users/listQuery';



const BASE = '/office/users';



export interface GetUsersParams {

  /** 0-based */

  page?: number;

  size?: number;

  sort?: string;

  /** Filter by role (backend query param) */

  role?: 'OFFICE' | 'WORKER' | 'CLIENT';

  /** contains, ignore case */

  fullName?: string;

  /** contains, ignore case */

  clientName?: string;

  /** exact match (e.g. World Blinds internal client for Staff) */

  clientId?: number;

  /** Filter by active state (undefined = no filter) */

  isActive?: boolean;

}



export function getUsers(

  params?: GetUsersParams

): Promise<PageResponse<UserListResponse>> {

  const normalized = normalizeGetUsersParams(params);

  const searchParams = new URLSearchParams();

  searchParams.set('page', String(normalized.page));

  searchParams.set('size', String(normalized.size));

  searchParams.set('sort', normalized.sort);

  if (normalized.role != null) searchParams.set('role', normalized.role);

  if (normalized.fullName != null) searchParams.set('fullName', normalized.fullName);

  if (normalized.clientName != null) searchParams.set('clientName', normalized.clientName);

  if (normalized.clientId != null) searchParams.set('clientId', String(normalized.clientId));

  if (normalized.isActive != null) searchParams.set('isActive', String(normalized.isActive));

  const url = `${BASE}?${searchParams.toString()}`;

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



export function activateUser(userId: number): Promise<UserListResponse> {

  return officeFetcher<UserListResponse>(`${BASE}/${userId}/activate`, {

    method: 'PATCH',

  });

}



export function resetPassword(userId: number): Promise<void> {

  return officeFetcher<void>(`${BASE}/${userId}/reset-password`, {

    method: 'POST',

  });

}

