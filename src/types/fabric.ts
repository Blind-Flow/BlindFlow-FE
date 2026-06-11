// =============================================================================
// Fabric (원단) — Office /office/fabrics DTO
// =============================================================================

export interface FabricResponse {
  fabricId: number;
  name: string;
  /** BE FabricTextNormalizer — typically UPPER (e.g. IVORY, UNKNOWN) */
  colour: string;
  rollWidthMm: number;
  isActive: boolean;
  createdAt: string; // ISO 8601
}

export interface FabricCreateRequest {
  name: string;
  colour: string;
  rollWidthMm: number;
}

export interface FabricPatchRequest {
  name?: string;
  colour?: string;
  rollWidthMm?: number;
  isActive?: boolean;
}

/** GET /office/fabrics query — `active` (not isActive) */
export interface FabricListParams {
  /** Exact name match (not partial / LIKE) */
  name?: string;
  /** Exact colour match (not partial / LIKE) */
  colour?: string;
  active?: boolean;
}
