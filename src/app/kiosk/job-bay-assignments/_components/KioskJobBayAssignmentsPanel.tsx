"use client";

import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  BAY_ASSIGNMENT_TYPES,
  BAY_ASSIGNMENT_TYPE_LABEL,
  DEFAULT_BAY_ASSIGNMENT_TYPE,
} from "@/constants/jobBayAssignment";
import { KioskPageHeader } from "@/app/kiosk/_components/KioskPageHeader";
import { kioskPrimaryButtonClassName } from "@/app/kiosk/_constants/kioskTheme";
import {
  buildKioskAssignmentPatchBody,
  parseAssignmentFields,
} from "@/lib/bayAssignment/parseAssignmentFields";
import {
  deleteKioskJobBayAssignment,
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
  BayAssignment,
  BayAssignmentJobBundle,
  BayAssignmentMutationResponse,
  BayAssignmentType,
} from "@/types/bayAssignment";

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

function isBayMutationBlockedForJobStatus(jobStatus: string): boolean {
  const u = jobStatus.trim().toUpperCase();
  return u === "SHIPPED" || u === "CANCELLED";
}

type JobsAssignmentsSearchMode = "JOB_CONTAINS" | "BAY_NUMBER";

type AssignmentRowKey = string;

function existingRowKey(assignmentId: number): AssignmentRowKey {
  return `a:${assignmentId}`;
}

function newRowKey(jobId: number, localId: number): AssignmentRowKey {
  return `n:${jobId}:${localId}`;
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

type AssignmentTableRow = {
  key: AssignmentRowKey;
  bundle: BayAssignmentJobBundle;
  assignment: BayAssignment | null;
  isNew: boolean;
};

type JobGroup = {
  bundle: BayAssignmentJobBundle;
  rows: AssignmentTableRow[];
};

function buildJobGroups(
  bundles: BayAssignmentJobBundle[],
  extraNewLocalIds: Record<number, number[]>
): JobGroup[] {
  return bundles.map((bundle) => {
    const assignments = [...(bundle.assignments ?? [])].sort(
      (a, b) => a.assignmentId - b.assignmentId
    );
    const rows: AssignmentTableRow[] = assignments.map((assignment) => ({
      key: existingRowKey(assignment.assignmentId),
      bundle,
      assignment,
      isNew: false,
    }));

    const seenLocalIds = new Set<number>();
    for (const localId of extraNewLocalIds[bundle.jobId] ?? []) {
      if (seenLocalIds.has(localId)) continue;
      seenLocalIds.add(localId);
      rows.push({
        key: newRowKey(bundle.jobId, localId),
        bundle,
        assignment: null,
        isNew: true,
      });
    }

    return { bundle, rows };
  });
}

const jobBayAssignmentsTableColGroup = (
  <colgroup>
    <col className="w-[10rem]" />
    <col className="w-[4.5rem]" />
    <col className="w-[8.5rem]" />
    <col className="w-[4.5rem]" />
    <col />
    <col className="w-[14rem]" />
  </colgroup>
);

type JobBayAssignmentsTableProps = {
  groups: JobGroup[];
  rowDrafts: Record<AssignmentRowKey, RowDraftState>;
  editingRowKeys: ReadonlySet<AssignmentRowKey>;
  savingRowKey: AssignmentRowKey | null;
  deletingRowKey: AssignmentRowKey | null;
  onFieldChange: (key: AssignmentRowKey, patch: Partial<RowDraftState>) => void;
  onSaveRow: (row: AssignmentTableRow) => void;
  onDeleteRow: (row: AssignmentTableRow) => void;
  onCancelNewRow: (row: AssignmentTableRow) => void;
  onStartEditRow: (key: AssignmentRowKey) => void;
  onCancelEditRow: (key: AssignmentRowKey) => void;
  onAddBay: (jobId: number) => void;
};

function JobBayAssignmentsTable({
  groups,
  rowDrafts,
  editingRowKeys,
  savingRowKey,
  deletingRowKey,
  onFieldChange,
  onSaveRow,
  onDeleteRow,
  onCancelNewRow,
  onStartEditRow,
  onCancelEditRow,
  onAddBay,
}: JobBayAssignmentsTableProps) {
  const renderRowCells = (
    row: AssignmentTableRow,
    draft: RowDraftState | undefined,
    blocked: boolean,
    isSaving: boolean,
    isDeleting: boolean,
    isEditing: boolean
  ) => {
    const fieldsDisabled = blocked || isSaving || isDeleting || !isEditing;

    return (
      <>
        <td className="px-3 py-2 align-middle">
          {isEditing ? (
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
              className="min-h-10 w-full max-w-20 rounded-md border border-slate-300 px-2"
              disabled={fieldsDisabled}
            />
          ) : (
            <span className="block min-h-10 py-2 text-slate-900">
              {draft?.eaText ?? "—"}
            </span>
          )}
        </td>
        <td className="px-3 py-2 align-middle">
          {isEditing ? (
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
              className="min-h-10 rounded-md border border-slate-300 bg-white px-2"
              disabled={fieldsDisabled}
            >
              {BAY_ASSIGNMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {BAY_ASSIGNMENT_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          ) : (
            <span className="block min-h-10 py-2 text-slate-900">
              {BAY_ASSIGNMENT_TYPE_LABEL[
                draft?.type ?? DEFAULT_BAY_ASSIGNMENT_TYPE
              ]}
            </span>
          )}
        </td>
        <td className="px-3 py-2 align-middle">
          {isEditing ? (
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
              className="min-h-10 w-full max-w-20 rounded-md border border-slate-300 px-2"
              disabled={fieldsDisabled}
            />
          ) : (
            <span className="block min-h-10 py-2 text-slate-900">
              {draft?.bayText?.trim() ? draft.bayText : "—"}
            </span>
          )}
        </td>
        <td className="px-3 py-2 align-middle">
          {isEditing ? (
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
              className="min-h-10 w-full rounded-md border border-slate-300 px-2"
              disabled={fieldsDisabled}
              placeholder="Optional note"
            />
          ) : (
            <span
              className="block min-h-10 break-words py-2 text-slate-900"
              title={draft?.noteText?.trim() || undefined}
            >
              {draft?.noteText?.trim() ? draft.noteText : "—"}
            </span>
          )}
        </td>
        <td className="px-3 py-2 align-middle">
          <div className="flex flex-wrap items-center gap-2">
            {row.isNew ? (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                New
              </span>
            ) : null}
            {isEditing ? (
              <>
                <button
                  type="button"
                  disabled={
                    blocked || isSaving || isDeleting || !draft?.dirty
                  }
                  onClick={() => onSaveRow(row)}
                  className={`${kioskPrimaryButtonClassName} rounded-md px-3 py-1.5 text-xs md:text-sm`}
                >
                  {isSaving ? "Saving..." : "Save"}
                </button>
                {row.isNew ? (
                  <button
                    type="button"
                    disabled={blocked || isSaving || isDeleting}
                    onClick={() => onCancelNewRow(row)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={blocked || isSaving || isDeleting}
                    onClick={() => onCancelEditRow(row.key)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                  >
                    Cancel
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={blocked || isSaving || isDeleting}
                onClick={() => onStartEditRow(row.key)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
              >
                Edit
              </button>
            )}
            {!row.isNew && row.assignment != null ? (
              <button
                type="button"
                disabled={blocked || isSaving || isDeleting}
                onClick={() => onDeleteRow(row)}
                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                aria-label="Delete assignment"
              >
                {isDeleting ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <Trash2 className="size-3.5" aria-hidden />
                )}
                Delete
              </button>
            ) : null}
          </div>
          {draft?.error ? (
            <p className="mt-1 max-w-[12rem] text-xs text-red-700">
              {draft.error}
            </p>
          ) : null}
        </td>
      </>
    );
  };

  return (
    <div className="min-w-0 overflow-x-auto rounded-md border border-slate-200 bg-white">
      <table className="w-full min-w-[42rem] table-fixed text-left text-sm md:text-base">
        {jobBayAssignmentsTableColGroup}
        <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-3 py-2 font-semibold text-slate-700">Job no.</th>
              <th className="px-3 py-2 font-semibold text-slate-700">EA</th>
              <th className="px-3 py-2 font-semibold text-slate-700">Type</th>
              <th className="px-3 py-2 font-semibold text-slate-700">Bay</th>
              <th className="px-3 py-2 font-semibold text-slate-700">Note</th>
              <th className="px-3 py-2 font-semibold text-slate-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-4 text-slate-500">
                  No rows.
                </td>
              </tr>
            ) : (
              groups.map((group) => {
                const blocked = isBayMutationBlockedForJobStatus(
                  group.bundle.jobStatus
                );
                const rows: ReactNode[] = [];

                if (group.rows.length === 0) {
                  rows.push(
                    <tr
                      key={`${group.bundle.jobId}-empty`}
                      className="border-b border-slate-100"
                    >
                      <td className="px-3 py-2 align-top font-medium">
                        <span
                          className="block break-words"
                          title={group.bundle.jobNo}
                        >
                          {group.bundle.jobNo}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {group.bundle.jobStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2 align-middle text-slate-900">—</td>
                      <td className="px-3 py-2 align-middle text-slate-900">—</td>
                      <td className="px-3 py-2 align-middle text-slate-900">—</td>
                      <td className="px-3 py-2 align-middle text-slate-900">—</td>
                      <td className="px-3 py-2 align-middle" />
                    </tr>
                  );
                } else {
                  group.rows.forEach((row, rowIndex) => {
                    const draft = rowDrafts[row.key];
                    const isSaving = savingRowKey === row.key;
                    const isDeleting = deletingRowKey === row.key;
                    const isFirstInGroup = rowIndex === 0;
                    const isEditing =
                      row.isNew || editingRowKeys.has(row.key);
                    rows.push(
                      <tr
                        key={row.key}
                        className={`border-b border-slate-100 ${
                          row.isNew
                            ? "border-l-4 border-l-sky-400 bg-sky-50/70"
                            : draft?.saved
                              ? "bg-emerald-50/40"
                              : ""
                        }`}
                      >
                        {isFirstInGroup ? (
                          <td
                            rowSpan={group.rows.length}
                            className="border-r border-slate-100 px-3 py-2 align-top font-medium"
                          >
                            <span
                              className="block break-words"
                              title={group.bundle.jobNo}
                            >
                              {group.bundle.jobNo}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500">
                              {group.bundle.jobStatus}
                            </span>
                          </td>
                        ) : null}
                        {renderRowCells(
                          row,
                          draft,
                          blocked,
                          isSaving,
                          isDeleting,
                          isEditing
                        )}
                      </tr>
                    );
                  });
                }

                if (!blocked) {
                  rows.push(
                    <tr
                      key={`${group.bundle.jobId}-add`}
                      className="border-b border-slate-200 bg-slate-50/60"
                    >
                      <td colSpan={6} className="px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => onAddBay(group.bundle.jobId)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 md:text-sm"
                        >
                          <Plus className="size-3.5" aria-hidden />
                          Add bay
                        </button>
                      </td>
                    </tr>
                  );
                }

                return rows;
              })
            )}
          </tbody>
      </table>
    </div>
  );
}

export function KioskJobBayAssignmentsPanel() {
  const hasKioskCreds = useHasKioskCredentials();
  const { sessionWorkerUserId, reloadWorkers } = useKioskWorker();
  const [resumeTick, setResumeTick] = useState(0);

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
  /**
   * Next load keeps the table mounted (no Loading… swap) and keeps other rows' edits —
   * after save/delete and WS refresh. Unmounting the table resets scroll to the top.
   */
  const silentNextLoadRef = useRef(false);

  const [rowDrafts, setRowDrafts] = useState<
    Record<AssignmentRowKey, RowDraftState>
  >({});
  const [extraNewLocalIds, setExtraNewLocalIds] = useState<
    Record<number, number[]>
  >({});
  const nextLocalIdRef = useRef(1);
  const [savingRowKey, setSavingRowKey] = useState<AssignmentRowKey | null>(
    null
  );
  const [deletingRowKey, setDeletingRowKey] = useState<AssignmentRowKey | null>(
    null
  );
  const [editingRowKeys, setEditingRowKeys] = useState<
    Set<AssignmentRowKey>
  >(new Set());

  const [bayIncludeInactive, setBayIncludeInactive] = useState(false);
  const [bayLoading, setBayLoading] = useState(false);
  const [bayError, setBayError] = useState<string | null>(null);
  const [bayHeaderNumber, setBayHeaderNumber] = useState<number | null>(null);
  const [bayItems, setBayItems] = useState<BayAssignmentMutationResponse[]>(
    []
  );

  /** Returns true when the grid was refreshed from the server. */
  const loadGrid = useCallback(async (): Promise<boolean> => {
    if (!hasKioskCredentials()) {
      setBundles([]);
      setTotalElements(0);
      setGridLoading(false);
      setGridError(null);
      return false;
    }
    const silent = silentNextLoadRef.current;
    silentNextLoadRef.current = false;
    if (!silent) {
      setGridLoading(true);
    }
    setGridError(null);
    try {
      const res = await getKioskJobBayAssignmentJobs({
        jobNo: appliedJobNo.trim() || undefined,
        page,
        size: pageSize,
      });
      setBundles(res.content ?? []);
      setTotalElements(res.totalElements ?? 0);
      if (!silent) {
        setExtraNewLocalIds({});
        setEditingRowKeys(new Set());
      }
      return true;
    } catch (e) {
      // Silent refresh failure keeps the current table (and any edits) on screen.
      if (!silent) {
        setBundles([]);
        setTotalElements(0);
      }
      if (
        isKioskApiError(e) &&
        (e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS || e.httpStatus === 401)
      ) {
        setGridError(
          "Authentication failed. Re-enter device credentials in Setup."
        );
        return false;
      }
      setGridError(
        formatKioskBayAssignmentApiError(e, "Failed to load bay assignments.")
      );
      return false;
    } finally {
      setGridLoading(false);
    }
  }, [appliedJobNo, page, pageSize, resumeTick]);

  useEffect(() => {
    void loadGrid();
  }, [loadGrid]);

  const onResume = useCallback(() => {
    if (!hasKioskCredentials()) return;
    setPage(0);
    setResumeTick((t) => t + 1);
  }, []);

  useKioskResumeRefetch(onResume, true);

  /** Office job edits (WS): refresh the current page in place — no jump to page 1, edits kept. */
  useKioskWsReload(
    useCallback(() => {
      if (!hasKioskCredentials()) return;
      silentNextLoadRef.current = true;
      setResumeTick((t) => t + 1);
    }, []),
    hasKioskCreds
  );

  /** If the kept page no longer exists after a refresh, step back to the last one. */
  useEffect(() => {
    if (gridLoading || page === 0) return;
    const lastPage = Math.max(0, Math.ceil(totalElements / pageSize) - 1);
    if (page > lastPage) setPage(lastPage);
  }, [gridLoading, page, pageSize, totalElements]);

  const jobGroups = useMemo(
    () => buildJobGroups(bundles, extraNewLocalIds),
    [bundles, extraNewLocalIds]
  );

  useEffect(() => {
    setRowDrafts((prev) => {
      const next: Record<AssignmentRowKey, RowDraftState> = {};
      for (const group of jobGroups) {
        for (const row of group.rows) {
          const existing = prev[row.key];
          const assignment = row.assignment;
          next[row.key] = {
            eaText: existing?.dirty
              ? existing.eaText
              : String(assignment?.ea ?? 1),
            type: existing?.dirty
              ? existing.type
              : (assignment?.type ?? DEFAULT_BAY_ASSIGNMENT_TYPE),
            bayText: existing?.dirty
              ? existing.bayText
              : assignment?.bayNumber != null
                ? String(assignment.bayNumber)
                : "",
            noteText: existing?.dirty
              ? existing.noteText
              : (assignment?.note ?? ""),
            dirty: existing?.dirty ?? false,
            error: existing?.error ?? null,
            // Keep the "saved" highlight across the post-save refresh.
            saved: existing?.dirty ? false : (existing?.saved ?? false),
          };
        }
      }
      return next;
    });
  }, [jobGroups]);

  const handleRowFieldChange = useCallback(
    (key: AssignmentRowKey, patch: Partial<RowDraftState>) => {
      setRowDrafts((prev) => ({
        ...prev,
        [key]: { ...prev[key], ...patch },
      }));
    },
    []
  );

  const handleAddBay = useCallback((jobId: number) => {
    const localId = nextLocalIdRef.current;
    nextLocalIdRef.current += 1;
    setExtraNewLocalIds((prev) => {
      const existing = prev[jobId] ?? [];
      if (existing.includes(localId)) return prev;
      return {
        ...prev,
        [jobId]: [...existing, localId],
      };
    });
  }, []);

  const handleStartEditRow = useCallback((key: AssignmentRowKey) => {
    setEditingRowKeys((prev) => new Set(prev).add(key));
  }, []);

  const handleCancelEditRow = useCallback(
    (key: AssignmentRowKey) => {
      setEditingRowKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      for (const group of jobGroups) {
        const row = group.rows.find((r) => r.key === key);
        if (!row?.assignment) continue;
        const assignment = row.assignment;
        setRowDrafts((prev) => ({
          ...prev,
          [key]: {
            eaText: String(assignment.ea),
            type: assignment.type,
            bayText: String(assignment.bayNumber),
            noteText: assignment.note ?? "",
            dirty: false,
            error: null,
            saved: false,
          },
        }));
        break;
      }
    },
    [jobGroups]
  );

  const handleCancelNewRow = useCallback((row: AssignmentTableRow) => {
    const match = /^n:(\d+):(\d+)$/.exec(row.key);
    if (!match) return;
    const jobId = Number(match[1]);
    const localId = Number(match[2]);
    setExtraNewLocalIds((prev) => ({
      ...prev,
      [jobId]: (prev[jobId] ?? []).filter((id) => id !== localId),
    }));
    setRowDrafts((prev) => {
      const next = { ...prev };
      delete next[row.key];
      return next;
    });
  }, []);

  const handleSaveRow = useCallback(
    async (row: AssignmentTableRow) => {
      if (sessionWorkerUserId == null) {
        handleRowFieldChange(row.key, { error: "Please clock in first." });
        return;
      }
      if (isBayMutationBlockedForJobStatus(row.bundle.jobStatus)) {
        handleRowFieldChange(row.key, {
          error: "This job is shipped or cancelled and cannot be changed.",
        });
        return;
      }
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
      setSavingRowKey(row.key);
      try {
        if (row.isNew || row.assignment == null) {
          await postKioskJobBayAssignment({
            jobId: row.bundle.jobId,
            ea: parsed.ea,
            type: draft.type,
            bayNumber: parsed.bayNumber,
            workerUserId: sessionWorkerUserId,
            ...(parsed.note ? { note: parsed.note } : {}),
          });
        } else {
          const body = buildKioskAssignmentPatchBody(
            sessionWorkerUserId,
            row.assignment,
            { ...parsed, type: draft.type }
          );
          if (!body) {
            handleRowFieldChange(row.key, {
              error: "No changes to save.",
              dirty: false,
            });
            return;
          }
          await patchKioskJobBayAssignment(row.assignment.assignmentId, body);
        }
        handleRowFieldChange(row.key, {
          dirty: false,
          error: null,
          saved: true,
        });
        setEditingRowKeys((prev) => {
          const next = new Set(prev);
          next.delete(row.key);
          return next;
        });
        silentNextLoadRef.current = true;
        const refreshed = await loadGrid();
        // The saved new row now comes back from the server — drop its local placeholder
        // only after the refresh so the table height doesn't dip in between.
        if (refreshed && row.isNew) {
          handleCancelNewRow(row);
        }
      } catch (e) {
        handleRowFieldChange(row.key, {
          error: formatKioskBayAssignmentApiError(e, "Could not save this row."),
        });
      } finally {
        setSavingRowKey(null);
      }
    },
    [
      handleCancelNewRow,
      handleRowFieldChange,
      loadGrid,
      rowDrafts,
      sessionWorkerUserId,
    ]
  );

  const handleDeleteRow = useCallback(
    async (row: AssignmentTableRow) => {
      if (sessionWorkerUserId == null) {
        handleRowFieldChange(row.key, { error: "Please clock in first." });
        return;
      }
      if (row.assignment == null) return;

      setDeletingRowKey(row.key);
      try {
        await deleteKioskJobBayAssignment(row.assignment.assignmentId, {
          workerUserId: sessionWorkerUserId,
        });
        silentNextLoadRef.current = true;
        await loadGrid();
      } catch (e) {
        handleRowFieldChange(row.key, {
          error: formatKioskBayAssignmentApiError(
            e,
            "Could not delete this assignment."
          ),
        });
      } finally {
        setDeletingRowKey(null);
      }
    },
    [handleRowFieldChange, loadGrid, sessionWorkerUserId]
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
    setAppliedJobNo(searchInput);
    setPage(0);
  }, [handleBaySearch, searchInput, searchMode]);

  const searchButtonBusy =
    searchMode === "BAY_NUMBER" ? bayLoading : gridLoading;

  const noCredentials = !hasKioskCreds && !gridLoading;

  const lastIdx = lastPageIndex(totalElements, pageSize);
  const canPrev = page > 0 && !gridLoading;
  const canNext = page < lastIdx && totalElements > 0 && !gridLoading;

  const pageTitle = useMemo(
    () => (
      <KioskPageHeader
        title="Bay assignments"
        onRefresh={() => {
          void loadGrid();
          void reloadWorkers();
        }}
        refreshDisabled={gridLoading || !hasKioskCreds}
        refreshLoading={gridLoading}
        refreshLabel="Refresh grid"
      />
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
            className={`${kioskPrimaryButtonClassName} min-h-14 px-8 text-lg md:min-h-16 md:text-xl`}
          >
            Open setup
          </Link>
        </div>
      ) : null}

      {hasKioskCreds ? (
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
              className={`${kioskPrimaryButtonClassName} min-h-9 shrink-0 gap-2 rounded-md px-3 text-sm`}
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
                      <span className="font-semibold text-slate-900">
                        {item.jobNo}
                      </span>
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
            <div className="mt-4 min-w-0">
              <JobBayAssignmentsTable
                groups={jobGroups}
                rowDrafts={rowDrafts}
                editingRowKeys={editingRowKeys}
                savingRowKey={savingRowKey}
                deletingRowKey={deletingRowKey}
                onFieldChange={handleRowFieldChange}
                onSaveRow={handleSaveRow}
                onDeleteRow={handleDeleteRow}
                onCancelNewRow={handleCancelNewRow}
                onStartEditRow={handleStartEditRow}
                onCancelEditRow={handleCancelEditRow}
                onAddBay={handleAddBay}
              />
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
