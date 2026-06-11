"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { getOfficePickupRequests } from "@/lib/api/officePickupRequests";
import { OfficeJobPickupPhoneConfirmForm } from "@/app/office/jobs/_components/pickup-schedule/OfficeJobPickupPhoneConfirmForm";

type Props = {
  jobId: number | null;
  jobNo?: string | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  /** 409·버전 충돌 시 목록 재조회 + 상단 피드백 등 */
  onOptimisticLockConflict?: () => void;
};

/**
 * POST /office/jobs/{jobId}/pickup-schedule/phone-confirm — modal wrapper (legacy entry points).
 */
export function OfficeJobPhonePickupConfirmModal({
  jobId,
  jobNo,
  open,
  onClose,
  onSuccess,
  onOptimisticLockConflict,
}: Props) {
  const [checking, setChecking] = useState(false);
  const [hasPendingProposed, setHasPendingProposed] = useState<boolean | null>(
    null
  );

  const checkPending = useCallback(() => {
    if (jobId == null || Number.isNaN(jobId)) return;
    setChecking(true);
    getOfficePickupRequests({
      jobId,
      status: "PROPOSED",
      page: 0,
      size: 1,
    })
      .then((res) => setHasPendingProposed(res.totalElements > 0))
      .catch(() => setHasPendingProposed(false))
      .finally(() => setChecking(false));
  }, [jobId]);

  useEffect(() => {
    if (!open || jobId == null) return;
    checkPending();
  }, [open, jobId, checkPending]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || jobId == null) return null;

  const jobLabel = jobNo?.trim() ? jobNo.trim() : `#${jobId}`;
  const phoneConfirmDisabled = checking || hasPendingProposed !== false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-pickup-queue-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h2
              id="phone-pickup-queue-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Phone confirm pickup
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Job {jobLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4">
          <OfficeJobPickupPhoneConfirmForm
            jobId={jobId}
            formIdPrefix="phone-queue-modal"
            disabled={phoneConfirmDisabled}
            disabledMessage={
              hasPendingProposed === true
                ? "Resolve pending client requests before confirming by phone."
                : null
            }
            showCancel
            onCancel={onClose}
            onSuccess={() => {
              onClose();
              checkPending();
              onSuccess?.();
            }}
            onOptimisticLockConflict={onOptimisticLockConflict}
          />
        </div>
      </div>
    </div>
  );
}
