// =============================================================================
// Office Clients — backend DTO
// =============================================================================

/** Client type. Labels: INTERNAL, EXTERNAL */
export type ClientType = 'INTERNAL' | 'EXTERNAL';

export interface ClientResponse {
  clientId: number;
  code: string;
  name: string;
  type: ClientType;
  isActive: boolean;
  createdAt: string; // ISO 8601
}

export interface ClientCreateRequest {
  code: string;
  name: string;
  type: ClientType;
}

export interface ClientUpdateRequest {
  code?: string;
  name?: string;
  type?: ClientType;
}
