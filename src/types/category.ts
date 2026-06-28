// =============================================================================
// Category (대분류) — 백엔드 DTO 기준
// =============================================================================

export interface CategoryResponse {
  categoryId: number;
  code: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string; // ISO 8601
}

export interface CategoryCreateRequest {
  code: string;
  name: string;
  sortOrder?: number;
}

export interface CategoryUpdateRequest {
  code?: string;
  name?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface CategoryListParams {
  /** omit = all; true = active only; false = inactive only */
  active?: boolean;
}
