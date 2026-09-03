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
export function layoutCut(
  cut: CuttingPlanCut,
  options?: {
    wasteMergeThresholdMm?: number;
    /** Real item width lookup — a column's width_mm is shared by every stacked
     * item in it (BE's Step2 anchor+side pattern unifies the column to the
     * widest item's width), so a narrower item is split into its true-width
     * product rect plus a width-waste rect for the leftover. */
    itemWidthMmById?: Map<number, number>;
  }
): CutLayout {
  const canvasWidth = cut.roll_width_mm;
  const canvasHeight = cut.pull_length_mm;
  /** BE post-process order (column_sequence); do not re-sort client-side */
  const columns = cut.columns ?? [];
  const wasteMergeThresholdMm = options?.wasteMergeThresholdMm;
  const itemWidthMmById = options?.itemWidthMmById;

  let x = 0;
  const rects: CutLayoutRect[] = [];

  for (const column of columns) {
    let y = 0;
    /** Rect(s) drawn for the row just processed — 1 (plain item/waste) or 2
     * (item narrower than the column). Kiosk height-merge below extends every
     * rect here together so a split row still reads as one block. */
    let lastRowRects: CutLayoutRect[] = [];

    for (const slot of column.stacked_items) {
      /**
       * Kiosk-only: waste always trails the real items in a column (BE appends it
       * last), so merging it into the preceding row never crosses a real item
       * boundary — it only ever absorbs the final leftover.
       */
      const canMergeIntoPreviousRow =
        wasteMergeThresholdMm != null &&
        slot.is_waste &&
        slot.height_mm <= wasteMergeThresholdMm &&
        lastRowRects.length > 0;

      if (canMergeIntoPreviousRow) {
        for (const rect of lastRowRects) {
          rect.height += slot.height_mm;
        }
        y += slot.height_mm;
        continue;
      }

      if (slot.is_waste) {
        /**
         * Mirror the previous row's x-boundaries (if it was split into a
         * narrower product + width-waste) so this waste lines up with it —
         * the portion under the width-waste then reads as one continuous
         * rect instead of a mismatched-width step.
         */
        const laneSource = lastRowRects.length > 0 ? lastRowRects : null;
        if (laneSource) {
          for (const lane of laneSource) {
            rects.push({
              x: lane.x,
              y,
              width: lane.width,
              height: slot.height_mm,
              itemId: null,
              isWaste: true,
              columnSequence: column.column_sequence,
            });
          }
        } else {
          rects.push({
            x,
            y,
            width: column.width_mm,
            height: slot.height_mm,
            itemId: null,
            isWaste: true,
            columnSequence: column.column_sequence,
          });
        }
        lastRowRects = [];
        y += slot.height_mm;
        continue;
      }

      const realWidthMm =
        slot.item_id != null ? itemWidthMmById?.get(slot.item_id) : undefined;
      const isNarrowerThanColumn =
        realWidthMm != null && realWidthMm < column.width_mm;

      const itemRect: CutLayoutRect = {
        x,
        y,
        width: isNarrowerThanColumn ? realWidthMm : column.width_mm,
        height: slot.height_mm,
        itemId: slot.item_id,
        isWaste: false,
        columnSequence: column.column_sequence,
      };
      rects.push(itemRect);
      lastRowRects = [itemRect];

      if (isNarrowerThanColumn) {
        const widthWasteRect: CutLayoutRect = {
          x: x + realWidthMm,
          y,
          width: column.width_mm - realWidthMm,
          height: slot.height_mm,
          itemId: null,
          isWaste: true,
          columnSequence: column.column_sequence,
        };
        rects.push(widthWasteRect);
        lastRowRects.push(widthWasteRect);
      }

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
