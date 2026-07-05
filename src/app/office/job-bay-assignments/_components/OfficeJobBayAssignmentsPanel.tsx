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
  BAY_ASSIGNMENT_TYPES,
  BAY_ASSIGNMENT_TYPE_LABEL,
  DEFAULT_BAY_ASSIGNMENT_TYPE,
} from "@/constants/jobBayAssignment";
import {
  buildOfficeAssignmentPatchBody,
  parseAssignmentFields,
} from "@/lib/bayAssignment/parseAssignmentFields";
import {
  getOfficeJobBayAssignmentJobs,
  patchOfficeJobBayAssignment,
  searchOfficeJobBayAssignmentsByBay,
} from "@/lib/api/officeJobBayAssignments";
import { formatOfficeBayAssignmentApiError } from "@/lib/office/jobBayAssignmentApiErrors";
import type {
  BayAssignment,
  BayAssignmentJobBundle,
  BayAssignmentMutationResponse,
  BayAssignmentType,
} from "@/types/bayAssignment";

type JobsAssignmentsSearchMode = "JOB_CONTAINS" | "BAY_NUMBER";

type AssignmentRowKey = string;

function rowKey(assignmentId: number): AssignmentRowKey {
  return `a:${assignmentId}`;
}

function emptyJobRowKey(jobId: number): AssignmentRowKey {
  return `empty:${jobId}`;
}

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

type RowDraftState = {
  eaText: string;
  type: BayAssignmentType;
  bayText: string;
  noteText: string;
  dirty: boolean;
  error: string | null;
  saved: boolean;
};

type ExpandedTableRow = {
  key: AssignmentRowKey;
  bundle: BayAssignmentJobBundle;
  assignment: BayAssignment | null;
  rowSpan: number;
  isFirstInJob: boolean;
  editable: boolean;
};

function expandBundlesToRows(bundles: BayAssignmentJobBundle[]): ExpandedTableRow[] {
  const rows: ExpandedTableRow[] = [];
  for (const bundle of bundles) {
    const assignments = [...(bundle.assignments ?? [])].sort(
      (a, b) => a.assignmentId - b.assignmentId
    );
    const rowSpan = Math.max(1, assignments.length);
    if (assignments.length === 0) {
      rows.push({
        key: emptyJobRowKey(bundle.jobId),
        bundle,
        assignment: null,
        rowSpan: 1,
        isFirstInJob: true,
        editable: false,
      });
      continue;
    }
    assignments.forEach((assignment, index) => {
      rows.push({
        key: rowKey(assignment.assignmentId),
        bundle,
        assignment,
        rowSpan,
        isFirstInJob: index === 0,
        editable: true,
      });
    });
  }
  return rows;
}

type EditableHalfTableProps = {
  title: string;
  rows: ExpandedTableRow[];
  rowDrafts: Record<AssignmentRowKey, RowDraftState>;
  savingRowKey: AssignmentRowKey | null;
  onFieldChange: (key: AssignmentRowKey, patch: Partial<RowDraftState>) => void;
  onSaveRow: (row: ExpandedTableRow) => void;
};

function EditableHalfTable({
  title,
  rows,
  rowDrafts,
  savingRowKey,
  onFieldChange,
  onSaveRow,
}: EditableHalfTableProps) {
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
              <th className="min-w-[8rem] px-3 py-2 font-semibold text-slate-700">
                Note
              </th>
              <th className="px-3 py-2 font-semibold text-slate-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-4 text-slate-500">
                  No rows.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const draft = rowDrafts[row.key];
                const isSaving = savingRowKey === row.key;
                return (
                  <tr
                    key={row.key}
                    className={`border-b border-slate-100 last:border-b-0 ${draft?.saved ? "bg-emerald-50/40" : ""}`}
                  >
                    {row.isFirstInJob ? (
                      <td
                        rowSpan={row.rowSpan}
                        className="max-w-[9rem] min-w-0 px-2 py-2 align-top font-medium md:max-w-[10rem]"
                      >
                        <Link
                          href={`/office/jobs/${row.bundle.jobId}`}
                          className="block truncate whitespace-nowrap text-[#0070ba] hover:underline"
                          title={row.bundle.jobNo}
                        >
                          {row.bundle.jobNo}
                        </Link>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {row.bundle.jobStatus}
                        </span>
                      </td>
                    ) : null}
                    <td className="px-2 py-2 ps-1 align-top md:ps-2">
                      {row.editable ? (
                        <input
                          value={draft?.eaText ?? ""}
                          onChange={(e) =>
                            onFieldChange(row.key, {
                              eaText: e.target.value,
                              dirty: true,
                              error: null,
                              saved: false,
                            })
                          }
                          inputMode="numeric"
                          className="min-h-9 w-20 rounded-md border border-slate-300 px-2"
                          disabled={isSaving}
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {row.editable ? (
                        <select
                          value={draft?.type ?? DEFAULT_BAY_ASSIGNMENT_TYPE}
                          onChange={(e) =>
                            onFieldChange(row.key, {
                              type: e.target.value as BayAssignmentType,
                              dirty: true,
                              error: null,
                              saved: false,
                            })
                          }
                          className="min-h-9 rounded-md border border-slate-300 bg-white px-2"
                          disabled={isSaving}
                        >
                          {BAY_ASSIGNMENT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {BAY_ASSIGNMENT_TYPE_LABEL[t]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {row.editable ? (
                        <input
                          value={draft?.bayText ?? ""}
                          onChange={(e) =>
                            onFieldChange(row.key, {
                              bayText: e.target.value,
                              dirty: true,
                              error: null,
                              saved: false,
                            })
                          }
                          inputMode="numeric"
                          className="min-h-9 w-20 rounded-md border border-slate-300 px-2"
                          disabled={isSaving}
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {row.editable ? (
                        <input
                          value={draft?.noteText ?? ""}
                          onChange={(e) =>
                            onFieldChange(row.key, {
                              noteText: e.target.value,
                              dirty: true,
                              error: null,
                              saved: false,
                            })
                          }
                          maxLength={255}
                          className="min-h-9 w-full min-w-[8rem] rounded-md border border-slate-300 px-2"
                          disabled={isSaving}
                          placeholder="Optional note"
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {row.editable ? (
                        <>
                          <button
                            type="button"
                            disabled={isSaving || !draft?.dirty}
                            onClick={() => onSaveRow(row)}
                            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                          >
                            {isSaving ? "Saving..." : "Save"}
                          </button>
                          {draft?.error ? (
                            <p className="mt-1 max-w-[12rem] text-xs text-red-700">
                              {draft.error}
                            </p>
                          ) : null}
                        </>
                      ) : null}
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

export function OfficeJobBayAssignmentsPanel() {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [searchMode, setSearchMode] =
    useState<JobsAssignmentsSearchMode>("JOB_CONTAINS");
  const [searchInput, setSearchInput] = useState("");
  const [appliedJobNo, setAppliedJobNo] = useState("");

  const [gridLoading, setGridLoading] = useState(true);
  const [gridError, setGridError] = useState<string | null>(null);
  const [bundles, setBundles] = useState<BayAssignmentJobBundle[]>([]);
  const [totalElements, setTotalElements] = useState(0);

  const [rowDrafts, setRowDrafts] = useState<
    Record<AssignmentRowKey, RowDraftState>
  >({});
  const [savingRowKey, setSavingRowKey] = useState<AssignmentRowKey | null>(
    null
  );

  const [bayLoading, setBayLoading] = useState(false);
  const [bayError, setBayError] = useState<string | null>(null);
  const [bayHeaderNumber, setBayHeaderNumber] = useState<number | null>(null);
  const [bayItems, setBayItems] = useState<BayAssignmentMutationResponse[]>(
    []
  );

  const loadGrid = useCallback(async () => {
    setGridLoading(true);
    setGridError(null);
    try {
      const res = await getOfficeJobBayAssignmentJobs({
        jobNo: appliedJobNo.trim() || undefined,
        page,
        size: pageSize,
      });
      setBundles(res.content ?? []);
      setTotalElements(res.totalElements ?? 0);
    } catch (e) {
      setBundles([]);
      setTotalElements(0);
      setGridError(formatOfficeBayAssignmentApiError(e, "Failed to load job bays."));
    } finally {
      setGridLoading(false);
    }
  }, [appliedJobNo, page, pageSize]);

  useEffect(() => {
    void loadGrid();
  }, [loadGrid]);

  const expandedRows = useMemo(() => expandBundlesToRows(bundles), [bundles]);

  useEffect(() => {
    setRowDrafts((prev) => {
      const next: Record<AssignmentRowKey, RowDraftState> = {};
      for (const row of expandedRows) {
        if (!row.editable || row.assignment == null) continue;
        const assignment = row.assignment;
        const existing = prev[row.key];
        next[row.key] = {
          eaText: existing?.dirty
            ? existing.eaText
            : String(assignment.ea),
          type: existing?.dirty
            ? existing.type
            : assignment.type,
          bayText: existing?.dirty
            ? existing.bayText
            : String(assignment.bayNumber),
          noteText: existing?.dirty
            ? existing.noteText
            : (assignment.note ?? ""),
          dirty: existing?.dirty ?? false,
          error: existing?.error ?? null,
          saved: false,
        };
      }
      return next;
    });
  }, [expandedRows]);

  const handleRowFieldChange = useCallback(
    (key: AssignmentRowKey, patch: Partial<RowDraftState>) => {
      setRowDrafts((prev) => ({
        ...prev,
        [key]: { ...prev[key], ...patch },
      }));
    },
    []
  );

  const handleSaveRow = useCallback(
    async (row: ExpandedTableRow) => {
      if (!row.editable || row.assignment == null) return;
      const draft = rowDrafts[row.key];
      if (!draft) return;
      const parsed = parseAssignmentFields({
        eaText: draft.eaText,
        bayText: draft.bayText,
        noteText: draft.noteText,
      });
      if ("error" in parsed) {
        handleRowFieldChange(row.key, { error: parsed.error });
        return;
      }
      const body = buildOfficeAssignmentPatchBody(row.assignment, {
        ...parsed,
        type: draft.type,
      });
      if (!body) {
        handleRowFieldChange(row.key, {
          error: "No changes to save.",
          dirty: false,
        });
        return;
      }
      setSavingRowKey(row.key);
      try {
        await patchOfficeJobBayAssignment(row.assignment.assignmentId, body);
        handleRowFieldChange(row.key, {
          dirty: false,
          error: null,
          saved: true,
        });
        void loadGrid();
      } catch (e) {
        handleRowFieldChange(row.key, {
          error: formatOfficeBayAssignmentApiError(
            e,
            "Could not save this row."
          ),
        });
      } finally {
        setSavingRowKey(null);
      }
    },
    [handleRowFieldChange, loadGrid, rowDrafts]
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
      const res = await searchOfficeJobBayAssignmentsByBay({ bayNumber: n });
      setBayHeaderNumber(res.bayNumber);
      setBayItems(res.items ?? []);
    } catch (e) {
      setBayError(formatOfficeBayAssignmentApiError(e, "Search failed."));
    } finally {
      setBayLoading(false);
    }
  }, [searchInput]);

  const handleUnifiedSearch = useCallback(async () => {
    if (searchMode === "BAY_NUMBER") {
      await handleBaySearch();
      return;
    }
    setAppliedJobNo(searchInput);
    setPage(0);
  }, [handleBaySearch, searchInput, searchMode]);

  const searchButtonBusy =
    searchMode === "BAY_NUMBER" ? bayLoading : gridLoading;

  const lastIdx = lastPageIndex(totalElements, pageSize);
  const canPrev = page > 0 && !gridLoading;
  const canNext = page < lastIdx && totalElements > 0 && !gridLoading;

  const [leftRows, rightRows] = useMemo(() => {
    const splitIndex = Math.ceil(bundles.length / 2);
    const leftBundles = bundles.slice(0, splitIndex);
    const rightBundles = bundles.slice(splitIndex);
    return [
      expandBundlesToRows(leftBundles),
      expandBundlesToRows(rightBundles),
    ];
  }, [bundles]);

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
              <option value="JOB_CONTAINS">Job number</option>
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
                searchMode === "JOB_CONTAINS" ? "Partial job number" : "1–100"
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
                      · {BAY_ASSIGNMENT_TYPE_LABEL[item.type]} × {item.ea}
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
            <EditableHalfTable
              title="Left sheet"
              rows={leftRows}
              rowDrafts={rowDrafts}
              savingRowKey={savingRowKey}
              onFieldChange={handleRowFieldChange}
              onSaveRow={handleSaveRow}
            />
            <EditableHalfTable
              title="Right sheet"
              rows={rightRows}
              rowDrafts={rowDrafts}
              savingRowKey={savingRowKey}
              onFieldChange={handleRowFieldChange}
              onSaveRow={handleSaveRow}
            />
          </div>
        )}
      </section>
    </div>
  );
}
