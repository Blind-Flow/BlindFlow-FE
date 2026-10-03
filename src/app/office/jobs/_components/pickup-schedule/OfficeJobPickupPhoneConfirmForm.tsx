"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { postOfficeJobPickupSchedulePhoneConfirm } from "@/lib/api/officePickupRequests";
import {
  formatOfficePickupScheduleApiError,
  isOfficePickupScheduleOptimisticLockError,
} from "@/lib/office/officePickupScheduleRequestErrorMessage";
import { CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH } from "@/constants/clientPickupRequest";
import { timeInputToHhmmss } from "@/app/office/pickup-requests/_components/pickupScheduleOfficeFormUtils";
import { todayPickupScheduleDateInput } from "@/lib/pickup/pickupScheduleConstraints";

export type OfficeJobPickupPhoneConfirmFormProps = {
  jobId: number;
  formIdPrefix?: string;
  disabled?: boolean;
  disabledMessage?: string | null;
  showCancel?: boolean;
  onCancel?: () => void;
  onSuccess?: () => void;
  onOptimisticLockConflict?: () => void;
};

export function OfficeJobPickupPhoneConfirmForm({
  jobId,
  formIdPrefix = "pickup-phone",
  disabled = false,
  disabledMessage = null,
  showCancel = false,
  onCancel,
  onSuccess,
  onOptimisticLockConflict,
}: OfficeJobPickupPhoneConfirmFormProps) {
  const [confirmedDate, setConfirmedDate] = useState("");
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");
  const [officeComment, setOfficeComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmedDate(todayPickupScheduleDateInput());
    setTimeStart("");
    setTimeEnd("");
    setOfficeComment("");
    setError(null);
  }, [jobId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled || submitting) return;

    const d = confirmedDate.trim();
    if (!d) {
      setError("Confirmed date is required.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const ts = timeInputToHhmmss(timeStart);
      const te = timeInputToHhmmss(timeEnd);
      await postOfficeJobPickupSchedulePhoneConfirm(jobId, {
        confirmedDate: d,
        ...(ts ? { confirmedTimeStart: ts } : {}),
        ...(te ? { confirmedTimeEnd: te } : {}),
        ...(officeComment.trim()
          ? { officeComment: officeComment.trim() }
          : {}),
      });
      onSuccess?.();
    } catch (err) {
      if (isOfficePickupScheduleOptimisticLockError(err)) {
        onOptimisticLockConflict?.();
      }
      setError(formatOfficePickupScheduleApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const submitDisabled = disabled || submitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {disabled && disabledMessage ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {disabledMessage}
        </p>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div>
        <label
          htmlFor={`${formIdPrefix}-confirm-date`}
          className="mb-1 block text-xs font-medium text-slate-600"
        >
          Confirmed date <span className="text-red-600">*</span>
        </label>
        <input
          id={`${formIdPrefix}-confirm-date`}
          type="date"
          required
          disabled={submitDisabled}
          value={confirmedDate}
          onChange={(e) => setConfirmedDate(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={`${formIdPrefix}-time-start`}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Start time
          </label>
          <input
            id={`${formIdPrefix}-time-start`}
            type="time"
            disabled={submitDisabled}
            value={timeStart}
            onChange={(e) => setTimeStart(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
          />
        </div>
        <div>
          <label
            htmlFor={`${formIdPrefix}-time-end`}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            End time
          </label>
          <input
            id={`${formIdPrefix}-time-end`}
            type="time"
            disabled={submitDisabled}
            value={timeEnd}
            onChange={(e) => setTimeEnd(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${formIdPrefix}-office-comment`}
          className="mb-1 block text-xs font-medium text-slate-600"
        >
          Office comment ({officeComment.length}/
          {CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
        </label>
        <textarea
          id={`${formIdPrefix}-office-comment`}
          rows={3}
          maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
          disabled={submitDisabled}
          value={officeComment}
          onChange={(e) => setOfficeComment(e.target.value)}
          className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] disabled:bg-slate-50"
        />
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
        {showCancel ? (
          <button
            type="button"
            onClick={() => !submitting && onCancel?.()}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            disabled={submitting}
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={submitDisabled}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : null}
          Confirm schedule
        </button>
      </div>
    </form>
  );
}
