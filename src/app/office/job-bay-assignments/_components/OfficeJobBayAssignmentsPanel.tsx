"use client";

import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  JOB_BAY_ASSIGNMENT_TYPE_LABEL,
} from "@/constants/jobBayAssignment";
import {
  getOfficeJobBayAssignmentJobs,
  searchOfficeJobBayAssignmentsByBay,
} from "@/lib/api/officeJobBayAssignments";
import { OfficeApiError } from "@/lib/api/office";
import type {
  JobBayAssignmentJobBundleResponse,
  JobBayAssignmentMutationResponse,
  JobBayAssignmentSliceResponse,
} from "@/types/kioskJobBayAssignment";

type JobsAssignmentsSearchMode = "JOB_PREFIX" | "JOB_CONTAINS" | "BAY_NUMBER";

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

function firstAssignment(
  bundle: JobBayAssignmentJobBundleResponse
): JobBayAssignmentSliceResponse | null {
  return bundle.assignments?.[0] ?? null;
}

type JobTableRow = {
  bundle: JobBayAssignmentJobBundleResponse;
  assignment: JobBayAssignmentSliceResponse | null;
};

type ReadOnlyHalfTableProps = {
  title: string;
  rows: JobTableRow[];
};

function ReadOnlyHalfTable({ title, rows }: ReadOnlyHalfTableProps) {
  return (
    <div className="rounded-md border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
        <h3 className="text-sm font-semibold text-slate-700 md:text-base">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm md:text-base">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="max-w-[9rem] min-w-[5.5rem] px-2 py-2 font-semibold text-slate-700 md:max-w-[10rem]">
                Job no.
              </th>
              <th className="whitespace-nowrap px-2 py-2 ps-1 font-semibold text-slate-700 md:ps-2">
                EA
              </th>
              <th className="px-3 py-2 font-semibold text-slate-700">Type</th>
              <th className="px-3 py-2 font-semibold text-slate-700">Bay</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-4 text-slate-500">
                  No rows.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const { bundle, assignment } = row;
                return (
                  <tr
                    key={bundle.jobId}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="max-w-[9rem] min-w-0 px-2 py-2 font-medium md:max-w-[10rem]">
                      <Link
                        href={`/office/jobs/${bundle.jobId}`}
                        className="block truncate whitespace-nowrap text-[#0070ba] hover:underline"
                        title={bundle.jobNo}
                      >
                        {bundle.jobNo}
                      </Link>
                    </td>
                    <td className="px-2 py-2 ps-1 md:ps-2">
                      {assignment?.ea ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      {assignment
                        ? JOB_BAY_ASSIGNMENT_TYPE_LABEL[assignment.type]
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      {assignment?.bayNumber ?? "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatOfficeBayAssignmentError(
  error: unknown,
  fallback: string
): string {
  if (error instanceof OfficeApiError) {
    return error.message.trim() || fallback;
  }
  return fallback;
}

export function OfficeJobBayAssignmentsPanel() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [searchMode, setSearchMode] =
    useState<JobsAssignmentsSearchMode>("JOB_PREFIX");
  const [searchInput, setSearchInput] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({
    jobNoPrefix: "",
    jobNo: "",
  });

  const [gridLoading, setGridLoading] = useState(true);
  const [gridError, setGridError] = useState<string | null>(null);
  const [bundles, setBundles] = useState<JobBayAssignmentJobBundleResponse[]>(
    []
  );
  const [totalElements, setTotalElements] = useState(0);

  const [bayLoading, setBayLoading] = useState(false);
  const [bayError, setBayError] = useState<string | null>(null);
  const [bayHeaderNumber, setBayHeaderNumber] = useState<number | null>(null);
  const [bayItems, setBayItems] = useState<JobBayAssignmentMutationResponse[]>(
    []
  );

  const loadGrid = useCallback(async () => {
    setGridLoading(true);
    setGridError(null);
    try {
      const res = await getOfficeJobBayAssignmentJobs({
        jobNoPrefix: appliedFilters.jobNoPrefix.trim() || undefined,
        jobNo: appliedFilters.jobNo.trim() || undefined,
        page,
        size: pageSize,
      });
      setBundles(res.content ?? []);
      setTotalElements(res.totalElements ?? 0);
    } catch (e) {
      setBundles([]);
      setTotalElements(0);
      setGridError(formatOfficeBayAssignmentError(e, "Failed to load job bays."));
    } finally {
      setGridLoading(false);
    }
  }, [appliedFilters, page, pageSize]);

  useEffect(() => {
    void loadGrid();
  }, [loadGrid]);

  const lastIdx = lastPageIndex(totalElements, pageSize);
  const canPrev = page > 0 && !gridLoading;
  const canNext = page < lastIdx && totalElements > 0 && !gridLoading;

  const handleBaySearch = useCallback(async () => {
    setBayError(null);
    setBayHeaderNumber(null);
    setBayItems([]);
    const n = Number.parseInt(searchInput.trim(), 10);
    if (!Number.isFinite(n) || n < 1 || n > 100) {
      setBayError("Enter a bay number between 1 and 100.");
      return;
    }
    setBayLoading(true);
    try {
      const res = await searchOfficeJobBayAssignmentsByBay({ bayNumber: n });
      setBayHeaderNumber(res.bayNumber);
      setBayItems(res.items ?? []);
    } catch (e) {
      setBayError(formatOfficeBayAssignmentError(e, "Search failed."));
    } finally {
      setBayLoading(false);
    }
  }, [searchInput]);

  const handleUnifiedSearch = useCallback(async () => {
    if (searchMode === "BAY_NUMBER") {
      await handleBaySearch();
      return;
    }
    setAppliedFilters({
      jobNoPrefix: searchMode === "JOB_PREFIX" ? searchInput : "",
      jobNo: searchMode === "JOB_CONTAINS" ? searchInput : "",
    });
    setPage(0);
  }, [handleBaySearch, searchInput, searchMode]);

  const searchButtonBusy =
    searchMode === "BAY_NUMBER" ? bayLoading : gridLoading;

  const assignmentRows = useMemo<JobTableRow[]>(
    () =>
      bundles.map((bundle) => ({
        bundle,
        assignment: firstAssignment(bundle),
      })),
    [bundles]
  );

  const [leftRows, rightRows] = useMemo(() => {
    const splitIndex = Math.ceil(bundles.length / 2);
    const leftBundleIds = new Set(
      bundles.slice(0, splitIndex).map((bundle) => bundle.jobId)
    );
    const left: JobTableRow[] = [];
    const right: JobTableRow[] = [];
    for (const row of assignmentRows) {
      if (leftBundleIds.has(row.bundle.jobId)) {
        left.push(row);
      } else {
        right.push(row);
      }
    }
    return [left, right];
  }, [assignmentRows, bundles]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            Job bay
          </h1>
        </div>
        <button
          type="button"
          disabled={gridLoading}
          onClick={() => void loadGrid()}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            className={`size-4 ${gridLoading ? "animate-spin" : ""}`}
            aria-hidden
          />
          Refresh
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
        <h2 className="text-lg font-semibold text-slate-900 md:text-xl">
          Jobs and bays
        </h2>
        <div className="mt-3 flex min-w-0 flex-wrap items-end gap-2 pb-1">
          <label className="flex min-w-[10.5rem] flex-col gap-0.5">
            <span className="text-xs font-medium text-slate-600">Search by</span>
            <select
              value={searchMode}
              onChange={(e) =>
                setSearchMode(e.target.value as JobsAssignmentsSearchMode)
              }
              className="min-h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
            >
              <option value="JOB_PREFIX">Job number starts with</option>
              <option value="JOB_CONTAINS">Job number contains</option>
              <option value="BAY_NUMBER">Bay number</option>
            </select>
          </label>

          <label className="flex min-w-[8rem] flex-1 flex-col gap-0.5 sm:min-w-[12rem]">
            <span className="text-xs font-medium text-slate-600">
              {searchMode === "BAY_NUMBER" ? "Bay number" : "Value"}
            </span>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleUnifiedSearch();
                }
              }}
              inputMode={searchMode === "BAY_NUMBER" ? "numeric" : "text"}
              placeholder={
                searchMode === "JOB_PREFIX"
                  ? "e.g. W05-"
                  : searchMode === "JOB_CONTAINS"
                    ? "Partial job number"
                    : "1–100"
              }
              className="min-h-9 w-full rounded-md border border-slate-300 px-2 text-sm outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </label>

          <div
            className="hidden h-9 w-px shrink-0 self-center bg-slate-200 sm:block"
            aria-hidden
          />

          <label className="flex shrink-0 flex-col gap-0.5">
            <span className="text-xs font-medium text-slate-600">Page size</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              className="min-h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
            >
              {[25, 50, 100, 200].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={searchButtonBusy}
            onClick={() => void handleUnifiedSearch()}
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-slate-900 px-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {searchButtonBusy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Search className="size-4" aria-hidden />
            )}
            Search
          </button>
        </div>

        {gridError ? (
          <p className="mt-4 text-sm text-red-700">{gridError}</p>
        ) : null}
        {bayError ? (
          <p className="mt-2 text-sm text-red-700">{bayError}</p>
        ) : null}
        {bayHeaderNumber != null ? (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-xs font-semibold text-slate-800 md:text-sm">
              Bay {bayHeaderNumber}
              <span className="ml-2 font-normal text-slate-600">
                ({bayItems.length} job{bayItems.length === 1 ? "" : "s"})
              </span>
            </p>
            {bayItems.length === 0 ? (
              <p className="mt-1 text-xs text-slate-600 md:text-sm">
                No assignments on this bay.
              </p>
            ) : (
              <ul className="mt-2 max-h-40 divide-y divide-slate-200 overflow-y-auto text-xs md:text-sm">
                {bayItems.map((item) => (
                  <li key={item.assignmentId} className="py-1.5">
                    <Link
                      href={`/office/jobs/${item.jobId}`}
                      className="font-semibold text-[#0070ba] hover:underline"
                    >
                      {item.jobNo}
                    </Link>
                    <span className="text-slate-600">
                      {" "}
                      · {JOB_BAY_ASSIGNMENT_TYPE_LABEL[item.type]} × {item.ea}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">
            Total jobs: {totalElements}. Page {page + 1} of{" "}
            {Math.max(1, lastIdx + 1)}.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="size-4" aria-hidden />
              Prev
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold disabled:opacity-40"
            >
              Next
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        {gridLoading ? (
          <p className="mt-4 text-slate-600">Loading...</p>
        ) : bundles.length === 0 ? (
          <p className="mt-4 text-slate-600">No jobs in this view.</p>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <ReadOnlyHalfTable title="Left sheet" rows={leftRows} />
            <ReadOnlyHalfTable title="Right sheet" rows={rightRows} />
          </div>
        )}
      </section>
    </div>
  );
}
