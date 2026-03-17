// =============================================================================
// Office Users (Staff) — backend DTO
// =============================================================================

/** Role. Labels: OFFICE, WORKER, CLIENT */
export type Role = 'OFFICE' | 'WORKER' | 'CLIENT';

export interface UserListResponse {
  userId: number;
  email: string;
  fullName: string;
  phone?: string;
  role: Role;
  clientId?: number;
  isMaster: boolean;
  isActive: boolean;
  address?: string;
}

export interface RegisterUserRequest {
  email: string;
  fullName: string;
  clientId: number;
  role: Role;
  isMaster?: boolean;
  phone?: string;
  address?: string;
}

export type UserUpdateRequest = Partial<
  Omit<RegisterUserRequest, 'email'> & { email?: string }
>;

export interface RegisterUserResponse {
  userId: number;
  email: string;
  fullName: string;
}
