"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { postOfficePickupRequestsReviewBatch } from "@/lib/api/officePickupRequests";
import { OfficeApiError } from "@/lib/api/office";
import { PickupScheduleTimeSelect } from "@/components/pickup/PickupScheduleTimeSelect";
import { CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH } from "@/constants/clientPickupRequest";
import {
  PICKUP_SCHEDULE_DATE_HINT,
  PICKUP_SCHEDULE_TIME_HINT,
} from "@/constants/pickupScheduleConstraints";
import {
  dedupeOfficePickupBatchReviewItems,
  formatPickupBatchReviewItemError,
  isPickupBatchReviewConflict,
  parseOfficePickupBatchReviewFailures,
} from "@/lib/pickup/pickupBatchError";
import {
  todayPickupScheduleDateInput,
  validatePickupScheduleFields,
} from "@/lib/pickup/pickupScheduleConstraints";
import type { OfficePickupBatchReviewFailureItem } from "@/types/officePickupRequest";
import {
  timeInputToHhmmss,
} from "./pickupScheduleOfficeFormUtils";
import type {
  OfficePickupBulkReviewAction,
  OfficePickupBulkReviewItemSnapshot,
} from "./officePickupBulkReviewTypes";

function formatProposedTimeRange(
  start: string | null,
  end: string | null
): string {
  const fmt = (s: string | null) => {
    if (s == null || s === "") return null;
    const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s.trim());
    if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
    return s;
  };
  const a = fmt(start);
  const b = fmt(end);
  if (a && b) return `${a}–${b}`;
  if (a) return a;
  if (b) return b;
  return "—";
}

const ACTION_OPTIONS: ReadonlyArray<{
  id: OfficePickupBulkReviewAction;
  label: string;
  description: string;
}> = [
  {
    id: "AS_PROPOSED",
    label: "Confirm as proposed",
    description: "Use each client's proposed date and time.",
  },
  {
    id: "CUSTOM",
    label: "Confirm with custom schedule",
    description: "Apply one confirmed date and time to all selected jobs.",
  },
  {
    id: "REJECT",
    label: "Reject",
    description: "Reject all selected proposals with a shared reason.",
  },
];

export function OfficePickupBulkReviewModal({
  open,
  items,
  onClose,
  onSuccess,
  onListRefresh,
}: {
  open: boolean;
  items: OfficePickupBulkReviewItemSnapshot[];
  onClose: () => void;
  onSuccess: (message: string) => void;
  /** 409 등 목록 갱신이 필요할 때 */
  onListRefresh: () => void;
}) {
  const [batchAction, setBatchAction] =
    useState<OfficePickupBulkReviewAction>("AS_PROPOSED");
  const [confirmedDate, setConfirmedDate] = useState("");
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");
  const [officeComment, setOfficeComment] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchFailures, setBatchFailures] = useState<
    OfficePickupBatchReviewFailureItem[] | null
  >(null);

  const jobNoByRequestId = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of items) {
      map.set(item.requestId, item.jobNo);
    }
    return map;
  }, [items]);

  useEffect(() => {
    if (!open) return;
    setBatchAction("AS_PROPOSED");
    setConfirmedDate(todayPickupScheduleDateInput());
    setTimeStart("");
    setTimeEnd("");
    setOfficeComment("");
    setRejectReason("");
    setError(null);
    setBatchFailures(null);
    setSubmitting(false);
  }, [open, items]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, submitting]);

  if (!open || items.length === 0) return null;

  const commentValid = officeComment.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH;
  const rejectReasonValid =
    rejectReason.length <= CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH;

  const customScheduleError =
    batchAction === "CUSTOM"
      ? validatePickupScheduleFields({
          date: confirmedDate,
          timeStart,
          timeEnd,
          dateRequired: true,
        })
      : null;

  const canSubmit =
    commentValid &&
    rejectReasonValid &&
    (batchAction === "AS_PROPOSED" ||
      batchAction === "REJECT" ||
      (batchAction === "CUSTOM" &&
        confirmedDate.trim() !== "" &&
        customScheduleError == null));

  function handleActionChange(next: OfficePickupBulkReviewAction) {
    setBatchAction(next);
    setConfirmedDate(todayPickupScheduleDateInput());
    setTimeStart("");
    setTimeEnd("");
    setOfficeComment("");
    setRejectReason("");
    setError(null);
    setBatchFailures(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;

    if (batchAction === "CUSTOM") {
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

    const apiItems = dedupeOfficePickupBatchReviewItems(
      items.map((item) => ({
        requestId: item.requestId,
        expectedVersion: item.expectedVersion,
      }))
    );

    const sharedComment = officeComment.trim()
      ? { officeComment: officeComment.trim() }
      : {};

    setSubmitting(true);
    setError(null);
    setBatchFailures(null);

    try {
      if (batchAction === "AS_PROPOSED") {
        await postOfficePickupRequestsReviewBatch({
          action: "CONFIRM",
          confirmMode: "AS_PROPOSED",
          items: apiItems,
          ...sharedComment,
        });
        onSuccess(
          `${apiItems.length} pickup proposal${apiItems.length === 1 ? "" : "s"} confirmed.`
        );
      } else if (batchAction === "CUSTOM") {
        const ts = timeInputToHhmmss(timeStart);
        const te = timeInputToHhmmss(timeEnd);
        await postOfficePickupRequestsReviewBatch({
          action: "CONFIRM",
          confirmMode: "CUSTOM",
          confirmedDate: confirmedDate.trim(),
          ...(ts ? { confirmedTimeStart: ts } : {}),
          ...(te ? { confirmedTimeEnd: te } : {}),
          items: apiItems,
          ...sharedComment,
        });
        onSuccess(
          `${apiItems.length} pickup proposal${apiItems.length === 1 ? "" : "s"} confirmed with the custom schedule.`
        );
      } else {
        await postOfficePickupRequestsReviewBatch({
          action: "REJECT",
          items: apiItems,
          ...(rejectReason.trim() ? { rejectReason: rejectReason.trim() } : {}),
          ...sharedComment,
        });
        onSuccess(
          `${apiItems.length} pickup proposal${apiItems.length === 1 ? "" : "s"} rejected.`
        );
      }
      onClose();
    } catch (err) {
      if (isPickupBatchReviewConflict(err)) {
        const failed = parseOfficePickupBatchReviewFailures(
          err instanceof OfficeApiError ? err.result : null
        );
        setBatchFailures(failed.length > 0 ? failed : null);
        setError(
          err instanceof OfficeApiError && err.message.trim()
            ? err.message
            : "Bulk review failed. Check the items below and try again."
        );
        onListRefresh();
        return;
      }
      setError(
        err instanceof OfficeApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Bulk review failed."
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
      aria-labelledby="pickup-bulk-review-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close dialog"
        onClick={() => !submitting && onClose()}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2
              id="pickup-bulk-review-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Bulk pickup review
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {items.length} selected — all succeed or none are applied.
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
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-600">Action</legend>
            {ACTION_OPTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`flex cursor-pointer gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                  batchAction === opt.id
                    ? "border-[#0070ba] bg-sky-50/80"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="bulk-review-action"
                  value={opt.id}
                  checked={batchAction === opt.id}
                  onChange={() => handleActionChange(opt.id)}
                  className="mt-1 h-4 w-4 border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900">
                    {opt.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {opt.description}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>

          <div>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              Selected jobs
            </h3>
            <div className="max-h-40 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-medium text-slate-600">Job No.</th>
                    <th className="px-3 py-2 font-medium text-slate-600">
                      Proposed
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.requestId}
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-900">
                        {item.jobNo}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        <div>{item.proposedDate}</div>
                        <div className="text-slate-500">
                          {formatProposedTimeRange(
                            item.proposedTimeStart,
                            item.proposedTimeEnd
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
                  <li key={`${row.requestId}-${row.code}`} className="text-xs">
                    <span className="font-medium">
                      {jobNoByRequestId.get(row.requestId) ?? "Unknown job"}
                    </span>
                    <span className="text-red-800">
                      {" "}
                      — {formatPickupBatchReviewItemError(row.code)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {batchAction === "CUSTOM" ? (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <div>
                <label
                  htmlFor="bulk-confirm-date"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Confirmed date <span className="text-red-600">*</span>
                </label>
                <input
                  id="bulk-confirm-date"
                  type="date"
                  required
                  value={confirmedDate}
                  onChange={(e) => setConfirmedDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
                <p className="mt-1 text-xs text-slate-500">
                  {PICKUP_SCHEDULE_DATE_HINT}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="bulk-confirm-time-start"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    Start time
                  </label>
                  <PickupScheduleTimeSelect
                    id="bulk-confirm-time-start"
                    value={timeStart}
                    onChange={setTimeStart}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bulk-confirm-time-end"
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    End time
                  </label>
                  <PickupScheduleTimeSelect
                    id="bulk-confirm-time-end"
                    value={timeEnd}
                    onChange={setTimeEnd}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">{PICKUP_SCHEDULE_TIME_HINT}</p>
            </div>
          ) : null}

          {batchAction === "REJECT" ? (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <div>
                <label
                  htmlFor="bulk-reject-reason"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Reject reason
                </label>
                <textarea
                  id="bulk-reject-reason"
                  rows={3}
                  maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
                <p className="mt-0.5 text-xs text-slate-400">
                  {rejectReason.length}/{CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                </p>
              </div>
            </div>
          ) : null}

          {batchAction !== "REJECT" ? (
            <div>
              <label
                htmlFor="bulk-office-comment"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Office comment{" "}
                <span className="text-slate-400">
                  ({officeComment.length}/{CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
                </span>
              </label>
              <textarea
                id="bulk-office-comment"
                rows={2}
                maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                value={officeComment}
                onChange={(e) => setOfficeComment(e.target.value)}
                className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="bulk-reject-office-comment"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Office comment (optional){" "}
                <span className="text-slate-400">
                  ({officeComment.length}/{CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH})
                </span>
              </label>
              <textarea
                id="bulk-reject-office-comment"
                rows={2}
                maxLength={CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH}
                value={officeComment}
                onChange={(e) => setOfficeComment(e.target.value)}
                className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              />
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
