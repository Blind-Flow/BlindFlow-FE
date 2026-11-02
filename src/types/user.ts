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
  /** Factory Status 장부 쓰기 플래그 저장값(#360) — Master는 이 값과 무관하게 항상 쓰기 가능 */
  canEditFactoryStatus: boolean;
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
  /** Factory Status 장부 쓰기 플래그(#360). 생략 = 변경 없음 */
  canEditFactoryStatus?: boolean;
}

export interface RegisterUserResponse {
  userId: number;
  email: string;
  fullName: string;
}
