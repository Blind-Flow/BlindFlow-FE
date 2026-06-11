"use client";

import type { CuttingPlanResponse } from "@/types/cuttingPlan";

function formatDisplayDateTime(iso: string | null | undefined): string {
  if (!iso?.trim()) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  });
}

export function CuttingPlanSummaryCard({ plan }: { plan: CuttingPlanResponse }) {
  return (
    <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
      <SummaryStat label="Status" value="Completed" />
      <SummaryStat
        label="Calculated at"
        value={formatDisplayDateTime(plan.updatedAt)}
      />
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}
