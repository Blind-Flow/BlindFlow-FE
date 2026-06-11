"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { postOfficeJobPickupAdHoc } from "@/lib/api/officeJobPickups";
import { datetimeLocalToIsoLocal } from "@/lib/datetime/formatIsoLocal";
import { formatOfficePickupSignatureError } from "@/lib/office/officePickupSignatureErrorMessage";

type Props = {
  open: boolean;
  onClose: () => void;
  jobId: number;
  /** 라운드 생성 후 */
  onCreated?: () => void;
};

export function OfficePickupAdHocModal({
  open,
  onClose,
  jobId,
  onCreated,
}: Props) {
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setScheduledLocal("");
    setError(null);
    setSubmitting(false);
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    const raw = scheduledLocal.trim();
    const scheduledAt = datetimeLocalToIsoLocal(raw);
    if (!scheduledAt) {
      setError("Choose a date and time for the ad-hoc pickup.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await postOfficeJobPickupAdHoc(jobId, {
        scheduledAt,
      });
      onCreated?.();
      onClose();
    } catch (e) {
      setError(formatOfficePickupSignatureError(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div
        className="relative w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
        role="dialog"
        aria-labelledby="adhoc-pickup-title"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute right-3 top-3 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
        <h2
          id="adhoc-pickup-title"
          className="pr-10 text-base font-semibold text-slate-900"
        >
          Ad-hoc pickup round
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Creates an extra pickup round at the time below. Job status may stay
          unchanged.
        </p>
        <div className="mt-4">
          <label
            htmlFor="adhoc-modal-datetime"
            className="text-sm font-medium text-slate-700"
          >
            Scheduled at (Australia/Sydney)
          </label>
          <input
            id="adhoc-modal-datetime"
            type="datetime-local"
            value={scheduledLocal}
            onChange={(e) => setScheduledLocal(e.target.value)}
            disabled={submitting}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        {error ? (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : null}
            Create round
          </button>
        </div>
      </div>
    </div>
  );
}
