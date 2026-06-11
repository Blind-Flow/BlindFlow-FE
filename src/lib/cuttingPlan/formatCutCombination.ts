import type { CuttingPlanCut, CuttingPlanItemSnapshot } from "@/types/cuttingPlan";
import {
  formatPlanItemDisplayNumber,
  getCuttingPlanItemDimensionLine,
} from "@/lib/cuttingPlan/cuttingPlanItemLabel";

/** Text line: `7 (1240×2100) | 18/19` — waste omitted. */
export function formatCutCombination(
  cut: CuttingPlanCut,
  displayIndexByItemId: Map<number, number>,
  dimensionItems: CuttingPlanItemSnapshot[]
): string {
  const columns = cut.columns ?? [];

  const columnTexts: string[] = [];
  for (const column of columns) {
    const stacked = column.stacked_items ?? [];
    const tokens: string[] = [];

    for (const slot of stacked) {
      if (slot.is_waste) continue;
      if (slot.item_id == null) continue;

      const dims = getCuttingPlanItemDimensionLine(dimensionItems, slot.item_id);
      const num = formatPlanItemDisplayNumber(slot.item_id, displayIndexByItemId);
      tokens.push(dims ? `${num} (${dims})` : num);
    }

    if (tokens.length === 0) continue;
    columnTexts.push(tokens.join("/"));
  }

  return columnTexts.length > 0 ? columnTexts.join(" | ") : "—";
}
