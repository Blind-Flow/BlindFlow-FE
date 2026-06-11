"use client";

import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  JOB_BAY_ASSIGNMENT_PRODUCT_TYPES,
  JOB_BAY_ASSIGNMENT_TYPE_LABEL,
} from "@/app/kiosk/job-bay-assignments/_constants/jobBayAssignmentType";
import {
  getKioskJobBayAssignmentJobs,
  patchKioskJobBayAssignment,
  postKioskJobBayAssignment,
  searchKioskJobBayAssignmentsByBay,
} from "@/lib/api/kioskJobBayAssignments";
import {
  KIOSK_CLIENT_CODE_NO_CREDENTIALS,
  KioskApiError,
} from "@/lib/api/kioskFetcher";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { formatKioskBayAssignmentApiError } from "@/lib/kiosk/jobBayAssignmentApiErrors";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import { useHasKioskCredentials } from "@/lib/kiosk/useHasKioskCredentials";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import { useKioskWsReload } from "@/lib/notifications/useKioskWsReload";
import type {
  JobBayAssignmentJobBundleResponse,
  JobBayAssignmentMutationResponse,
  JobBayAssignmentPatchRequest,
  JobBayAssignmentProductType,
  JobBayAssignmentSliceResponse,
} from "@/types/kioskJobBayAssignment";

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

/** Server sends statuses like `in_progress`; compare uppercase for block list. */
function isBayMutationBlockedForJobStatus(jobStatus: string): boolean {
  const u = jobStatus.trim().toUpperCase();
  return u === "SHIPPED" || u === "CANCELLED";
}

type JobsAssignmentsSearchMode = "JOB_PREFIX" | "JOB_CONTAINS" | "BAY_NUMBER";

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

function buildPatchBody(
  workerUserId: number,
  original: JobBayAssignmentSliceResponse,
  draft: {
    ea: number;
    type: JobBayAssignmentProductType;
    bayNumber: number;
    note: string;
  }
): JobBayAssignmentPatchRequest | null {
  const body: JobBayAssignmentPatchRequest = { workerUserId };
  let changed = false;
  if (draft.ea !== original.ea) {
    body.ea = draft.ea;
    changed = true;
  }
  if (draft.type !== original.type) {
    body.type = draft.type;
    changed = true;
  }
  if (draft.bayNumber !== original.bayNumber) {
    body.bayNumber = draft.bayNumber;
    changed = true;
  }
  const origNote = original.note ?? "";
  if (draft.note !== origNote) {
    body.note = draft.note;
    changed = true;
  }
  if (!changed) return null;
  return body;
}

type AssignmentDraftInput = {
  eaText: string;
  bayText: string;
  noteText: string;
};

type JobTableRow = {
  bundle: JobBayAssignmentJobBundleResponse;
  assignment: JobBayAssignmentSliceResponse | null;
};

type PaperHalfTableProps = {
  title: string;
  rows: JobTableRow[];
  rowDrafts: Record<number, RowDraftState>;
  savingJobId: number | null;
  onFieldChange: (jobId: number, patch: Partial<RowDraftState>) => void;
  onSaveRow: (row: JobTableRow) => void;
};

type RowDraftState = {
  eaText: string;
  type: JobBayAssignmentProductType;
  bayText: string;
  noteText: string;
  dirty: boolean;
  error: string | null;
  saved: boolean;
};

function parseAssignmentDraft(input: AssignmentDraftInput): {
  ea: number;
  bayNumber: number;
  note: string;
} | {
  error: string;
} {
  const ea = Number.parseInt(input.eaText.trim(), 10);
  if (!Number.isFinite(ea) || ea < 1) {
    return { error: "EA must be an integer >= 1." };
  }
  const bayNumber = Number.parseInt(input.bayText.trim(), 10);
  if (!Number.isFinite(bayNumber) || bayNumber < 1 || bayNumber > 100) {
    return { error: "Bay number must be between 1 and 100." };
  }
  if (input.noteText.length > 255) {
    return { error: "Note must be 255 characters or fewer." };
  }
  return {
    ea,
    bayNumber,
    note: input.noteText.trim(),
  };
}

function PaperHalfTable({
  title,
  rows,
  rowDrafts,
  savingJobId,
  onFieldChange,
  onSaveRow,
}: PaperHalfTableProps) {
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
              <th className="px-3 py-2 font-semibold text-slate-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-slate-500">
                  No rows.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const { bundle, assignment } = row;
                const draft = rowDrafts[bundle.jobId];
                const blocked = isBayMutationBlockedForJobStatus(bundle.jobStatus);
                const isSaving = savingJobId === bundle.jobId;
                return (
                <tr
                  key={bundle.jobId}
                  className={`border-b border-slate-100 last:border-b-0 ${draft?.saved ? "bg-emerald-50/40" : ""}`}
                >
                  <td className="max-w-[9rem] min-w-0 px-2 py-2 font-medium md:max-w-[10rem]">
                    <span className="block truncate whitespace-nowrap" title={bundle.jobNo}>
                      {bundle.jobNo}
                    </span>
                  </td>
                  <td className="px-2 py-2 ps-1 md:ps-2">
                    <input
                      value={draft?.eaText ?? ""}
                      onChange={(e) =>
                        onFieldChange(bundle.jobId, {
                          eaText: e.target.value,
                          dirty: true,
                          error: null,
                          saved: false,
                        })
                      }
                      inputMode="numeric"
                      className="min-h-10 w-20 rounded-md border border-slate-300 px-2"
                      disabled={blocked || isSaving}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={draft?.type ?? "BLINDS"}
                      onChange={(e) =>
                        onFieldChange(bundle.jobId, {
                          type: e.target.value as JobBayAssignmentProductType,
                          dirty: true,
                          error: null,
                          saved: false,
                        })
                      }
                      className="min-h-10 rounded-md border border-slate-300 bg-white px-2"
                      disabled={blocked || isSaving}
                    >
                      {JOB_BAY_ASSIGNMENT_PRODUCT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {JOB_BAY_ASSIGNMENT_TYPE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      value={draft?.bayText ?? ""}
                      onChange={(e) =>
                        onFieldChange(bundle.jobId, {
                          bayText: e.target.value,
                          dirty: true,
                          error: null,
                          saved: false,
                        })
                      }
                      inputMode="numeric"
                      className="min-h-10 w-20 rounded-md border border-slate-300 px-2"
                      disabled={blocked || isSaving}
                    />
                  </td>
                  <td className="px-3 py-2 align-top">
                    <button
                      type="button"
                      disabled={blocked || isSaving || !draft?.dirty}
                      onClick={() => onSaveRow(row)}
                      className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                    >
                      {isSaving ? "Saving..." : "Save"}
                    </button>
                    {draft?.error ? (
                      <p className="mt-1 max-w-[12rem] text-xs text-red-700">{draft.error}</p>
                    ) : null}
                  </td>
                </tr>
              )})
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function KioskJobBayAssignmentsPanel() {
  const hasKioskCreds = useHasKioskCredentials();
  const { selectedWorkerUserId, reloadWorkers } = useKioskWorker();
  const [resumeTick, setResumeTick] = useState(0);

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

  const [rowDrafts, setRowDrafts] = useState<Record<number, RowDraftState>>({});
  const [savingJobId, setSavingJobId] = useState<number | null>(null);

  const [bayIncludeInactive, setBayIncludeInactive] = useState(false);
  const [bayLoading, setBayLoading] = useState(false);
  const [bayError, setBayError] = useState<string | null>(null);
  const [bayHeaderNumber, setBayHeaderNumber] = useState<number | null>(null);
  const [bayItems, setBayItems] = useState<JobBayAssignmentMutationResponse[]>(
    []
  );

  const loadGrid = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setBundles([]);
      setTotalElements(0);
      setGridLoading(false);
      setGridError(null);
      return;
    }
    setGridLoading(true);
    setGridError(null);
    try {
      const res = await getKioskJobBayAssignmentJobs({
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
      if (isKioskApiError(e)) {
        if (
          e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
          e.httpStatus === 401
        ) {
          setGridError(
            "Authentication failed. Re-enter device credentials in Setup."
          );
          return;
        }
        setGridError(
          formatKioskBayAssignmentApiError(
            e,
            "Failed to load bay assignments."
          )
        );
        return;
      }
      setGridError(
        formatKioskBayAssignmentApiError(e, "Failed to load bay assignments.")
      );
    } finally {
      setGridLoading(false);
    }
  }, [appliedFilters, page, pageSize, resumeTick]);

  useEffect(() => {
    void loadGrid();
  }, [loadGrid]);

  const onResume = useCallback(() => {
    if (!hasKioskCredentials()) return;
    setPage(0);
    setResumeTick((t) => t + 1);
  }, []);

  useKioskResumeRefetch(onResume, true);

  useKioskWsReload(
    useCallback(() => {
      onResume();
    }, [onResume]),
    hasKioskCreds
  );

  const lastIdx = lastPageIndex(totalElements, pageSize);
  const canPrev = page > 0 && !gridLoading;
  const canNext = page < lastIdx && totalElements > 0 && !gridLoading;

  useEffect(() => {
    setRowDrafts((prev) => {
      const next: Record<number, RowDraftState> = {};
      for (const bundle of bundles) {
        const assignment = bundle.assignments?.[0] ?? null;
        const existing = prev[bundle.jobId];
        next[bundle.jobId] = {
          eaText: existing?.dirty ? existing.eaText : String(assignment?.ea ?? 1),
          type: existing?.dirty ? existing.type : (assignment?.type ?? "BLINDS"),
          bayText: existing?.dirty
            ? existing.bayText
            : assignment?.bayNumber != null
              ? String(assignment.bayNumber)
              : "",
          noteText: existing?.dirty ? existing.noteText : (assignment?.note ?? ""),
          dirty: existing?.dirty ?? false,
          error: existing?.error ?? null,
          saved: false,
        };
      }
      return next;
    });
  }, [bundles]);

  const handleRowFieldChange = useCallback(
    (jobId: number, patch: Partial<RowDraftState>) => {
      setRowDrafts((prev) => ({
        ...prev,
        [jobId]: { ...prev[jobId], ...patch },
      }));
    },
    []
  );

  const handleSaveRow = useCallback(
    async (row: JobTableRow) => {
      if (selectedWorkerUserId == null) {
        handleRowFieldChange(row.bundle.jobId, { error: "Select a worker first." });
        return;
      }
      if (isBayMutationBlockedForJobStatus(row.bundle.jobStatus)) {
        handleRowFieldChange(row.bundle.jobId, {
          error: "This job is shipped or cancelled and cannot be changed.",
        });
        return;
      }
      const draft = rowDrafts[row.bundle.jobId];
      if (!draft) return;
      const parsed = parseAssignmentDraft({
        eaText: draft.eaText,
        bayText: draft.bayText,
        noteText: draft.noteText,
      });
      if ("error" in parsed) {
        handleRowFieldChange(row.bundle.jobId, { error: parsed.error });
        return;
      }
      setSavingJobId(row.bundle.jobId);
      try {
        if (row.assignment == null) {
          await postKioskJobBayAssignment({
            jobId: row.bundle.jobId,
            ea: parsed.ea,
            type: draft.type,
            bayNumber: parsed.bayNumber,
            note: parsed.note || undefined,
            workerUserId: selectedWorkerUserId,
          });
        } else {
          const body = buildPatchBody(selectedWorkerUserId, row.assignment, {
            ea: parsed.ea,
            type: draft.type,
            bayNumber: parsed.bayNumber,
            note: parsed.note,
          });
          if (!body) {
            handleRowFieldChange(row.bundle.jobId, {
              error: "No changes to save.",
              dirty: false,
            });
            return;
          }
          await patchKioskJobBayAssignment(row.assignment.assignmentId, body);
        }
        handleRowFieldChange(row.bundle.jobId, {
          dirty: false,
          error: null,
          saved: true,
        });
        void loadGrid();
      } catch (e) {
        handleRowFieldChange(row.bundle.jobId, {
          error: formatKioskBayAssignmentApiError(e, "Could not save this row."),
        });
      } finally {
        setSavingJobId(null);
      }
    },
    [handleRowFieldChange, loadGrid, rowDrafts, selectedWorkerUserId]
  );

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
      const res = await searchKioskJobBayAssignmentsByBay({
        bayNumber: n,
        includeInactive: bayIncludeInactive,
      });
      setBayHeaderNumber(res.bayNumber);
      setBayItems(res.items ?? []);
    } catch (e) {
      setBayError(formatKioskBayAssignmentApiError(e, "Search failed."));
    } finally {
      setBayLoading(false);
    }
  }, [searchInput, bayIncludeInactive]);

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

  const noCredentials = !hasKioskCreds && !gridLoading;
  const assignmentRows = useMemo<JobTableRow[]>(
    () =>
      bundles.map((bundle) => ({
        bundle,
        assignment: bundle.assignments?.[0] ?? null,
      })),
    [bundles]
  );
  const [leftRows, rightRows] = useMemo(() => {
    const splitIndex = Math.ceil(bundles.length / 2);
    const leftBundleIds = new Set(bundles.slice(0, splitIndex).map((bundle) => bundle.jobId));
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

  const pageTitle = useMemo(
    () => (
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            Bay assignments
          </h1>
        </div>
        <button
          type="button"
          disabled={gridLoading || !hasKioskCreds}
          onClick={() => {
            void loadGrid();
            void reloadWorkers();
          }}
          className="inline-flex min-h-12 min-w-[7.5rem] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 md:min-h-14 md:text-lg"
        >
          <RefreshCw
            className={`size-5 md:size-6 ${gridLoading ? "animate-spin" : ""}`}
            aria-hidden
          />
          Refresh grid
        </button>
      </div>
    ),
    [gridLoading, hasKioskCreds, loadGrid, reloadWorkers]
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      {pageTitle}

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
            Open setup
          </Link>
        </div>
      ) : null}

      {hasKioskCreds ? (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
            <h2 className="text-lg font-semibold text-slate-900 md:text-xl">
              Jobs and assignments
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

              {searchMode === "BAY_NUMBER" ? (
                <label className="flex cursor-pointer items-center gap-1.5 pb-1 text-xs font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={bayIncludeInactive}
                    onChange={(e) => setBayIncludeInactive(e.target.checked)}
                    className="size-3.5 rounded border-slate-300"
                  />
                  Include inactive
                </label>
              ) : null}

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
              <p className="mt-4 text-sm text-red-700 md:text-base">{gridError}</p>
            ) : null}
            {bayError ? (
              <p className="mt-2 text-sm text-red-700 md:text-base">{bayError}</p>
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
                        <span className="font-semibold text-slate-900">{item.jobNo}</span>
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
              <p className="text-sm text-slate-600 md:text-base">
                Total jobs: {totalElements}. Page {page + 1} of{" "}
                {Math.max(1, lastIdx + 1)}.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold disabled:opacity-40 md:min-h-12 md:text-base"
                >
                  <ChevronLeft className="size-5" aria-hidden />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold disabled:opacity-40 md:min-h-12 md:text-base"
                >
                  Next
                  <ChevronRight className="size-5" aria-hidden />
                </button>
              </div>
            </div>

            {gridLoading ? (
              <p className="mt-4 text-slate-600">Loading...</p>
            ) : bundles.length === 0 ? (
              <p className="mt-4 text-slate-600">No jobs in this view.</p>
            ) : (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <PaperHalfTable
                  title="Left sheet"
                  rows={leftRows}
                  rowDrafts={rowDrafts}
                  savingJobId={savingJobId}
                  onFieldChange={handleRowFieldChange}
                  onSaveRow={handleSaveRow}
                />
                <PaperHalfTable
                  title="Right sheet"
                  rows={rightRows}
                  rowDrafts={rowDrafts}
                  savingJobId={savingJobId}
                  onFieldChange={handleRowFieldChange}
                  onSaveRow={handleSaveRow}
                />
              </div>
            )}
          </section>

        </>
      ) : null}

    </div>
  );
}
