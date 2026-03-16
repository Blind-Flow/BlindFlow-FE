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
import {
  getMockUsers,
  getMockUser,
  registerMockUser,
  updateMockUser,
  deleteMockUser,
  resetMockPassword,
} from './mock/userMock';

const BASE = '/office/users';
const useMock = process.env.NEXT_PUBLIC_USE_MOCK === 'true';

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
  if (useMock) {
    return getMockUsers({ page: params?.page, size: params?.size, sort: params?.sort, role: params?.role });
  }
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
  if (useMock) {
    return getMockUser(userId).then((u) => {
      if (!u) throw new Error('User not found.');
      return u;
    });
  }
  return officeFetcher<UserListResponse>(`${BASE}/${userId}`);
}

export function registerUser(
  body: RegisterUserRequest
): Promise<RegisterUserResponse> {
  if (useMock) return registerMockUser(body);
  return officeFetcher<RegisterUserResponse>(BASE, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateUser(
  userId: number,
  body: UserUpdateRequest
): Promise<RegisterUserResponse> {
  if (useMock) {
    return updateMockUser(userId, body).then((u) => {
      if (!u) throw new Error('User not found.');
      return u;
    });
  }
  return officeFetcher<RegisterUserResponse>(`${BASE}/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteUser(userId: number): Promise<void> {
  if (useMock) return deleteMockUser(userId);
  return officeFetcher<void>(`${BASE}/${userId}`, { method: 'DELETE' });
}

export function resetPassword(userId: number): Promise<void> {
  if (useMock) return resetMockPassword(userId);
  return officeFetcher<void>(`${BASE}/${userId}/reset-password`, {
    method: 'POST',
  });
}
