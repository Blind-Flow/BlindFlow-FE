"use client";

import Link from "next/link";
import { Pin } from "lucide-react";
import { formatIsoLocalDateTime } from "@/lib/datetime/formatIsoLocal";
import type { OfficeNoticeListItemResponse } from "@/types/officeNotice";

export function OfficeNoticesListTable({
  items,
}: {
  items: OfficeNoticeListItemResponse[];
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
        No notices yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-600">
          <tr>
            <th className="w-10 px-4 py-3 text-center" aria-label="Pinned">
              <span className="sr-only">Pinned</span>
            </th>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">By</th>
            <th className="px-4 py-3 text-center">Views</th>
            <th className="px-4 py-3">Created</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((row) => (
            <tr
              key={row.noticeId}
              className={`hover:bg-slate-50/80 ${row.isPinned ? "bg-amber-50/40" : ""}`}
            >
              <td className="px-4 py-3 text-center">
                {row.isPinned ? (
                  <Pin
                    className="mx-auto h-4 w-4 text-amber-600"
                    aria-label="Pinned"
                  />
                ) : (
                  <span className="text-slate-300" aria-hidden>
                    —
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <Link
                  href={`/office/notices/${row.noticeId}`}
                  className="font-medium text-[#0070ba] hover:underline"
                >
                  {row.title?.trim() || "—"}
                </Link>
              </td>
              <td className="px-4 py-3 text-slate-600">
                {row.userName?.trim() || "—"}
              </td>
              <td className="px-4 py-3 text-center tabular-nums text-slate-600">
                {row.viewCount}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                {formatIsoLocalDateTime(row.createdAt) || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
