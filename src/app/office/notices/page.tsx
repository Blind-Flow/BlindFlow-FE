"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import { getOfficeNotices } from "@/lib/api/officeNotices";
import { formatOfficeNoticeError } from "@/lib/office/noticeErrors";
import type { OfficeNoticeListItemResponse } from "@/types/officeNotice";
import { OfficeNoticesListTable } from "./_components/OfficeNoticesListTable";

const PAGE_SIZE = 20;

export default function OfficeNoticesPage() {
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<OfficeNoticeListItemResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({ page, size: PAGE_SIZE }),
    [page]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOfficeNotices(queryParams);
      setItems(res.content ?? []);
      setTotalPages(res.totalPages ?? 0);
      setTotalElements(res.totalElements ?? 0);
    } catch (err) {
      setError(formatOfficeNoticeError(err, "Failed to load notices."));
      setItems([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Notices
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
            Manage announcements for the client portal and kiosk. Pinned notices
            appear first within each page.
          </p>
        </div>
        <Link
          href="/office/notices/new"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6]"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New notice
        </Link>
      </div>

      {!loading && !error ? (
        <p className="mb-4 text-sm text-slate-600">
          Total{" "}
          <span className="font-medium tabular-nums text-slate-900">
            {totalElements}
          </span>
        </p>
      ) : null}

      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading notices…
        </div>
      ) : (
        <>
          <OfficeNoticesListTable items={items} />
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
    </div>
  );
}
