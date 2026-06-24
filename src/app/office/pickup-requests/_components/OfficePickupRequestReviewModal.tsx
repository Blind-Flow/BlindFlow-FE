"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { patchOfficePickupRequest } from "@/lib/api/officePickupRequests";
import {
  formatOfficePickupScheduleApiError,
  isOfficePickupScheduleOptimisticLockError,
} from "@/lib/office/officePickupScheduleRequestErrorMessage";
import { PickupScheduleTimeSelect } from "@/components/pickup/PickupScheduleTimeSelect";
import { CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH } from "@/constants/clientPickupRequest";
import {
  PICKUP_SCHEDULE_DATE_HINT,
  PICKUP_SCHEDULE_TIME_HINT,
} from "@/constants/pickupScheduleConstraints";
import {
  normalizePickupScheduleTimeInput,
  validatePickupScheduleFields,
} from "@/lib/pickup/pickupScheduleConstraints";
import type { OfficePickupScheduleRequestItemResponse } from "@/types/officePickupRequest";
import {
  hhmmssToTimeInput,
  timeInputToHhmmss,
} from "./pickupScheduleOfficeFormUtils";

type Action = "CONFIRM" | "REJECT";

export function OfficePickupRequestReviewModal({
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
  /** 409·버전 불일치 시 목록 재조회 + 상단 피드백 */
  onOptimisticLockConflict?: () => void;
}) {
  /** 모달을 연 시점의 version — 목록이 갱신돼도 PATCH에는 이 값만 사용 */
  const [versionSnapshot, setVersionSnapshot] = useState<number | null>(null);
  const [action, setAction] = useState<Action>("CONFIRM");
  const [confirmedDate, setConfirmedDate] = useState("");
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");
  const [officeComment, setOfficeComment] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectOfficeComment, setRejectOfficeComment] = useState("");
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
    setAction("CONFIRM");
    setConfirmedDate(row.proposedDate?.trim() ?? "");
    setTimeStart(
      normalizePickupScheduleTimeInput(hhmmssToTimeInput(row.proposedTimeStart))
    );
    setTimeEnd(
      normalizePickupScheduleTimeInput(hhmmssToTimeInput(row.proposedTimeEnd))
    );
    setOfficeComment("");
    setRejectReason("");
    setRejectOfficeComment("");
    setError(null);
  }, [open, row?.requestId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !row) return null;

  const confirmValid =
    confirmedDate.trim() !== "" &&
    officeComment.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH &&
    validatePickupScheduleFields({
      date: confirmedDate,
      timeStart,
      timeEnd,
      dateRequired: true,
    }) == null;

  const rejectValid =
    rejectReason.trim().length > 0 &&
    rejectReason.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH &&
    rejectOfficeComment.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH;

  const canSubmit =
    action === "CONFIRM"
      ? confirmValid
      : rejectValid;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    if (action === "CONFIRM") {
      const scheduleError = validatePickupScheduleFields({
        date: confirmedDate,
        timeStart,
        timeEnd,
        dateRequired: true,
      });
      if (scheduleError) {
        setError(scheduleError);
        return;
      }
    }
    const expectedVersion = versionSnapshot ?? row.version;
    setSubmitting(true);
    setError(null);
    try {
      if (action === "CONFIRM") {
        const ts = timeInputToHhmmss(timeStart);
        const te = timeInputToHhmmss(timeEnd);
        await patchOfficePickupRequest(row.requestId, {
          action: "CONFIRM",
          expectedVersion,
          confirmedDate: confirmedDate.trim(),
          ...(ts ? { confirmedTimeStart: ts } : {}),
          ...(te ? { confirmedTimeEnd: te } : {}),
          ...(officeComment.trim()
            ? { officeComment: officeComment.trim() }
            : {}),
        });
      } else {
        await patchOfficePickupRequest(row.requestId, {
          action: "REJECT",
          expectedVersion,
          rejectReason: rejectReason.trim(),
          ...(rejectOfficeComment.trim()
            ? { officeComment: rejectOfficeComment.trim() }
            : {}),
        });
      }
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
      aria-labelledby="pickup-review-modal-title"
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
              id="pickup-review-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Review pickup request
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
          <div className="flex gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setAction("CONFIRM")}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                action === "CONFIRM"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setAction("REJECT")}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                action === "REJECT"
                  ? "bg-rose-600 text-white"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              Reject
            </button>
          </div>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          {action === "CONFIRM" ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="confirm-date"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Confirmed date <span className="text-red-600">*</span>
                </label>
                <input
                  id="confirm-date"
                  type="date"
                  required
                  value={confirmedDate}
                  onChange={(e) => setConfirmedDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
                <p className="mt-1 text-xs text-slate-500">
                  {PICKUP_SCHEDULE_DATE_HINT}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="confirm-time-start"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    Start time
                  </label>
                  <PickupScheduleTimeSelect
                    id="confirm-time-start"
                    value={timeStart}
                    onChange={setTimeStart}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-time-end"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    End time
                  </label>
                  <PickupScheduleTimeSelect
                    id="confirm-time-end"
                    value={timeEnd}
                    onChange={setTimeEnd}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">{PICKUP_SCHEDULE_TIME_HINT}</p>
              <div>
                <label
                  htmlFor="confirm-office-comment"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Office comment{" "}
                  <span className="text-slate-400">
                    ({officeComment.length}/{CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
                  </span>
                </label>
                <textarea
                  id="confirm-office-comment"
                  rows={3}
                  maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                  value={officeComment}
                  onChange={(e) => setOfficeComment(e.target.value)}
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="reject-reason"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Reject reason <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  required
                  maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
                <p className="mt-0.5 text-xs text-slate-400">
                  {rejectReason.length}/{CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                </p>
              </div>
              <div>
                <label
                  htmlFor="reject-office-comment"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Office comment (optional)
                </label>
                <textarea
                  id="reject-office-comment"
                  rows={2}
                  maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                  value={rejectOfficeComment}
                  onChange={(e) => setRejectOfficeComment(e.target.value)}
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
              </div>
            </div>
          )}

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
