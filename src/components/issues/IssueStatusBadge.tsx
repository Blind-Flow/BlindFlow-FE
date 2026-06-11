"use client";

import { formatIssueStatusLabel } from "@/constants/officeIssue";

const STATUS_STYLES: Record<string, string> = {
  OPEN: "bg-amber-100 text-amber-900",
  IN_PROGRESS: "bg-blue-100 text-blue-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
};

export function IssueStatusBadge({ status }: { status: unknown }) {
  const key = String(status ?? "").trim().toUpperCase();
  const style = STATUS_STYLES[key] ?? "bg-slate-100 text-slate-800";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style}`}
    >
      {formatIssueStatusLabel(status)}
    </span>
  );
}
