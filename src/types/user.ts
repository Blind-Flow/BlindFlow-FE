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
  clientName?: string;
  isMaster: boolean;
  isActive: boolean;
  address?: string;
  /** CLIENT that has not set a password via OTP yet (pending activation). Always false for OFFICE/WORKER. */
  activationPending: boolean;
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

/**
 * PATCH /office/users/{userId} request body (office API).
 * Matches Swagger: email, fullName, phone, role, clientId, isMaster, address.
 */
export interface UserUpdateRequest {
  email: string;
  fullName: string;
  phone?: string;
  role: Role;
  clientId?: number;
  isMaster: boolean;
  address?: string;
}

export interface RegisterUserResponse {
  userId: number;
  email: string;
  fullName: string;
}
