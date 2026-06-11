"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { patchOfficePickupRequestConfirmedSchedule } from "@/lib/api/officePickupRequests";
import {
  formatOfficePickupScheduleApiError,
  isOfficePickupScheduleOptimisticLockError,
} from "@/lib/office/officePickupScheduleRequestErrorMessage";
import { CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH } from "@/constants/clientPickupRequest";
import type {
  OfficePickupScheduleRequestConfirmedScheduleBody,
  OfficePickupScheduleRequestItemResponse,
} from "@/types/officePickupRequest";
import {
  hhmmssToTimeInput,
  timeInputToHhmmss,
} from "./pickupScheduleOfficeFormUtils";

type FormState = {
  confirmedDate: string;
  timeStart: string;
  timeEnd: string;
  officeComment: string;
};

function initialForm(row: OfficePickupScheduleRequestItemResponse): FormState {
  return {
    confirmedDate:
      (row.confirmedDate ?? row.proposedDate ?? "").trim(),
    timeStart: hhmmssToTimeInput(
      row.confirmedTimeStart ?? row.proposedTimeStart
    ),
    timeEnd: hhmmssToTimeInput(row.confirmedTimeEnd ?? row.proposedTimeEnd),
    officeComment: (row.officeComment ?? "").trim(),
  };
}

function serializeForm(f: FormState): string {
  return JSON.stringify({
    confirmedDate: f.confirmedDate.trim(),
    timeStart: f.timeStart.trim(),
    timeEnd: f.timeEnd.trim(),
    officeComment: f.officeComment.trim(),
  });
}

/** 서버 hasAtLeastOneChange — 확정일·시작·종료·코멘트 중 하나 이상 비어 있지 않음 */
function hasAtLeastOneField(form: FormState): boolean {
  return (
    form.confirmedDate.trim() !== "" ||
    form.timeStart.trim() !== "" ||
    form.timeEnd.trim() !== "" ||
    form.officeComment.trim() !== ""
  );
}

export function OfficePickupConfirmedScheduleModal({
  row,
  open,
  onClose,
  onSuccess,
  onOptimisticLockConflict,
}: {
  row: OfficePickupScheduleRequestItemResponse | null;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOptimisticLockConflict?: () => void;
}) {
  const [versionSnapshot, setVersionSnapshot] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>({
    confirmedDate: "",
    timeStart: "",
    timeEnd: "",
    officeComment: "",
  });
  const baselineRef = useRef<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !row) {
      setVersionSnapshot(null);
      return;
    }
    setVersionSnapshot(row.version);
  }, [open, row?.requestId]);

  useEffect(() => {
    if (!open || !row) return;
    const init = initialForm(row);
    setForm(init);
    baselineRef.current = serializeForm(init);
    setError(null);
  }, [open, row?.requestId]);

  const dirty = useMemo(() => {
    return serializeForm(form) !== baselineRef.current;
  }, [form]);

  const withinLimits =
    form.officeComment.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH;

  const canSubmit =
    dirty &&
    withinLimits &&
    hasAtLeastOneField(form);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !row) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    const ts = timeInputToHhmmss(form.timeStart);
    const te = timeInputToHhmmss(form.timeEnd);
    const body: OfficePickupScheduleRequestConfirmedScheduleBody = {
      expectedVersion: versionSnapshot ?? row.version,
    };
    const d = form.confirmedDate.trim();
    if (d) body.confirmedDate = d;
    if (ts) body.confirmedTimeStart = ts;
    if (te) body.confirmedTimeEnd = te;
    const oc = form.officeComment.trim();
    if (oc) body.officeComment = oc;

    const keys = Object.keys(body).filter((k) => k !== "expectedVersion");
    if (keys.length === 0) {
      setError("Add at least one of date, start time, end time, or comment.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await patchOfficePickupRequestConfirmedSchedule(row.requestId, body);
      onSuccess();
      onClose();
    } catch (err) {
      if (isOfficePickupScheduleOptimisticLockError(err)) {
        onOptimisticLockConflict?.();
      }
      setError(formatOfficePickupScheduleApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pickup-schedule-edit-title"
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
              id="pickup-schedule-edit-title"
              className="text-lg font-semibold text-slate-900"
            >
              Edit confirmed schedule
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{row.jobNo}</p>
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
          <p className="text-xs text-slate-600">
            Change at least one field. Clearing everything isn&apos;t allowed —
            use the job/workflow rules if you need to cancel.
          </p>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          {!dirty ? (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              No changes yet — adjust a field to enable Save.
            </p>
          ) : null}

          <div>
            <label
              htmlFor="sched-date"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Confirmed date
            </label>
            <input
              id="sched-date"
              type="date"
              value={form.confirmedDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, confirmedDate: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sched-ts"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Start time
              </label>
              <input
                id="sched-ts"
                type="time"
                value={form.timeStart}
                onChange={(e) =>
                  setForm((f) => ({ ...f, timeStart: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              />
            </div>
            <div>
              <label
                htmlFor="sched-te"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                End time
              </label>
              <input
                id="sched-te"
                type="time"
                value={form.timeEnd}
                onChange={(e) =>
                  setForm((f) => ({ ...f, timeEnd: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="sched-comment"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Office comment ({form.officeComment.length}/
              {CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
            </label>
            <textarea
              id="sched-comment"
              rows={3}
              maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
              value={form.officeComment}
              onChange={(e) =>
                setForm((f) => ({ ...f, officeComment: e.target.value }))
              }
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
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
