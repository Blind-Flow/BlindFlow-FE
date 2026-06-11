import type { CuttingPlanCut } from "@/types/cuttingPlan";

export interface CutLayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
  itemId: number | null;
  isWaste: boolean;
  columnSequence: number;
}

export interface CutLayout {
  canvasWidth: number;
  canvasHeight: number;
  columnsWidthSum: number;
  rightMarginWidth: number;
  rects: CutLayoutRect[];
}

/** Compute mm rects for one cut (roll width × pull length). */
export function layoutCut(cut: CuttingPlanCut): CutLayout {
  const canvasWidth = cut.roll_width_mm;
  const canvasHeight = cut.pull_length_mm;
  /** BE post-process order (column_sequence); do not re-sort client-side */
  const columns = cut.columns ?? [];

  let x = 0;
  const rects: CutLayoutRect[] = [];

  for (const column of columns) {
    let y = 0;
    for (const slot of column.stacked_items) {
      rects.push({
        x,
        y,
        width: column.width_mm,
        height: slot.height_mm,
        itemId: slot.item_id,
        isWaste: slot.is_waste,
        columnSequence: column.column_sequence,
      });
      y += slot.height_mm;
    }
    x += column.width_mm;
  }

  const columnsWidthSum = columns.reduce((sum, c) => sum + c.width_mm, 0);

  return {
    canvasWidth,
    canvasHeight,
    columnsWidthSum,
    rightMarginWidth: Math.max(0, canvasWidth - columnsWidthSum),
    rects,
  };
}
