"use client";

import { ArrowUpDown } from "lucide-react";
import type { RollWidthSortOrder } from "@/lib/cuttingPlan/cuttingMapRollWidthBlocks";
import type { CuttingPlanData } from "@/types/cuttingPlan";

export type { RollWidthSortOrder };

const ROLL_WIDTH_SORT_LABEL: Record<RollWidthSortOrder, string> = {
  desc: "Roll width: widest first",
  asc: "Roll width: narrowest first",
};

export function planDataNeedsRollWidthSort(
  planData?: CuttingPlanData | null
): boolean {
  const groups = planData?.fabric_groups ?? [];
  return groups.some((g) => (g.cuts?.length ?? 0) > 1);
}

export function RollWidthSortControl({
  value,
  onChange,
  compact,
}: {
  value: RollWidthSortOrder;
  onChange: (order: RollWidthSortOrder) => void;
  compact?: boolean;
}) {
  const label = ROLL_WIDTH_SORT_LABEL[value];
  const next: RollWidthSortOrder = value === "desc" ? "asc" : "desc";

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => onChange(next)}
      className={[
        "inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50",
        compact ? "size-10" : "size-11",
      ].join(" ")}
    >
      <ArrowUpDown
        className={[
          "size-5 shrink-0 transition-transform",
          value === "asc" ? "rotate-180" : "",
        ].join(" ")}
        aria-hidden
      />
    </button>
  );
}
