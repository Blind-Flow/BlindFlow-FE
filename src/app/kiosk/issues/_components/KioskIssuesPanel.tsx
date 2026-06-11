"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw } from "lucide-react";
import { getKioskIssues } from "@/lib/api/kioskIssues";
import {
  KIOSK_CLIENT_CODE_NO_CREDENTIALS,
  KioskApiError,
} from "@/lib/api/kioskFetcher";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { formatKioskIssueError } from "@/lib/kiosk/issueErrors";
import { useHasKioskCredentials } from "@/lib/kiosk/useHasKioskCredentials";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import { useKioskWsReload } from "@/lib/notifications/useKioskWsReload";
import type { GetKioskIssuesParams, KioskIssueListItemResponse } from "@/types/kioskIssue";
import { KioskIssuesListFilters } from "./KioskIssuesListFilters";
import { KioskIssuesListTable } from "./KioskIssuesListTable";

const PAGE_SIZE = 20;

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

export function KioskIssuesPanel() {
  const hasKioskCreds = useHasKioskCredentials();
  const [resumeTick, setResumeTick] = useState(0);
  const [filters, setFilters] = useState<GetKioskIssuesParams>({
    page: 0,
    size: PAGE_SIZE,
    sortBy: "updatedAt",
  });
  const [items, setItems] = useState<KioskIssueListItemResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authSetup, setAuthSetup] = useState(false);

  const load = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setItems([]);
      setTotalElements(0);
      setLoading(false);
      setError(null);
      setAuthSetup(true);
      return;
    }
    setLoading(true);
    setError(null);
    setAuthSetup(false);
    try {
      const res = await getKioskIssues(filters);
      setItems(res.content ?? []);
      setTotalElements(res.totalElements ?? 0);
    } catch (e) {
      setItems([]);
      setTotalElements(0);
      if (isKioskApiError(e)) {
        if (
          e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
          e.httpStatus === 401
        ) {
          setAuthSetup(true);
          return;
        }
        setError(formatKioskIssueError(e, "Failed to load issues."));
        return;
      }
      setError(e instanceof Error ? e.message : "Failed to load issues.");
    } finally {
      setLoading(false);
    }
  }, [filters, resumeTick]);

  const onResume = useCallback(() => {
    if (!hasKioskCredentials()) return;
    setResumeTick((t) => t + 1);
  }, []);

  useKioskResumeRefetch(onResume, true);

  useKioskWsReload(
    useCallback(() => {
      onResume();
    }, [onResume]),
    hasKioskCreds
  );

  useEffect(() => {
    void load();
  }, [load]);

  const page = filters.page ?? 0;
  const size = filters.size ?? PAGE_SIZE;
  const lastIdx = lastPageIndex(totalElements, size);
  const canPrev = page > 0 && !loading;
  const canNext = page < lastIdx && totalElements > 0 && !loading;

  if (!hasKioskCreds || authSetup) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="max-w-lg text-lg text-slate-700 md:text-xl">
          Device credentials are not set. Open setup to enter your device code
          and access token.
        </p>
        <Link
          href="/kiosk/setup"
          className="inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800"
        >
          Open kiosk setup
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          Issues
        </h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600 md:text-lg">
          Issues linked to this workstation. Report new issues from a task step
          page.
        </p>
      </div>

      <KioskIssuesListFilters filters={filters} onChange={setFilters} />

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800 md:text-lg">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
          <Loader2 className="size-12 animate-spin text-slate-500 md:size-14" />
          <p className="text-lg text-slate-600 md:text-xl">Loading issues…</p>
        </div>
      ) : (
        <>
          <KioskIssuesListTable items={items} />

          {totalElements > 0 ? (
            <nav
              className="flex flex-col items-stretch gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between"
              aria-label="Pagination"
            >
              <p className="text-center text-base text-slate-700 sm:text-left md:text-lg">
                Page {page + 1} of {lastIdx + 1}
                <span className="text-slate-500">
                  {" "}
                  ({totalElements} {totalElements === 1 ? "issue" : "issues"})
                </span>
              </p>
              <div className="flex justify-center gap-3 sm:justify-end">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      page: Math.max(0, (f.page ?? 0) - 1),
                    }))
                  }
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 md:min-h-14 md:px-5 md:text-lg"
                >
                  <ChevronLeft className="size-5" aria-hidden />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() =>
                    setFilters((f) => ({ ...f, page: (f.page ?? 0) + 1 }))
                  }
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 md:min-h-14 md:px-5 md:text-lg"
                >
                  Next
                  <ChevronRight className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-medium text-slate-800 hover:bg-slate-50 md:min-h-14 md:px-5 md:text-lg"
                >
                  <RefreshCw className="size-5" aria-hidden />
                  Refresh
                </button>
              </div>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
