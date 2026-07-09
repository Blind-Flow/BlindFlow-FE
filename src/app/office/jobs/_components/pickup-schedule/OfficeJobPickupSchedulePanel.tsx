"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { OfficePickupRequestReviewModal } from "@/app/office/pickup-requests/_components/OfficePickupRequestReviewModal";
import { OfficePickupConfirmedScheduleModal } from "@/app/office/pickup-requests/_components/OfficePickupConfirmedScheduleModal";
import { formatOfficePickupScheduleRequestStatus } from "@/constants/officePickupScheduleRequest";
import {
  formatOfficePickupProposedTimeRange,
  formatOfficePickupRequestIsoDate,
  trimOfficePickupRequestNote,
} from "@/lib/office/formatOfficePickupRequestDisplay";
import type { OfficePickupScheduleRequestItemResponse } from "@/types/officePickupRequest";
import { OfficeJobPickupPhoneConfirmForm } from "./OfficeJobPickupPhoneConfirmForm";
import { useOfficeJobPickupRequests } from "./useOfficeJobPickupRequests";

export type OfficeJobPickupSchedulePanelJob = {
  jobId: number;
  jobNo: string;
  clientName?: string | null;
};

export type OfficeJobPickupSchedulePanelProps = {
  job: OfficeJobPickupSchedulePanelJob;
  onClose: () => void;
  onMutation: (options?: { jobLeftQueue?: boolean }) => void;
  initialPickupRequestId?: number | null;
  onInitialRequestHandled?: () => void;
  /** Master office — CONFIRM/REJECT, phone-confirm, edit schedule */
  canMutatePickupSchedule?: boolean;
};

function statusBadgeClass(status: string): string {
  switch (status) {
    case "PROPOSED":
      return "bg-amber-100 text-amber-900";
    case "OFFICE_CONFIRMED":
      return "bg-emerald-100 text-emerald-900";
    case "OFFICE_REJECTED":
      return "bg-rose-100 text-rose-900";
    case "CANCELLED":
      return "bg-slate-200 text-slate-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function RequestCard({
  row,
  onReview,
  onEditSchedule,
}: {
  row: OfficePickupScheduleRequestItemResponse;
  onReview?: () => void;
  onEditSchedule?: () => void;
}) {
  const statusLabel = formatOfficePickupScheduleRequestStatus(row.status);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-900">
            {row.proposedDate}
            <span className="ml-1.5 font-normal text-slate-600">
              {formatOfficePickupProposedTimeRange(
                row.proposedTimeStart,
                row.proposedTimeEnd
              )}
            </span>
          </p>
        </div>
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(row.status)}`}
        >
          {statusLabel}
        </span>
      </div>
      {row.note?.trim() ? (
        <p
          className="mt-2 text-xs text-slate-600"
          title={row.note.trim()}
        >
          {trimOfficePickupRequestNote(row.note, 200)}
        </p>
      ) : null}
      <p className="mt-2 text-[11px] text-slate-400">
        Updated {formatOfficePickupRequestIsoDate(row.updatedAt)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {row.status === "PROPOSED" && onReview ? (
          <button
            type="button"
            onClick={onReview}
            className="rounded-md border border-[#0070ba] bg-white px-2.5 py-1 text-xs font-medium text-[#0070ba] hover:bg-slate-50"
          >
            Review
          </button>
        ) : null}
        {row.status === "OFFICE_CONFIRMED" && onEditSchedule ? (
          <button
            type="button"
            onClick={onEditSchedule}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            Edit schedule
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function OfficeJobPickupSchedulePanel({
  job,
  onClose,
  onMutation,
  initialPickupRequestId,
  onInitialRequestHandled,
  canMutatePickupSchedule = false,
}: OfficeJobPickupSchedulePanelProps) {
  const {
    proposed,
    history,
    hasPendingProposed,
    loading,
    error,
    reload,
  } = useOfficeJobPickupRequests(job.jobId);

  const [reviewRow, setReviewRow] =
    useState<OfficePickupScheduleRequestItemResponse | null>(null);
  const [scheduleRow, setScheduleRow] =
    useState<OfficePickupScheduleRequestItemResponse | null>(null);
  const initialRequestHandledRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialPickupRequestId == null) return;
    if (loading) return;
    if (initialRequestHandledRef.current === initialPickupRequestId) return;

    const row = [...proposed, ...history].find(
      (r) => r.requestId === initialPickupRequestId
    );
    if (!row) return;

    initialRequestHandledRef.current = initialPickupRequestId;
    onInitialRequestHandled?.();

    if (row.status === "PROPOSED" && canMutatePickupSchedule) {
      setReviewRow(row);
    } else if (row.status === "OFFICE_CONFIRMED" && canMutatePickupSchedule) {
      setScheduleRow(row);
    }
  }, [
    initialPickupRequestId,
    loading,
    proposed,
    history,
    onInitialRequestHandled,
    canMutatePickupSchedule,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && reviewRow == null && scheduleRow == null) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, reviewRow, scheduleRow]);

  const clientLabel = job.clientName?.trim() || `Client #${job.jobId}`;
  const jobLabel = job.jobNo?.trim() || `#${job.jobId}`;

  function handlePanelMutation(options?: { jobLeftQueue?: boolean }) {
    reload();
    onMutation(options);
  }

  return (
    <>
      <div className="fixed inset-0 z-40 flex justify-end lg:static lg:z-auto lg:inset-auto">
        <button
          type="button"
          className="absolute inset-0 bg-black/30 lg:hidden"
          aria-label="Close pickup panel"
          onClick={onClose}
        />
        <aside
          className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl lg:h-auto lg:max-h-[calc(100vh-8rem)] lg:w-[420px] lg:max-w-none lg:shrink-0 lg:rounded-xl lg:border lg:shadow-sm"
          aria-label={`Pickup schedule for job ${jobLabel}`}
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Schedule pickup
              </h2>
              <p className="mt-0.5 truncate text-sm text-slate-700">
                {jobLabel} · {clientLabel}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => reload()}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Refresh pickup requests"
                disabled={loading}
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4">
            {loading && proposed.length === 0 && history.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                Loading pickup requests…
              </div>
            ) : null}

            {error ? (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </div>
            ) : null}

            <section className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Client requests
                {proposed.length > 0 ? (
                  <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                    {proposed.length}
                  </span>
                ) : null}
              </h3>
              {proposed.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-3 py-4 text-sm text-slate-500">
                  No pending client proposals for this job.
                </p>
              ) : (
                <div className="space-y-2">
                  {proposed.map((row) => (
                    <RequestCard
                      key={row.requestId}
                      row={row}
                      onReview={
                        canMutatePickupSchedule
                          ? () => setReviewRow(row)
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}
            </section>

            {!hasPendingProposed && canMutatePickupSchedule ? (
              <section className="mt-6 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Phone confirmation
                </h3>
                <OfficeJobPickupPhoneConfirmForm
                  jobId={job.jobId}
                  formIdPrefix={`pickup-panel-${job.jobId}`}
                  disabled={loading}
                  onSuccess={() => {
                    handlePanelMutation({ jobLeftQueue: true });
                  }}
                  onOptimisticLockConflict={() => {
                    handlePanelMutation();
                  }}
                />
              </section>
            ) : null}

            <section className="mt-6 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                History
              </h3>
              {history.length === 0 ? (
                <p className="text-sm text-slate-500">No prior pickup requests.</p>
              ) : (
                <div className="space-y-2">
                  {history.map((row) => (
                    <RequestCard
                      key={row.requestId}
                      row={row}
                      onEditSchedule={
                        canMutatePickupSchedule
                          ? () => setScheduleRow(row)
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="border-t border-slate-200 px-4 py-3">
            <Link
              href={`/office/jobs/${job.jobId}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Open job detail
            </Link>
          </div>
        </aside>
      </div>

      {canMutatePickupSchedule ? (
        <>
          <OfficePickupRequestReviewModal
            row={reviewRow}
            open={reviewRow != null}
            onClose={() => setReviewRow(null)}
            onSuccess={() => {
              handlePanelMutation({ jobLeftQueue: true });
            }}
            onOptimisticLockConflict={() => {
              handlePanelMutation();
            }}
          />

          <OfficePickupConfirmedScheduleModal
            row={scheduleRow}
            open={scheduleRow != null}
            onClose={() => setScheduleRow(null)}
            onSuccess={() => {
              handlePanelMutation();
            }}
            onOptimisticLockConflict={() => {
              handlePanelMutation();
            }}
          />
        </>
      ) : null}
    </>
  );
}
