import type { Role } from "@/types/user";

// =============================================================================
// GET /me, PATCH /me — Office · Client (WORKER 불가)
// =============================================================================

export interface MeResponse {
  email: string;
  role: Role;
  isMaster: boolean;
  canEditFactoryStatus: boolean; // Factory Status 장부 쓰기 플래그(Master는 이 값과 무관하게 쓰기 가능) — #358
  fullName: string;
  phone: string | null;
  address: string | null;
  clientName: string;
}

export interface MeUpdateRequest {
  fullName?: string | null;
  phone?: string | null;
  address?: string | null;
}
