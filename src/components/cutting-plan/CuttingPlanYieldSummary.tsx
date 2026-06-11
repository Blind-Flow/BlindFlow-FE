"use client";

import { useMemo } from "react";
import { buildOfficeYieldSummary } from "@/lib/cuttingPlan/buildCuttingPlanSummaries";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";

export function CuttingPlanYieldSummary({ plan }: { plan: CuttingPlanResponse }) {
  const block = useMemo(() => buildOfficeYieldSummary(plan), [plan]);

  return (
    <div
      className="rounded-lg border border-slate-200 bg-white px-3 py-2.5"
      aria-label="Cutting plan yield summary"
    >
      <p className="text-sm font-semibold text-slate-900">{block.rootLine}</p>
      {block.kind === "multi" && block.fabricLines && block.fabricLines.length > 0 ? (
        <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2">
          {block.fabricLines.map((line) => (
            <li key={line} className="text-xs text-slate-700">
              {line}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
