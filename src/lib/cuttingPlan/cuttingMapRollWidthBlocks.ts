import type { CuttingPlanCut } from "@/types/cuttingPlan";

export type RollWidthSortOrder = "asc" | "desc";

export type RollWidthCutBlock = {
  rollWidthMm: number;
  cuts: CuttingPlanCut[];
};

function isFiniteRollWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Stable React key for a cut card (`roll_width_mm` + `cut_sequence` are only unique per width). */
export function cuttingCutReactKey(cut: CuttingPlanCut, index?: number): string {
  const base = `${cut.roll_width_mm}-${cut.cut_sequence}`;
  return index == null ? base : `${base}-${index}`;
}

/**
 * Group consecutive `cuts[]` entries by `roll_width_mm`, then order blocks by width.
 * Order within each block matches the source array (cut_sequence / pull order preserved).
 */
export function segmentCutsByRollWidth(
  cuts: CuttingPlanCut[],
  blockOrder: RollWidthSortOrder
): RollWidthCutBlock[] {
  if (cuts.length === 0) return [];

  const blocks: RollWidthCutBlock[] = [];

  for (const cut of cuts) {
    const width = cut.roll_width_mm;
    const last = blocks[blocks.length - 1];

    if (
      last &&
      isFiniteRollWidth(width) &&
      isFiniteRollWidth(last.rollWidthMm) &&
      last.rollWidthMm === width
    ) {
      last.cuts.push(cut);
    } else {
      blocks.push({
        rollWidthMm: width,
        cuts: [cut],
      });
    }
  }

  const sign = blockOrder === "asc" ? 1 : -1;

  return [...blocks].sort((a, b) => {
    const aOk = isFiniteRollWidth(a.rollWidthMm);
    const bOk = isFiniteRollWidth(b.rollWidthMm);
    if (!aOk && !bOk) return 0;
    if (!aOk) return 1;
    if (!bOk) return -1;
    const diff = a.rollWidthMm - b.rollWidthMm;
    if (diff === 0) return 0;
    return diff * sign;
  });
}
