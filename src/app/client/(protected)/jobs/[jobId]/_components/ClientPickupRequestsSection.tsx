"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, CircleHelp, MessageSquare } from "lucide-react";
import type { ClientJobPhase } from "@/constants/clientJobPhase";
import {
  CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH,
  CLIENT_PICKUP_REQUEST_ERROR_CODES,
  type ClientPickupRequestStatus,
} from "@/constants/clientPickupRequest";
import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import {
  deleteClientJobPickupRequest,
  getClientJobPickupRequests,
  patchClientJobPickupRequest,
  postClientJobPickupRequest,
} from "@/lib/api/clientPickupRequests";
import { PickupScheduleTimeSelect } from "@/components/pickup/PickupScheduleTimeSelect";
import {
  PICKUP_SCHEDULE_DATE_HINT,
  PICKUP_SCHEDULE_TIME_HINT,
} from "@/constants/pickupScheduleConstraints";
import { formatPickupRequestApiError } from "@/lib/client/pickupRequestErrorMessage";
import {
  normalizePickupScheduleTimeInput,
  validatePickupScheduleFields,
} from "@/lib/pickup/pickupScheduleConstraints";
import type { ClientPickupRequest } from "@/types/clientPickupRequest";

function formatDateLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  const d = iso.slice(0, 10);
  return d.length === 10 ? d : iso;
}

function formatDateTimeLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  return iso.replace("T", " ").replace(/\.\d{3}Z?$/, "").slice(0, 19);
}

/** "09:00:00" → HTML time input "09:00" */
function localTimeToTimeInput(hms: string | null | undefined): string {
  if (hms == null || hms === "") return "";
  const parts = hms.split(":");
  if (parts.length >= 2) return `${parts[0]}:${parts[1]}`;
  return hms;
}

/** time input "09:30" / "09:30:00" → API "HH:mm:ss" */
function timeInputToLocalTime(value: string): string | undefined {
  const v = value.trim();
  if (v === "") return undefined;
  if (/^\d{2}:\d{2}$/.test(v)) return `${v}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(v)) return v;
  return v;
}

function todayDateInput(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type Draft = {
  proposedDate: string;
  timeStart: string;
  timeEnd: string;
  note: string;
};

function emptyDraft(date: string): Draft {
  return {
    proposedDate: date,
    timeStart: "",
    timeEnd: "",
    note: "",
  };
}

function draftFromRequest(row: ClientPickupRequest): Draft {
  return {
    proposedDate: row.proposedDate.slice(0, 10),
    timeStart: normalizePickupScheduleTimeInput(
      localTimeToTimeInput(row.proposedTimeStart)
    ),
    timeEnd: normalizePickupScheduleTimeInput(
      localTimeToTimeInput(row.proposedTimeEnd)
    ),
    note: row.note ?? "",
  };
}

const STATUS_LABEL: Record<ClientPickupRequestStatus, string> = {
  PROPOSED: "Pending office review",
  OFFICE_CONFIRMED: "Confirmed by office",
  OFFICE_REJECTED: "Rejected",
  CANCELLED: "Withdrawn",
};

/** Compact one-line row */
const STATUS_LABEL_SHORT: Record<ClientPickupRequestStatus, string> = {
  PROPOSED: "Pending",
  OFFICE_CONFIRMED: "Confirmed",
  OFFICE_REJECTED: "Rejected",
  CANCELLED: "Withdrawn",
};

function proposedTimeSummary(row: ClientPickupRequest): string {
  const a = localTimeToTimeInput(row.proposedTimeStart);
  const b = localTimeToTimeInput(row.proposedTimeEnd);
  if (!a && !b) return "";
  if (a && b) return `${a}–${b}`;
  return a || b;
}

function statusBadgeClass(status: ClientPickupRequestStatus): string {
  switch (status) {
    case "PROPOSED":
      return "bg-amber-50 text-amber-950 ring-amber-200";
    case "OFFICE_CONFIRMED":
      return "bg-emerald-50 text-emerald-950 ring-emerald-200";
    case "OFFICE_REJECTED":
      return "bg-red-50 text-red-950 ring-red-200";
    case "CANCELLED":
      return "bg-slate-100 text-slate-700 ring-slate-200";
    default:
      return "bg-slate-100 text-slate-800 ring-slate-200";
  }
}

function canOfferNewProposal(
  phase: ClientJobPhase,
  rows: ClientPickupRequest[]
): boolean {
  if (phase !== "invoiced") return false;
  return !rows.some((r) => r.status === "PROPOSED");
}

const PICKUP_PROPOSALS_HELP_TITLE =
  "After the job is Invoiced, you can propose pickup dates here. The office confirms or suggests changes. Proposals are not available before Invoiced.";

export function ClientPickupRequestsSection({
  jobId,
  clientPhase,
}: {
  jobId: number;
  clientPhase: ClientJobPhase;
}) {
  const [rows, setRows] = useState<ClientPickupRequest[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [createDraft, setCreateDraft] = useState<Draft>(() =>
    emptyDraft(todayDateInput())
  );

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Draft | null>(null);

  const [mutationError, setMutationError] = useState<string | null>(null);
  const [busy, setBusy] = useState<
    "create" | "edit" | "delete" | null
  >(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadList = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const list = await getClientJobPickupRequests(jobId);
      setRows(list);
    } catch (e) {
      setRows(null);
      setLoadError(formatPickupRequestApiError(e));
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleMutationError = useCallback(
    async (e: unknown, refetchAfterVersionConflict: boolean) => {
      if (
        refetchAfterVersionConflict &&
        e instanceof ClientPortalApiError &&
        e.code === CLIENT_PICKUP_REQUEST_ERROR_CODES.SCHEDULE_VERSION
      ) {
        await loadList();
      }
      setMutationError(formatPickupRequestApiError(e));
    },
    [loadList]
  );

  const submitCreate = async () => {
    setMutationError(null);
    const date = createDraft.proposedDate.trim();
    const scheduleError = validatePickupScheduleFields({
      date,
      timeStart: createDraft.timeStart,
      timeEnd: createDraft.timeEnd,
      dateRequired: true,
    });
    if (scheduleError) {
      setMutationError(scheduleError);
      return;
    }
    if (createDraft.note.length > CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH) {
      setMutationError(
        `Note must be at most ${CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH} characters.`
      );
      return;
    }
    setBusy("create");
    try {
      const body: Parameters<typeof postClientJobPickupRequest>[1] = {
        proposedDate: date,
      };
      const ts = timeInputToLocalTime(createDraft.timeStart);
      if (ts) body.proposedTimeStart = ts;
      const te = timeInputToLocalTime(createDraft.timeEnd);
      if (te) body.proposedTimeEnd = te;
      const note = createDraft.note.trim();
      if (note) body.note = note;

      await postClientJobPickupRequest(jobId, body);
      setShowCreate(false);
      setCreateDraft(emptyDraft(todayDateInput()));
      await loadList();
    } catch (e) {
      await handleMutationError(e, true);
    } finally {
      setBusy(null);
    }
  };

  const openEdit = (row: ClientPickupRequest) => {
    setMutationError(null);
    setExpandedId(null);
    setEditingId(row.requestId);
    setEditDraft(draftFromRequest(row));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft(null);
    setMutationError(null);
  };

  const toggleExpanded = (requestId: number) => {
    setExpandedId((id) => (id === requestId ? null : requestId));
  };

  const submitEdit = async () => {
    if (editingId == null || editDraft == null) return;
    setMutationError(null);
    const date = editDraft.proposedDate.trim();
    const scheduleError = validatePickupScheduleFields({
      date,
      timeStart: editDraft.timeStart,
      timeEnd: editDraft.timeEnd,
      dateRequired: true,
    });
    if (scheduleError) {
      setMutationError(scheduleError);
      return;
    }
    if (editDraft.note.length > CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH) {
      setMutationError(
        `Note must be at most ${CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH} characters.`
      );
      return;
    }

    const current = rows?.find((r) => r.requestId === editingId);
    if (!current) return;

    setBusy("edit");
    try {
      const body: Parameters<typeof patchClientJobPickupRequest>[2] = {
        expectedVersion: current.version,
        proposedDate: date,
      };
      const ts = timeInputToLocalTime(editDraft.timeStart);
      if (ts) body.proposedTimeStart = ts;

      const te = timeInputToLocalTime(editDraft.timeEnd);
      if (te) {
        body.proposedTimeEnd = te;
      } else if (
        current.proposedTimeEnd != null &&
        current.proposedTimeEnd !== ""
      ) {
        body.clearProposedTimeEnd = true;
      }

      body.note = editDraft.note.trim();

      await patchClientJobPickupRequest(jobId, editingId, body);
      cancelEdit();
      await loadList();
    } catch (e) {
      await handleMutationError(e, true);
    } finally {
      setBusy(null);
    }
  };

  const confirmWithdraw = async (row: ClientPickupRequest) => {
    if (
      !window.confirm(
        "Withdraw this pickup proposal? The office will see it as cancelled."
      )
    ) {
      return;
    }
    setMutationError(null);
    setDeletingId(row.requestId);
    setBusy("delete");
    try {
      await deleteClientJobPickupRequest(jobId, row.requestId, row.version);
      await loadList();
    } catch (e) {
      await handleMutationError(e, true);
    } finally {
      setBusy(null);
      setDeletingId(null);
    }
  };

  const canCreate =
    rows != null && canOfferNewProposal(clientPhase, rows);

  return (
    <section
      className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-100"
      aria-labelledby="pickup-requests-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <h2
            id="pickup-requests-heading"
            className="text-base font-semibold text-slate-900"
          >
            Pickup proposals
          </h2>
          <button
            type="button"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="How pickup proposals work"
            title={PICKUP_PROPOSALS_HELP_TITLE}
          >
            <CircleHelp className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
          </button>
        </div>
        <button
          type="button"
          onClick={() => loadList()}
          disabled={loading}
          className="min-h-[40px] shrink-0 rounded-lg px-2 text-sm font-medium text-[#0070ba] hover:underline disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {mutationError ? (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {mutationError}
        </p>
      ) : null}

      {loadError ? (
        <div
          className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-950"
          role="alert"
        >
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => loadList()}
            className="mt-2 min-h-[44px] rounded-lg bg-amber-100 px-3 text-sm font-medium"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading && rows == null && !loadError ? (
        <ul className="mt-4 space-y-2" aria-busy="true" aria-label="Loading">
          <li className="h-12 animate-pulse rounded-lg bg-slate-100" />
          <li className="h-12 animate-pulse rounded-lg bg-slate-100" />
        </ul>
      ) : null}

      {!loading && rows != null && canCreate && !showCreate ? (
        <button
          type="button"
          onClick={() => {
            setMutationError(null);
            setCreateDraft(emptyDraft(todayDateInput()));
            setShowCreate(true);
          }}
          className="mt-4 min-h-[44px] w-full rounded-xl border border-[#0070ba] bg-[#0070ba]/10 px-4 text-sm font-medium text-[#005ea6] transition-colors hover:bg-[#0070ba]/15"
        >
          Request pickup date
        </button>
      ) : null}

      {!loading && rows != null && showCreate ? (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-sm font-medium text-slate-900">New proposal</p>
          <div className="mt-3 space-y-3">
            <label className="block text-sm">
              <span className="text-xs font-medium text-slate-600">
                Proposed date <span className="text-red-600">*</span>
              </span>
              <input
                type="date"
                value={createDraft.proposedDate}
                onChange={(e) =>
                  setCreateDraft((d) => ({
                    ...d,
                    proposedDate: e.target.value,
                  }))
                }
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-slate-900"
              />
              <p className="mt-1 text-xs text-slate-500">
                {PICKUP_SCHEDULE_DATE_HINT}
              </p>
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-600">
                  Start time (optional)
                </span>
                <PickupScheduleTimeSelect
                  value={createDraft.timeStart}
                  onChange={(timeStart) =>
                    setCreateDraft((d) => ({ ...d, timeStart }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-slate-900"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-slate-600">
                  End time (optional)
                </span>
                <PickupScheduleTimeSelect
                  value={createDraft.timeEnd}
                  onChange={(timeEnd) =>
                    setCreateDraft((d) => ({ ...d, timeEnd }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-slate-900"
                />
              </label>
            </div>
            <p className="text-xs text-slate-500">{PICKUP_SCHEDULE_TIME_HINT}</p>
            <label className="block text-sm">
              <span className="text-xs font-medium text-slate-600">
                Note (optional, max {CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
              </span>
              <textarea
                value={createDraft.note}
                onChange={(e) =>
                  setCreateDraft((d) => ({ ...d, note: e.target.value }))
                }
                rows={3}
                maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => submitCreate()}
                disabled={busy === "create"}
                className="min-h-[44px] rounded-lg bg-[#0070ba] px-4 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy === "create" ? "Submitting…" : "Submit proposal"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setMutationError(null);
                }}
                disabled={busy === "create"}
                className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && rows != null && rows.length === 0 && !showCreate ? (
        <p className="mt-3 text-sm text-slate-600">
          No pickup proposals yet.
        </p>
      ) : null}

      {!loading && rows != null && rows.length > 0 ? (
        <ul
          className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white"
          aria-label="Pickup proposals"
        >
          {rows.map((row) => {
            const isEditing = editingId === row.requestId;
            const isProposed = row.status === "PROPOSED";
            const editBusy = busy === "edit" && isEditing;
            const deleteBusy = deletingId === row.requestId && busy === "delete";
            const expanded = expandedId === row.requestId && !isEditing;
            const timeLine = proposedTimeSummary(row);
            const detailsId = `pickup-proposal-${row.requestId}-details`;
            const hasThread =
              Boolean(row.note) ||
              Boolean(row.officeComment) ||
              Boolean(row.rejectReason);

            return (
              <li key={row.requestId} className="bg-slate-50/40">
                {!isEditing ? (
                  <div className="flex min-h-[48px] flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2">
                    <span
                      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusBadgeClass(row.status)}`}
                    >
                      {STATUS_LABEL_SHORT[row.status] ?? row.status}
                    </span>
                    <span className="min-w-0 shrink text-sm font-medium text-slate-900">
                      {formatDateLabel(row.proposedDate)}
                      {timeLine ? (
                        <span className="font-normal text-slate-600">
                          {" · "}
                          {timeLine}
                        </span>
                      ) : null}
                    </span>
                    {hasThread ? (
                      <span
                        className="inline-flex shrink-0 text-slate-400"
                        title="Has note or office message"
                        aria-hidden
                      >
                        <MessageSquare className="h-4 w-4" />
                      </span>
                    ) : null}
                    <span className="min-w-[4px] flex-1 basis-[4px]" />
                    {isProposed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          disabled={busy != null}
                          className="min-h-[40px] shrink-0 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmWithdraw(row)}
                          disabled={busy != null}
                          className="min-h-[40px] shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-900 disabled:opacity-50"
                        >
                          {deleteBusy ? "Withdrawing…" : "Withdraw"}
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
                      aria-expanded={expanded}
                      aria-controls={detailsId}
                      onClick={() => toggleExpanded(row.requestId)}
                    >
                      Details
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                        aria-hidden
                      />
                    </button>
                  </div>
                ) : null}

                {expanded ? (
                  <div
                    id={detailsId}
                    className="border-t border-slate-200 bg-white px-3 py-2.5"
                  >
                    <p className="text-xs text-slate-500">
                      Updated {formatDateTimeLabel(row.updatedAt)}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      Full status
                    </p>
                    <p className="text-sm text-slate-800">
                      {STATUS_LABEL[row.status] ?? row.status}
                    </p>
                    <dl className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      {row.note ? (
                        <div className="sm:col-span-2">
                          <dt className="text-xs font-medium text-slate-500">
                            Your note
                          </dt>
                          <dd className="mt-0.5 whitespace-pre-wrap text-slate-900">
                            {row.note}
                          </dd>
                        </div>
                      ) : null}
                      {row.officeComment ? (
                        <div className="sm:col-span-2">
                          <dt className="text-xs font-medium text-slate-500">
                            Office comment
                          </dt>
                          <dd className="mt-0.5 whitespace-pre-wrap text-slate-900">
                            {row.officeComment}
                          </dd>
                        </div>
                      ) : null}
                      {row.rejectReason ? (
                        <div className="sm:col-span-2">
                          <dt className="text-xs font-medium text-slate-500">
                            Reason
                          </dt>
                          <dd className="mt-0.5 whitespace-pre-wrap text-red-800">
                            {row.rejectReason}
                          </dd>
                        </div>
                      ) : null}
                      {(row.confirmedDate ||
                        row.confirmedTimeStart ||
                        row.confirmedTimeEnd) &&
                      row.status !== "PROPOSED" ? (
                        <div className="sm:col-span-2">
                          <dt className="text-xs font-medium text-slate-500">
                            Confirmed schedule
                          </dt>
                          <dd className="mt-0.5 text-slate-900">
                            {formatDateLabel(row.confirmedDate)}{" "}
                            {row.confirmedTimeStart || row.confirmedTimeEnd
                              ? `(${localTimeToTimeInput(row.confirmedTimeStart)} – ${localTimeToTimeInput(row.confirmedTimeEnd)})`
                              : ""}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                ) : null}

                {isEditing && editDraft ? (
                  <div className="space-y-3 border-t border-slate-200 bg-white px-3 py-3">
                    <label className="block text-sm">
                      <span className="text-xs font-medium text-slate-600">
                        Proposed date <span className="text-red-600">*</span>
                      </span>
                      <input
                        type="date"
                        value={editDraft.proposedDate}
                        onChange={(e) =>
                          setEditDraft((d) =>
                            d
                              ? { ...d, proposedDate: e.target.value }
                              : d
                          )
                        }
                        className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-slate-900"
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        {PICKUP_SCHEDULE_DATE_HINT}
                      </p>
                    </label>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block text-sm">
                        <span className="text-xs font-medium text-slate-600">
                          Start time (optional)
                        </span>
                        <PickupScheduleTimeSelect
                          value={editDraft.timeStart}
                          onChange={(timeStart) =>
                            setEditDraft((d) =>
                              d ? { ...d, timeStart } : d
                            )
                          }
                          className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-slate-900"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="text-xs font-medium text-slate-600">
                          End time (optional)
                        </span>
                        <PickupScheduleTimeSelect
                          value={editDraft.timeEnd}
                          onChange={(timeEnd) =>
                            setEditDraft((d) =>
                              d ? { ...d, timeEnd } : d
                            )
                          }
                          className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-slate-900"
                        />
                      </label>
                    </div>
                    <p className="text-xs text-slate-500">
                      {PICKUP_SCHEDULE_TIME_HINT}
                    </p>
                    <label className="block text-sm">
                      <span className="text-xs font-medium text-slate-600">
                        Note (max {CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
                      </span>
                      <textarea
                        value={editDraft.note}
                        onChange={(e) =>
                          setEditDraft((d) =>
                            d ? { ...d, note: e.target.value } : d
                          )
                        }
                        rows={3}
                        maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                        className="mt-1 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => submitEdit()}
                        disabled={editBusy}
                        className="min-h-[44px] rounded-lg bg-[#0070ba] px-4 text-sm font-medium text-white disabled:opacity-50"
                      >
                        {editBusy ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => cancelEdit()}
                        disabled={editBusy}
                        className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
