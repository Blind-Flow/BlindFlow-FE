"use client";

import { formatIssuePriorityLabel } from "@/constants/officeIssue";

const PRIORITY_STYLES: Record<number, string> = {
  1: "bg-red-100 text-red-900",
  2: "bg-slate-100 text-slate-800",
  3: "bg-slate-50 text-slate-600 ring-1 ring-slate-200",
};

export function IssuePriorityBadge({ priority }: { priority: unknown }) {
  const n = typeof priority === "number" ? priority : parseInt(String(priority), 10);
  const style = PRIORITY_STYLES[n] ?? "bg-slate-100 text-slate-800";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style}`}
    >
      {formatIssuePriorityLabel(priority)}
    </span>
  );
}
