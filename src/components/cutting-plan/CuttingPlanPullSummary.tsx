"use client";

import { useMemo } from "react";
import { buildFabricPullBreakdown } from "@/lib/cuttingPlan/buildCuttingPlanSummaries";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";

export function CuttingPlanPullSummary({
  plan,
  variant = "kiosk",
}: {
  plan: CuttingPlanResponse;
  variant?: "kiosk" | "office";
}) {
  const breakdown = useMemo(() => buildFabricPullBreakdown(plan), [plan]);
  const isKiosk = variant === "kiosk";

  if (breakdown.fabrics.length === 0 && !breakdown.sectionTotalLine) {
    return null;
  }

  const sectionClass = isKiosk
    ? "mb-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 md:px-5 md:py-4"
    : "rounded-lg border border-slate-200 bg-white px-3 py-2.5";

  const totalClass = isKiosk
    ? "text-lg font-semibold text-slate-900 md:text-xl"
    : "text-sm font-semibold text-slate-900";

  const fabricHeaderClass = isKiosk
    ? "text-base font-semibold text-slate-900 md:text-lg"
    : "text-sm font-semibold text-slate-900";

  const rollClass = isKiosk
    ? "text-base font-medium text-slate-700 md:text-lg"
    : "text-xs font-medium text-slate-700";

  return (
    <div className={sectionClass} aria-label="Fabric pull lengths by roll width">
      <div className="space-y-3">
        {breakdown.sectionTotalLine ? (
          <p className={totalClass}>{breakdown.sectionTotalLine}</p>
        ) : null}
        {breakdown.fabrics.map((fabric, fabricIndex) => (
          <div
            key={`${fabric.fabricLabel}-${fabricIndex}`}
            className="space-y-1"
          >
            <p className={fabricHeaderClass}>{fabric.headerLine}</p>
            {fabric.rollLines.length > 0 ? (
              <ul className="space-y-0.5 border-l-2 border-slate-200 pl-3">
                {fabric.rollLines.map((line) => (
                  <li key={line} className={rollClass}>
                    {line}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

