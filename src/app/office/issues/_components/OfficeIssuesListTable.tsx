"use client";

import Link from "next/link";
import { IssueItemsListCell } from "@/components/issues/IssueItemsListCell";
import { IssuePriorityBadge } from "@/components/issues/IssuePriorityBadge";
import { IssueStatusBadge } from "@/components/issues/IssueStatusBadge";
import { IssueWorkstationsCell } from "@/components/issues/IssueWorkstationsCell";
import type { OfficeIssueListItemResponse } from "@/types/officeIssue";

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function OfficeIssuesListTable({
  items,
  showJobColumn = true,
}: {
  items: OfficeIssueListItemResponse[];
  showJobColumn?: boolean;
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
        No issues found.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-600">
          <tr>
            <th className="px-4 py-3">Title</th>
            {showJobColumn ? <th className="px-4 py-3">Job</th> : null}
            <th className="px-4 py-3">Workstations</th>
            <th className="px-4 py-3">Items</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3 text-center">Images</th>
            <th className="px-4 py-3 text-center">Comments</th>
            <th className="px-4 py-3">Updated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((row) => (
            <tr key={row.issueId} className="hover:bg-slate-50/80">
              <td className="px-4 py-3">
                <Link
                  href={`/office/issues/${row.issueId}`}
                  className="font-medium text-[#0070ba] hover:underline"
                >
                  {row.title?.trim() || "—"}
                </Link>
              </td>
              {showJobColumn ? (
                <td className="px-4 py-3">
                  <Link
                    href={`/office/jobs/${row.jobId}`}
                    className="text-[#0070ba] hover:underline"
                  >
                    {row.jobNo?.trim() || `#${row.jobId}`}
                  </Link>
                </td>
              ) : null}
              <td className="max-w-[200px] truncate px-4 py-3">
                <IssueWorkstationsCell workstations={row.workstations} />
              </td>
              <td className="max-w-[140px] truncate px-4 py-3">
                <IssueItemsListCell itemIds={row.itemIds ?? []} />
              </td>
              <td className="px-4 py-3">
                <IssueStatusBadge status={row.status} />
              </td>
              <td className="px-4 py-3">
                <IssuePriorityBadge priority={row.priority} />
              </td>
              <td className="px-4 py-3 text-center text-slate-600">
                {row.imageCount}
              </td>
              <td className="px-4 py-3 text-center text-slate-600">
                {row.commentCount}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                {formatDateTime(row.updatedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
