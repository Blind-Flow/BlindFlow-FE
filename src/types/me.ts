import type { Role } from "@/types/user";

// =============================================================================
// GET /me, PATCH /me — Office · Client (WORKER 불가)
// =============================================================================

export interface MeResponse {
  email: string;
  role: Role;
  isMaster: boolean;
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
