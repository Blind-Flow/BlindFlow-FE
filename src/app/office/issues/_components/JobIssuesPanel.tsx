"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { getOfficeIssues } from "@/lib/api/officeIssues";
import { formatOfficeIssueError } from "@/lib/office/issueErrors";
import type { OfficeIssueListItemResponse } from "@/types/officeIssue";
import { OfficeIssuesListTable } from "./OfficeIssuesListTable";

const PAGE_SIZE = 20;

export function JobIssuesPanel({
  jobId,
  jobNo,
  stepIdPrefill,
}: {
  jobId: number;
  jobNo?: string;
  stepIdPrefill?: number;
}) {
  const [items, setItems] = useState<OfficeIssueListItemResponse[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOfficeIssues({
        jobId,
        page,
        size: PAGE_SIZE,
        sortBy: "createdAt",
      });
      setItems(res.content);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(formatOfficeIssueError(err, "Failed to load issues."));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [jobId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const newIssueHref = (() => {
    const params = new URLSearchParams({ jobId: String(jobId) });
    if (stepIdPrefill != null) params.set("stepId", String(stepIdPrefill));
    return `/office/issues/new?${params.toString()}`;
  })();

  return (
    <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Issues
          </h2>
          {jobNo ? (
            <p className="mt-1 text-sm text-slate-600">
              Job {jobNo}
            </p>
          ) : null}
        </div>
        <Link
          href={newIssueHref}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6]"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New issue
        </Link>
      </div>

      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Loading issues…
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          No issues for this job.
        </p>
      ) : (
        <>
          <OfficeIssuesListTable items={items} showJobColumn={false} />
          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
