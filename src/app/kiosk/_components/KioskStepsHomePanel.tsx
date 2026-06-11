"use client";

import {
  AlertCircle,
  ClipboardList,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { KioskPinnedNoticesBanner } from "@/app/kiosk/_components/KioskPinnedNoticesBanner";
import { KioskOpenIssueBadge } from "@/app/kiosk/_components/KioskOpenIssueBadge";
import { KioskJobStatusBadge } from "@/app/kiosk/_components/KioskJobStatusBadge";
import { KioskStepStatusBadge } from "@/app/kiosk/_components/KioskStepStatusBadge";
import { getKioskPriorityDisplay } from "@/app/kiosk/_constants/kioskPriority";
import { getKioskMe } from "@/lib/api/kioskMe";
import {
  filterKioskQueueJobs,
  getKioskSteps,
  searchKioskQueueCandidates,
} from "@/lib/api/kioskSteps";
import {
  KIOSK_CLIENT_CODE_NO_CREDENTIALS,
  KioskApiError,
} from "@/lib/api/kioskFetcher";
import {
  getKioskWorkstationId,
  hasKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";
import { useKioskQueue } from "@/lib/kiosk/KioskQueueContext";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import { useHasKioskCredentials } from "@/lib/kiosk/useHasKioskCredentials";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import { useKioskWsReload } from "@/lib/notifications/useKioskWsReload";
import type {
  KioskQueueSearchMatch,
  KioskStepListItem,
  KioskStepsPageResult,
} from "@/types/kioskSteps";

const PAGE_SIZE = 20;
const SEARCH_LIMIT = 25;
const SEARCH_DEBOUNCE_MS = 300;

/** # and Issues sit in the outer flex; five middle columns share tighter gaps. */
const KIOSK_TASK_LIST_OUTER = "flex min-w-0 w-full items-center gap-x-3";

/** Priority ↔ Status ↔ Job no. ↔ Step */
const KIOSK_TASK_LIST_MAIN_FIVE =
  "grid min-w-0 flex-1 grid-cols-[5.75rem_7.5rem_9rem_6.5rem_minmax(0,1fr)] gap-x-6 items-center";

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

export function KioskStepsHomePanel() {
  const hasKioskCreds = useHasKioskCredentials();
  const {
    workers,
    workersLoading,
    workersError,
    selectedWorkerUserId,
    setSelectedWorkerUserId,
    reloadWorkers,
  } = useKioskWorker();
  const {
    queueHydrated,
    searchQuery,
    setSearchQuery,
    selectedJobIds,
    setSelectedJobIds,
    listMode,
    setListMode,
    clearQueue,
  } = useKioskQueue();
  const [page, setPage] = useState(0);
  /** Bumps when the tab becomes visible again so page 0 also refetches. */
  const [resumeTick, setResumeTick] = useState(0);
  const [data, setData] = useState<KioskStepsPageResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workstationName, setWorkstationName] = useState<string | null>(null);
  const [searchMatches, setSearchMatches] = useState<KioskQueueSearchMatch[]>(
    []
  );
  const [filteredSteps, setFilteredSteps] = useState<KioskStepListItem[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [searchDetailsOpen, setSearchDetailsOpen] = useState(false);
  const workstationId = getKioskWorkstationId();

  const clearSearchAndFilterState = useCallback(() => {
    clearQueue();
    setSearchMatches([]);
    setFilteredSteps(null);
    setSearchError(null);
    setFilterError(null);
    setIsSearching(false);
    setIsFiltering(false);
  }, [clearQueue]);

  const load = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [res, me] = await Promise.all([
        getKioskSteps({ page, size: PAGE_SIZE }),
        getKioskMe().catch(() => null),
      ]);
      setData(res);
      setWorkstationName(me?.workstationName?.trim() || null);
    } catch (e) {
      setData(null);
      if (isKioskApiError(e)) {
        if (
          e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
          e.httpStatus === 401
        ) {
          setError("AUTH_SETUP");
          return;
        }
        setError(e.message || "Something went wrong.");
        return;
      }
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [page, resumeTick]);

  const onListResume = useCallback(() => {
    if (!hasKioskCredentials()) return;
    setPage(0);
    setResumeTick((t) => t + 1);
  }, []);

  useKioskResumeRefetch(onListResume, true);

  useKioskWsReload(
    useCallback(() => {
      onListResume();
    }, [onListResume]),
    hasKioskCreds
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!queueHydrated) return;
    if (!hasKioskCredentials()) return;
    if (workstationId == null) {
      setSearchError("Workstation ID is not configured. Open Setup and save it.");
      setFilterError("Workstation ID is not configured. Open Setup and save it.");
      return;
    }

    const q = searchQuery.trim();
    if (!q) {
      setIsSearching(false);
      setSearchError(null);
      setSearchMatches([]);
      setSelectedJobIds([]);
      setFilteredSteps(null);
      setFilterError(null);
      setListMode("assigned");
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await searchKioskQueueCandidates({
          workstationId,
          q,
          limit: SEARCH_LIMIT,
        });
        if (cancelled) return;
        setSearchMatches(res.matches);
        setSelectedJobIds((prev) =>
          prev.filter((id) => res.matches.some((match) => match.jobId === id))
        );
      } catch (e) {
        if (cancelled) return;
        if (isKioskApiError(e)) {
          if (
            e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
            e.httpStatus === 401
          ) {
            setSearchError(
              "Authentication failed. Please re-enter device credentials."
            );
          } else if (e.httpStatus === 403 || e.code === "KIOSK403") {
            setSearchError(
              "This workstation is not authorized for the current kiosk."
            );
          } else {
            setSearchError(e.message || "Failed to search jobs.");
          }
        } else {
          setSearchError(e instanceof Error ? e.message : "Failed to search jobs.");
        }
        setSearchMatches([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, workstationId, queueHydrated, setSelectedJobIds, setListMode]);

  useEffect(() => {
    if (!queueHydrated) return;
    if (!hasKioskCredentials()) return;
    if (workstationId == null) return;
    if (!searchQuery.trim()) return;

    let cancelled = false;
    setIsFiltering(true);
    setFilterError(null);

    void filterKioskQueueJobs({
      workstationId,
      jobIds: selectedJobIds,
    })
      .then((steps) => {
        if (cancelled) return;
        setFilteredSteps(steps);
        setListMode("filtered");
      })
      .catch((e) => {
        if (cancelled) return;
        if (isKioskApiError(e)) {
          if (
            e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
            e.httpStatus === 401
          ) {
            setFilterError(
              "Authentication failed. Please re-enter device credentials."
            );
          } else if (e.httpStatus === 403 || e.code === "KIOSK403") {
            setFilterError(
              "This workstation is not authorized for the current kiosk."
            );
          } else {
            setFilterError(e.message || "Failed to filter selected jobs.");
          }
        } else {
          setFilterError(
            e instanceof Error ? e.message : "Failed to filter selected jobs."
          );
        }
        setFilteredSteps([]);
      })
      .finally(() => {
        if (!cancelled) setIsFiltering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchQuery, selectedJobIds, workstationId, queueHydrated, resumeTick, setListMode]);

  const noCredentials = !hasKioskCreds && !loading && !error;

  const emptyAssigned =
    data &&
    data.content.length === 0 &&
    !error &&
    hasKioskCreds &&
    !loading;

  const displayedRows =
    listMode === "filtered" ? (filteredSteps ?? []) : (data?.content ?? []);

  const showList =
    !loading && displayedRows.length > 0 && !error && hasKioskCreds;

  const size = data?.size ?? PAGE_SIZE;
  const totalElements = data?.totalElements ?? 0;
  const lastIdx = lastPageIndex(totalElements, size);
  const canPrev = page > 0 && !loading;
  const canNext = page < lastIdx && totalElements > 0 && !loading;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            Tasks
          </h1>
          {workstationName ? (
            <p className="mt-1 text-base text-slate-600 md:text-lg">
              Workstation:{" "}
              <span className="font-medium text-slate-800">{workstationName}</span>
            </p>
          ) : null}
        </div>
        <div className="flex w-full min-w-0 flex-col items-stretch gap-1.5 sm:w-auto sm:shrink-0 sm:items-end">
          <div className="flex flex-nowrap items-center justify-end gap-2 sm:gap-3">
            {hasKioskCreds ? (
              <>
                <span className="hidden shrink-0 text-sm font-semibold text-slate-700 sm:inline md:text-base">
                  Active worker
                </span>
                <select
                  id="kiosk-home-active-worker"
                  aria-label="Active worker"
                  title="Active worker"
                  value={
                    selectedWorkerUserId != null ? String(selectedWorkerUserId) : ""
                  }
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value, 10);
                    setSelectedWorkerUserId(Number.isFinite(n) ? n : null);
                  }}
                  disabled={workersLoading || workers.length === 0}
                  className="min-h-12 min-w-0 shrink rounded-lg border border-slate-300 bg-white px-3 text-base font-medium text-slate-900 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 sm:w-44 md:min-h-14 md:w-52 md:text-lg"
                >
                  {workers.length === 0 ? (
                    <option value="">
                      {workersLoading ? "Loading workers..." : "No workers available"}
                    </option>
                  ) : null}
                  {workers.map((w) => (
                    <option key={w.userId} value={w.userId}>
                      {w.fullName}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
            <button
              type="button"
              disabled={loading || !hasKioskCreds}
              onClick={() => {
                void load();
                void reloadWorkers();
              }}
              className="inline-flex h-12 min-h-12 min-w-[7.5rem] shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 md:h-14 md:min-h-14 md:text-lg"
            >
              <RefreshCw
                className={`size-5 md:size-6 ${loading ? "animate-spin" : ""}`}
                aria-hidden
              />
              Refresh
            </button>
          </div>
          {hasKioskCreds && workersError ? (
            <p className="text-right text-xs text-red-700 md:text-sm">{workersError}</p>
          ) : null}
        </div>
      </div>

      {hasKioskCreds ? <KioskPinnedNoticesBanner /> : null}

      {hasKioskCreds ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
          <div className="flex flex-nowrap items-center gap-2 md:gap-3">
            <input
              type="search"
              aria-label="Search jobs"
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                const prevTrim = searchQuery.trim();
                const nextTrim = next.trim();
                setSearchQuery(next);
                if (searchError) setSearchError(null);
                if (!prevTrim && nextTrim) {
                  setSearchDetailsOpen(true);
                }
              }}
              placeholder="Search by job no. or item data (fabric, material, color, code)"
              className="min-h-12 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base text-slate-900 outline-none ring-slate-900/10 placeholder:text-slate-400 focus:ring-4 md:min-h-14 md:text-lg"
            />
            {searchQuery.trim() !== "" ? (
              <button
                type="button"
                onClick={clearSearchAndFilterState}
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 md:h-14 md:px-4 md:text-base"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 md:h-14 md:w-14"
              aria-expanded={searchDetailsOpen}
              aria-controls="kiosk-search-details"
              id="kiosk-search-details-toggle"
              title={
                searchDetailsOpen
                  ? "Hide search details"
                  : "Show search details (matches, filters)"
              }
              onClick={() => setSearchDetailsOpen((v) => !v)}
            >
              {searchDetailsOpen ? (
                <ChevronUp className="size-6 md:size-7" aria-hidden />
              ) : (
                <ChevronDown className="size-6 md:size-7" aria-hidden />
              )}
              <span className="sr-only">
                {searchDetailsOpen
                  ? "Hide search details"
                  : "Show search details"}
              </span>
            </button>
          </div>

          {!searchDetailsOpen && searchError ? (
            <p className="mt-2 text-sm text-red-700 md:text-base">{searchError}</p>
          ) : null}
          {!searchDetailsOpen && filterError ? (
            <p className="mt-1 text-sm text-red-700 md:text-base">{filterError}</p>
          ) : null}
          {!searchDetailsOpen &&
          (isSearching || isFiltering) &&
          !searchError &&
          !filterError ? (
            <p className="mt-2 text-sm text-slate-600 md:text-base">
              {isSearching ? "Searching jobs..." : "Filtering selected jobs..."}
            </p>
          ) : null}

          {searchDetailsOpen ? (
            <div
              id="kiosk-search-details"
              role="region"
              aria-labelledby="kiosk-search-details-toggle"
              className="mt-4 space-y-3 border-t border-slate-200 pt-4"
            >
              <h2 className="text-sm font-semibold text-slate-800 md:text-base">
                Search jobs
              </h2>
              <p className="text-sm text-slate-600 md:text-base">
                Search limit: {SEARCH_LIMIT}. Selected jobs: {selectedJobIds.length}.
                View: {listMode === "assigned" ? "Assigned tasks" : "Filtered steps"}.
              </p>
              {searchError ? (
                <p className="text-sm text-red-700 md:text-base">{searchError}</p>
              ) : null}
              {filterError ? (
                <p className="text-sm text-red-700 md:text-base">{filterError}</p>
              ) : null}
              {(isSearching || isFiltering) && !searchError && !filterError ? (
                <p className="text-sm text-slate-600 md:text-base">
                  {isSearching ? "Searching jobs..." : "Filtering selected jobs..."}
                </p>
              ) : null}
              {searchMatches.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm text-slate-600 md:text-base">Job matches</p>
                  <ul className="max-h-56 space-y-2 overflow-auto rounded-lg border border-slate-200 p-3">
                    {searchMatches.map((match) => (
                      <li key={match.jobId}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={selectedJobIds.includes(match.jobId)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setSelectedJobIds((prev) => {
                                if (checked) return [...prev, match.jobId];
                                return prev.filter((id) => id !== match.jobId);
                              });
                            }}
                            className="mt-1 size-4 rounded border-slate-300"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900 md:text-base">
                              {match.jobNo}
                            </span>
                            <span className="block text-xs text-slate-600 md:text-sm">
                              Priority:{" "}
                              {getKioskPriorityDisplay(match.priority).label}
                              {match.hit ? ` / Match: ${match.hit}` : ""}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {noCredentials ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <AlertCircle
            className="size-14 text-amber-600 md:size-16"
            strokeWidth={1.75}
            aria-hidden
          />
          <p className="max-w-md text-lg text-slate-700 md:text-xl">
            Device credentials are not set. Open setup to enter your device code
            and access token.
          </p>
          <Link
            href="/kiosk/setup"
            className="inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800 md:min-h-16 md:text-xl"
          >
            Open kiosk setup
          </Link>
        </div>
      ) : null}

      {error === "AUTH_SETUP" ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
          <AlertCircle
            className="size-14 text-amber-600 md:size-16"
            strokeWidth={1.75}
            aria-hidden
          />
          <p className="max-w-md text-lg text-slate-700 md:text-xl">
            Sign-in failed. Open kiosk setup and enter your device code and
            access token again.
          </p>
          <Link
            href="/kiosk/setup"
            className="inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800 md:min-h-16 md:text-xl"
          >
            Open kiosk setup
          </Link>
        </div>
      ) : null}

      {error && error !== "AUTH_SETUP" ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-red-200 bg-red-50/80 px-6 py-10 text-center">
          <AlertCircle
            className="size-12 text-red-700 md:size-14"
            aria-hidden
          />
          <p className="max-w-lg text-lg text-red-900 md:text-xl">{error}</p>
          <button
            type="button"
            onClick={() => {
              void load();
              void reloadWorkers();
            }}
            className="inline-flex min-h-14 items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800"
          >
            Try again
          </button>
        </div>
      ) : null}

      {emptyAssigned ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <ClipboardList
            className="size-16 text-slate-400 md:size-20"
            strokeWidth={1.5}
            aria-hidden
          />
          <p className="text-xl font-medium text-slate-800 md:text-2xl">
            No tasks assigned
          </p>
          <p className="max-w-md text-lg text-slate-600 md:text-xl">
            There is nothing on your list right now. Tap Refresh when you expect
            new work, or return to this tab to reload from page 1.
          </p>
        </div>
      ) : null}

      {showList ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <div
              className={`${KIOSK_TASK_LIST_OUTER} border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold tracking-tight text-slate-600 md:px-5 md:py-2.5 md:text-base`}
            >
              <span className="w-8 shrink-0 tabular-nums">#</span>
              <div className={KIOSK_TASK_LIST_MAIN_FIVE}>
                <span>Priority</span>
                <span>Step status</span>
                <span>Job status</span>
                <span>Job no.</span>
                <span className="min-w-0">Step</span>
              </div>
              <span className="w-14 shrink-0 text-right">
                <span className="sr-only">Issues</span>
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {displayedRows.map((row, index) => (
                <KioskStepRow
                  key={row.stepId}
                  row={row}
                  rowNumber={page * size + index + 1}
                />
              ))}
            </ul>
          </div>

          {totalElements > 0 ? (
            <nav
              className="mt-auto flex flex-col items-stretch gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between"
              aria-label="Pagination"
            >
              <p className="text-center text-lg text-slate-700 sm:text-left md:text-xl">
                Page {page + 1} of {lastIdx + 1}
                <span className="text-slate-500">
                  {" "}
                  ({totalElements}{" "}
                  {totalElements === 1 ? "task" : "tasks"})
                </span>
              </p>
              <div className="flex justify-center gap-3 sm:justify-end">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex min-h-14 min-w-[7.5rem] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-lg font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 md:min-h-16 md:text-xl"
                >
                  <ChevronLeft className="size-6" aria-hidden />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-14 min-w-[7.5rem] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-lg font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 md:min-h-16 md:text-xl"
                >
                  Next
                  <ChevronRight className="size-6" aria-hidden />
                </button>
              </div>
            </nav>
          ) : null}
        </>
      ) : null}

      {loading && hasKioskCreds ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
          <RefreshCw
            className="size-14 animate-spin text-slate-500 md:size-16"
            aria-hidden
          />
          <p className="text-lg text-slate-600 md:text-xl">Loading…</p>
        </div>
      ) : null}
    </div>
  );
}

function KioskStepRow({
  row,
  rowNumber,
}: {
  row: KioskStepListItem;
  rowNumber: number;
}) {
  const priority = getKioskPriorityDisplay(row.priority);
  const isJobOnHold = row.jobStatus.trim().toUpperCase() === "HOLD";

  return (
    <li>
      <Link
        href={`/kiosk/steps/${row.stepId}`}
        className={`${KIOSK_TASK_LIST_OUTER} min-h-[4rem] px-4 py-2.5 text-base transition md:min-h-[4.5rem] md:px-5 md:py-3 md:text-lg ${
          isJobOnHold
            ? "bg-rose-50/70 hover:bg-rose-100/70"
            : "hover:bg-slate-50/90"
        }`}
      >
        <span
          className={`w-8 shrink-0 tabular-nums ${
            isJobOnHold ? "text-rose-700" : "text-slate-600"
          }`}
          aria-label={`Row ${rowNumber}`}
        >
          {rowNumber}
        </span>
        <div className={KIOSK_TASK_LIST_MAIN_FIVE}>
          <span
            className={`min-w-0 shrink-0 tabular-nums ${priority.className}`}
            title={priority.label}
          >
            {priority.label}
          </span>
          <span className="min-w-0 shrink-0">
            <KioskStepStatusBadge status={row.stepStatus} />
          </span>
          <span className="min-w-0 shrink-0">
            <KioskJobStatusBadge status={row.jobStatus} />
          </span>
          <span className="min-w-0 truncate font-semibold text-slate-900">
            {row.jobNo}
          </span>
          <span
            className="min-w-0 truncate font-medium text-slate-800"
            title={row.stepName}
          >
            {row.stepName}
          </span>
        </div>
        <span className="flex w-14 shrink-0 justify-end">
          <KioskOpenIssueBadge count={row.openIssueCount} size="sm" />
        </span>
      </Link>
    </li>
  );
}
