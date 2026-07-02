// =============================================================================
// Office Clients — backend DTO
// =============================================================================

export interface ClientResponse {
  clientId: number;
  code: string;
  name: string;
  /** Office-shared notes about this client (optional). */
  remarks?: string | null;
  isActive: boolean;
  createdAt: string; // ISO 8601
}

export interface ClientCreateRequest {
  code: string;
  name: string;
}

export interface ClientUpdateRequest {
  code?: string;
  name?: string;
  remarks?: string;
}
