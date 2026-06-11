"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Pin } from "lucide-react";
import { getKioskNotices } from "@/lib/api/kioskNotices";
import { formatKioskNoticeError } from "@/lib/kiosk/kioskNoticeErrors";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { formatIsoLocalDateTime } from "@/lib/datetime/formatIsoLocal";
import type { KioskNoticeListItemResponse } from "@/types/kioskNotice";

const PAGE_SIZE = 20;

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

export function KioskNoticesListPanel() {
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<KioskNoticeListItemResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setItems([]);
      setTotalElements(0);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getKioskNotices({ page, size: PAGE_SIZE });
      setItems(res.content ?? []);
      setTotalElements(res.totalElements ?? 0);
    } catch (err) {
      setError(formatKioskNoticeError(err, "Failed to load notices."));
      setItems([]);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!hasKioskCredentials()) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="max-w-lg text-lg text-slate-700 md:text-xl">
          Configure device credentials in Setup to view notices.
        </p>
        <Link
          href="/kiosk/setup"
          className="rounded-lg border border-[#0070ba] bg-white px-5 py-2.5 text-base font-semibold text-[#0070ba] hover:bg-slate-50"
        >
          Open Setup
        </Link>
      </div>
    );
  }

  const lastIdx = lastPageIndex(totalElements, PAGE_SIZE);
  const canPrev = page > 0 && !loading;
  const canNext = page < lastIdx && totalElements > 0 && !loading;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          Notices
        </h1>
        <p className="mt-2 text-base text-slate-600 md:text-lg">
          Announcements for this kiosk.
        </p>
      </div>

      {error ? (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-base text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          Loading notices…
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-base text-slate-500">
          No notices right now.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {items.map((row) => (
              <li key={row.noticeId}>
                <Link
                  href={`/kiosk/notices/${row.noticeId}`}
                  className={`flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 md:min-h-16 md:px-5 ${
                    row.isPinned ? "bg-amber-50/50" : ""
                  }`}
                >
                  {row.isPinned ? (
                    <Pin
                      className="size-5 shrink-0 text-amber-600 md:size-6"
                      aria-label="Pinned"
                    />
                  ) : (
                    <span className="w-5 shrink-0 md:w-6" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold text-slate-900 md:text-lg">
                      {row.title?.trim() || "—"}
                    </span>
                    <span className="mt-0.5 block text-sm text-slate-500 md:text-base">
                      By {row.userName?.trim() || "—"}
                    </span>
                    <span className="block text-sm text-slate-400 md:text-base">
                      {formatIsoLocalDateTime(row.createdAt) || "—"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {totalElements > PAGE_SIZE ? (
            <nav
              className="mt-6 flex items-center justify-between gap-3"
              aria-label="Pagination"
            >
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 md:min-h-14 md:text-lg"
              >
                <ChevronLeft className="size-5" aria-hidden />
                Previous
              </button>
              <span className="text-base text-slate-600 md:text-lg">
                Page {page + 1} of {lastIdx + 1}
              </span>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 md:min-h-14 md:text-lg"
              >
                Next
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
