"use client";

import Link from "next/link";
import { IssueItemsListCell } from "@/components/issues/IssueItemsListCell";
import { IssuePriorityBadge } from "@/components/issues/IssuePriorityBadge";
import { IssueStatusBadge } from "@/components/issues/IssueStatusBadge";
import { IssueWorkstationsCell } from "@/components/issues/IssueWorkstationsCell";
import { formatKioskIssueStepScopeLabel } from "@/lib/kiosk/kioskStepIssues";
import type { KioskIssueListItemResponse } from "@/types/kioskIssue";

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function KioskIssuesListTable({
  items,
}: {
  items: KioskIssueListItemResponse[];
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-base text-slate-500 md:text-lg">
        No issues found.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[760px] text-left text-base md:text-lg">
        <thead className="border-b border-slate-200 bg-slate-50 text-sm font-semibold uppercase tracking-wide text-slate-600 md:text-base">
          <tr>
            <th className="px-4 py-3 md:px-5">Title</th>
            <th className="px-4 py-3 md:px-5">Job</th>
            <th className="px-4 py-3 md:px-5">Step</th>
            <th className="px-4 py-3 md:px-5">Items</th>
            <th className="px-4 py-3 md:px-5">Workstations</th>
            <th className="px-4 py-3 md:px-5">Status</th>
            <th className="px-4 py-3 md:px-5">Priority</th>
            <th className="px-4 py-3 md:px-5">Updated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((row) => (
            <tr key={row.issueId} className="hover:bg-slate-50/80">
              <td className="px-4 py-3 md:px-5">
                <Link
                  href={`/kiosk/issues/${row.issueId}`}
                  className="font-semibold text-[#0070ba] hover:underline"
                >
                  {row.title?.trim() || "—"}
                </Link>
              </td>
              <td className="px-4 py-3 md:px-5">
                {row.stepId != null ? (
                  <Link
                    href={`/kiosk/steps/${row.stepId}`}
                    className="text-[#0070ba] hover:underline"
                  >
                    {row.jobNo?.trim() || `#${row.jobId}`}
                  </Link>
                ) : (
                  <span className="text-slate-900">
                    {row.jobNo?.trim() || `#${row.jobId}`}
                  </span>
                )}
              </td>
              <td className="max-w-[160px] truncate px-4 py-3 text-slate-800 md:px-5">
                {formatKioskIssueStepScopeLabel(row.stepId, row.stepName)}
              </td>
              <td className="max-w-[140px] truncate px-4 py-3 md:px-5">
                <IssueItemsListCell itemIds={row.itemIds ?? []} />
              </td>
              <td className="max-w-[180px] truncate px-4 py-3 md:px-5">
                <IssueWorkstationsCell workstations={row.workstations} />
              </td>
              <td className="px-4 py-3 md:px-5">
                <IssueStatusBadge status={row.status} />
              </td>
              <td className="px-4 py-3 md:px-5">
                <IssuePriorityBadge priority={row.priority} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600 md:px-5">
                {formatDateTime(row.updatedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
