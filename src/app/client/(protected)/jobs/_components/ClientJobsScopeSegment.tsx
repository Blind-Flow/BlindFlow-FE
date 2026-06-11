"use client";

import Link from "next/link";

type ClientJobsScope = "active" | "archive";

function formatCount(count: number | null | undefined, loading: boolean): string {
  if (loading && count == null) return "…";
  if (count == null) return "";
  return ` (${count})`;
}

export function ClientJobsScopeSegment({
  scope,
  activeCount,
  archiveCount,
  countsLoading = false,
}: {
  scope: ClientJobsScope;
  activeCount?: number | null;
  archiveCount?: number | null;
  countsLoading?: boolean;
}) {
  const activeLabel = `Active${formatCount(activeCount, countsLoading)}`;
  const archiveLabel = `Archive${formatCount(archiveCount, countsLoading)}`;

  return (
    <div
      role="tablist"
      aria-label="Jobs scope"
      className="mb-4 flex rounded-lg border border-slate-200 bg-white p-1"
    >
      <Link
        href="/client/jobs"
        role="tab"
        aria-selected={scope === "active"}
        className={`flex min-h-[44px] flex-1 items-center justify-center rounded-md px-3 py-2 text-center text-sm font-medium transition-colors ${
          scope === "active"
            ? "bg-[#0070ba] text-white"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        {activeLabel}
      </Link>
      <Link
        href="/client/jobs/archive"
        role="tab"
        aria-selected={scope === "archive"}
        className={`flex min-h-[44px] flex-1 items-center justify-center rounded-md px-3 py-2 text-center text-sm font-medium transition-colors ${
          scope === "archive"
            ? "bg-[#0070ba] text-white"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        {archiveLabel}
      </Link>
    </div>
  );
}
