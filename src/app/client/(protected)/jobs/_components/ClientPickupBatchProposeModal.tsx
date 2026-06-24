"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { postClientPickupRequestsBatch } from "@/lib/api/clientPickupRequests";
import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import { PickupScheduleTimeSelect } from "@/components/pickup/PickupScheduleTimeSelect";
import { CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH } from "@/constants/clientPickupRequest";
import {
  PICKUP_SCHEDULE_DATE_HINT,
  PICKUP_SCHEDULE_TIME_HINT,
} from "@/constants/pickupScheduleConstraints";
import {
  formatPickupBatchCreateItemError,
  isPickupBatchCreateConflict,
  parseClientPickupBatchCreateFailures,
} from "@/lib/pickup/pickupBatchError";
import { validatePickupScheduleFields } from "@/lib/pickup/pickupScheduleConstraints";
import type { ClientPickupBatchCreateFailureItem } from "@/types/clientPickupRequest";
import type { ClientPickupBatchJobSnapshot } from "./clientPickupBatchTypes";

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

export function ClientPickupBatchProposeModal({
  open,
  jobs,
  onClose,
  onSuccess,
  onListRefresh,
}: {
  open: boolean;
  jobs: ClientPickupBatchJobSnapshot[];
  onClose: () => void;
  onSuccess: (message: string) => void;
  onListRefresh: () => void;
}) {
  const [proposedDate, setProposedDate] = useState("");
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchFailures, setBatchFailures] = useState<
    ClientPickupBatchCreateFailureItem[] | null
  >(null);

  const jobNoByJobId = useMemo(() => {
    const map = new Map<number, string>();
    for (const job of jobs) {
      map.set(job.jobId, job.jobNo);
    }
    return map;
  }, [jobs]);

  useEffect(() => {
    if (!open) return;
    setProposedDate(todayDateInput());
    setTimeStart("");
    setTimeEnd("");
    setNote("");
    setError(null);
    setBatchFailures(null);
    setSubmitting(false);
  }, [open, jobs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, submitting]);

  if (!open || jobs.length === 0) return null;

  const scheduleError = validatePickupScheduleFields({
    date: proposedDate,
    timeStart,
    timeEnd,
    dateRequired: true,
  });
  const canSubmit =
    proposedDate.trim() !== "" &&
    scheduleError == null &&
    note.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;

    const validationError = validatePickupScheduleFields({
      date: proposedDate,
      timeStart,
      timeEnd,
      dateRequired: true,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);
    setBatchFailures(null);

    try {
      const body: Parameters<typeof postClientPickupRequestsBatch>[0] = {
        items: jobs.map((job) => ({ jobId: job.jobId })),
        proposedDate: proposedDate.trim(),
      };
      const ts = timeInputToLocalTime(timeStart);
      if (ts) body.proposedTimeStart = ts;
      const te = timeInputToLocalTime(timeEnd);
      if (te) body.proposedTimeEnd = te;
      const trimmedNote = note.trim();
      if (trimmedNote) body.note = trimmedNote;

      await postClientPickupRequestsBatch(body);
      onSuccess(
        `Pickup schedule proposed for ${jobs.length} job${jobs.length === 1 ? "" : "s"}.`
      );
      onClose();
    } catch (err) {
      if (isPickupBatchCreateConflict(err)) {
        const failed = parseClientPickupBatchCreateFailures(
          err instanceof ClientPortalApiError ? err.result : null
        );
        setBatchFailures(failed.length > 0 ? failed : null);
        setError(
          err instanceof ClientPortalApiError && err.message.trim()
            ? err.message
            : "Bulk proposal failed. Check the jobs below and try again."
        );
        onListRefresh();
        return;
      }
      setError(
        err instanceof ClientPortalApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Bulk proposal failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-pickup-batch-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        onClick={() => !submitting && onClose()}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2
              id="client-pickup-batch-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Batch pickup proposal
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {jobs.length} selected — same schedule for all; all succeed or none
              are applied.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-4 py-4">
          <div>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              Selected jobs
            </h3>
            <ul className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-700">
              {jobs.map((job) => (
                <li key={job.jobId}>
                  <span className="font-medium text-slate-900">{job.jobNo}</span>
                  <span className="text-slate-400"> · </span>
                  <span>{job.orderNo}</span>
                </li>
              ))}
            </ul>
          </div>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <p>{error}</p>
            </div>
          ) : null}

          {batchFailures && batchFailures.length > 0 ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
              <p className="font-medium">Failed jobs</p>
              <ul className="mt-2 space-y-1">
                {batchFailures.map((row) => (
                  <li key={`${row.jobId}-${row.code}`} className="text-xs">
                    <span className="font-medium">
                      {jobNoByJobId.get(row.jobId) ?? "Unknown job"}
                    </span>
                    <span className="text-red-800">
                      {" "}
                      — {formatPickupBatchCreateItemError(row.code)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="batch-proposed-date"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Proposed date <span className="text-red-600">*</span>
            </label>
            <input
              id="batch-proposed-date"
              type="date"
              required
              value={proposedDate}
              onChange={(e) => setProposedDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            />
            <p className="mt-1 text-xs text-slate-500">{PICKUP_SCHEDULE_DATE_HINT}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="batch-time-start"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Start time
              </label>
              <PickupScheduleTimeSelect
                id="batch-time-start"
                value={timeStart}
                onChange={setTimeStart}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              />
            </div>
            <div>
              <label
                htmlFor="batch-time-end"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                End time
              </label>
              <PickupScheduleTimeSelect
                id="batch-time-end"
                value={timeEnd}
                onChange={setTimeEnd}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">{PICKUP_SCHEDULE_TIME_HINT}</p>

          <div>
            <label
              htmlFor="batch-note"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Note{" "}
              <span className="text-slate-400">
                ({note.length}/{CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
              </span>
            </label>
            <textarea
              id="batch-note"
              rows={3}
              maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => !submitting && onClose()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit || submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : null}
              Submit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
