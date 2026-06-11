// =============================================================================
// Cutting plan — /office|kiosk/job-sections/{sectionId}/cutting-plan
// Top-level response: camelCase. planData tree: snake_case (Jackson @JsonNaming).
// =============================================================================

export type CuttingPlanStatus = "RUNNING" | "COMPLETED" | "FAILED";

/** GET / POST calculate — result */
export interface CuttingPlanResponse {
  planId: number;
  sectionId: number;
  status: CuttingPlanStatus;
  /** mm — may be omitted when NON_NULL strips null */
  totalConsumedLengthMm?: number;
  /** 0~1 proportion (e.g. 0.8234 → 82.3% in UI) */
  yieldRate?: number;
  /** Section total product area (mm²); null on legacy plans until recalculate */
  productAreaMm2?: number | null;
  /** Section total roll area (mm²); null on legacy plans until recalculate */
  rollAreaMm2?: number | null;
  errorMessage?: string;
  planData?: CuttingPlanData;
  /** Plan row first created; unchanged on recalculate */
  createdAt: string;
  /** Last calculate (save); UI "Calculated at" and stale checks */
  updatedAt?: string;
}

export interface CuttingPlanData {
  section_id: number;
  total_consumed_length_mm: number;
  /** 0~1 within planData (duplicate of top-level yieldRate) */
  yield_rate: number;
  fabric_groups: CuttingPlanFabricGroup[];
}

export interface CuttingPlanFabricGroup {
  fabric_name: string;
  /** May be omitted on legacy plans recalculated before colour grouping */
  fabric_colour?: string;
  available_roll_widths_mm: number[];
  used_roll_widths_mm: number[];
  total_cuts: number;
  /** Fabric pull sum (mm) */
  total_pull_length_mm?: number;
  /** Fabric product area (mm²); null on legacy plans until recalculate */
  product_area_mm2?: number | null;
  /** Fabric roll area (mm²); null on legacy plans until recalculate */
  roll_area_mm2?: number | null;
  /** product_area_mm2 / roll_area_mm2 (0~1) */
  yield_rate?: number;
  cuts: CuttingPlanCut[];
  /** Input snapshot for labels / reference lists */
  items: CuttingPlanItemSnapshot[];
}

export interface CuttingPlanCut {
  cut_sequence: number;
  roll_width_mm: number;
  pull_length_mm: number;
  columns: CuttingPlanColumn[];
}

export interface CuttingPlanColumn {
  column_sequence: number;
  width_mm: number;
  stacked_items: CuttingPlanStackedItem[];
}

export interface CuttingPlanStackedItem {
  item_id: number | null;
  height_mm: number;
  is_waste: boolean;
}

/** items[] entry — backend snapshot; extra keys allowed */
export interface CuttingPlanItemSnapshot {
  item_id: number;
  width_mm?: number;
  height_mm?: number;
  fabric_name?: string;
  fabric_colour?: string;
  label?: string;
  [key: string]: unknown;
}

/** CUTTING_ITEM400 — calculate validation failure */
export interface CuttingPlanItemValidationError {
  itemId: number;
  field: string;
  reason: string;
}

/** CUTTING_FABRIC400 */
export interface CuttingPlanFabricValidationError {
  fabricName: string;
  fabricColour?: string;
}
