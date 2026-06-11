"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Pin } from "lucide-react";
import { getClientNotices } from "@/lib/api/clientNotices";
import { formatClientNoticeError } from "@/lib/client/clientNoticeErrors";
import { formatIsoLocalDateTime } from "@/lib/datetime/formatIsoLocal";
import type { ClientNoticeListItemResponse } from "@/types/clientNotice";

const PAGE_SIZE = 20;

export function ClientNoticesListPanel() {
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<ClientNoticeListItemResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getClientNotices({ page, size: PAGE_SIZE });
      setItems(res.content ?? []);
      setTotalPages(res.totalPages ?? 0);
    } catch (err) {
      setError(formatClientNoticeError(err, "Failed to load notices."));
      setItems([]);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 py-4">
      <div className="mb-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Notices
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Announcements from your supplier.
        </p>
      </div>

      {error ? (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Loading notices…
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
          No notices right now.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {items.map((row) => (
              <li key={row.noticeId}>
                <Link
                  href={`/client/notices/${row.noticeId}`}
                  className={`flex min-h-[52px] items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 ${
                    row.isPinned ? "bg-amber-50/50" : ""
                  }`}
                >
                  {row.isPinned ? (
                    <Pin
                      className="h-4 w-4 shrink-0 text-amber-600"
                      aria-label="Pinned"
                    />
                  ) : (
                    <span className="w-4 shrink-0" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-900">
                      {row.title?.trim() || "—"}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      By {row.userName?.trim() || "—"}
                    </span>
                    <span className="block text-xs text-slate-400">
                      {formatIsoLocalDateTime(row.createdAt) || "—"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
                Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
