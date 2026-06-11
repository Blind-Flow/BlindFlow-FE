"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Loader2,
  Printer,
  RefreshCw,
} from "lucide-react";
import {
  getOfficeJobPickupDetail,
  getOfficeJobPickups,
} from "@/lib/api/officeJobPickups";
import { isOfficeTerminalJobStatus } from "@/lib/office/officeTerminalJob";
import type { JobDetailResponse } from "@/types/job";
import type {
  OfficeJobPickupDetailResponse,
  OfficeJobPickupHandoffStepDetail,
  OfficeJobPickupRoundItem,
} from "@/types/officePickupSignature";
import { OfficeJobPickupReceiptPrint } from "./OfficeJobPickupReceiptPrint";

function formatDisplayDateTime(iso: string | null | undefined): string {
  if (iso == null || iso.trim() === "") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  });
}

function HandoffStepReadOnly({
  title,
  step,
}: {
  title: string;
  step: OfficeJobPickupHandoffStepDetail;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
        {title}
      </h4>
      <dl className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-slate-500">Giver</dt>
          <dd className="font-medium text-slate-900">
            {step.giverName?.trim() || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Receiver</dt>
          <dd className="font-medium text-slate-900">
            {step.receiverName?.trim() || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Signed at</dt>
          <dd className="text-slate-800">
            {formatDisplayDateTime(step.signedAt)}
          </dd>
        </div>
      </dl>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-xs text-slate-500">Giver signature</p>
          {step.giverSignatureDownloadUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={step.giverSignatureDownloadUrl}
              alt="Giver signature"
              className="max-h-32 w-full rounded border border-slate-200 bg-white object-contain"
            />
          ) : (
            <p className="text-sm text-slate-400">Not available</p>
          )}
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">Receiver signature</p>
          {step.receiverSignatureDownloadUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={step.receiverSignatureDownloadUrl}
              alt="Receiver signature"
              className="max-h-32 w-full rounded border border-slate-200 bg-white object-contain"
            />
          ) : (
            <p className="text-sm text-slate-400">Not available</p>
          )}
        </div>
      </div>
    </div>
  );
}

function pickupHasReceiptContent(detail: OfficeJobPickupDetailResponse): boolean {
  return detail.step1 != null || detail.step2 != null;
}

export type OfficeJobPickupsPanelProps = {
  job: JobDetailResponse;
  clientLabel: string | null;
};

export function OfficeJobPickupsPanel({
  job,
  clientLabel,
}: OfficeJobPickupsPanelProps) {
  const jobId = job.jobId;
  const isTerminal = isOfficeTerminalJobStatus(job.status);

  const [rounds, setRounds] = useState<OfficeJobPickupRoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expandedPickupId, setExpandedPickupId] = useState<number | null>(null);
  const [detailsByPickupId, setDetailsByPickupId] = useState<
    Record<number, OfficeJobPickupDetailResponse>
  >({});
  const [detailLoadingId, setDetailLoadingId] = useState<number | null>(null);
  const [detailErrors, setDetailErrors] = useState<Record<number, string>>({});
  const [printDetail, setPrintDetail] =
    useState<OfficeJobPickupDetailResponse | null>(null);
  const [printMounted, setPrintMounted] = useState(false);

  useEffect(() => {
    setPrintMounted(true);
  }, []);

  const loadRounds = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const list = await getOfficeJobPickups(jobId);
      setRounds(Array.isArray(list) ? list : []);
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : "Failed to load pickup rounds."
      );
      setRounds([]);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void loadRounds();
  }, [loadRounds]);

  const loadDetail = useCallback(
    async (
      pickupId: number,
      force = false
    ): Promise<OfficeJobPickupDetailResponse | null> => {
      if (!force && detailsByPickupId[pickupId]) {
        return detailsByPickupId[pickupId];
      }
      setDetailLoadingId(pickupId);
      setDetailErrors((prev) => {
        const next = { ...prev };
        delete next[pickupId];
        return next;
      });
      try {
        const detail = await getOfficeJobPickupDetail(jobId, pickupId);
        setDetailsByPickupId((prev) => ({ ...prev, [pickupId]: detail }));
        return detail;
      } catch (e) {
        setDetailErrors((prev) => ({
          ...prev,
          [pickupId]:
            e instanceof Error ? e.message : "Failed to load pickup detail.",
        }));
        return null;
      } finally {
        setDetailLoadingId((current) =>
          current === pickupId ? null : current
        );
      }
    },
    [detailsByPickupId, jobId]
  );

  const toggleRound = (pickupId: number) => {
    setExpandedPickupId((prev) => {
      const next = prev === pickupId ? null : pickupId;
      if (next != null) void loadDetail(next);
      return next;
    });
  };

  const handlePrint = async (pickupId: number) => {
    let detail = detailsByPickupId[pickupId];
    if (!detail) {
      detail = (await loadDetail(pickupId, true)) ?? undefined;
    }
    if (!detail || !pickupHasReceiptContent(detail)) return;
    setPrintDetail(detail);
  };

  useEffect(() => {
    if (!printDetail) return;
    const id = window.requestAnimationFrame(() => {
      window.print();
    });
    const onAfterPrint = () => setPrintDetail(null);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, [printDetail]);

  return (
    <>
      <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Pickup rounds
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {!isTerminal ? (
              <Link
                href="/office/pickups/queue"
                className="text-xs font-medium text-[#0070ba] hover:underline"
              >
                Signature queue
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void loadRounds()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              )}
              Refresh
            </button>
          </div>
        </div>

        {isTerminal ? (
          <p
            className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
            role="status"
          >
            This job is archived (shipped or cancelled). Pickup records and
            receipts are read-only.
          </p>
        ) : null}

        {loadError ? (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {loadError}
          </div>
        ) : null}

        {loading && rounds.length === 0 ? (
          <p className="text-sm text-slate-500">Loading pickup rounds…</p>
        ) : null}

        {!loading && rounds.length === 0 && !loadError ? (
          <p className="text-sm text-slate-500">No pickup rounds yet.</p>
        ) : null}

        {rounds.length > 0 ? (
          <ul className="space-y-2">
            {rounds.map((round) => {
              const expanded = expandedPickupId === round.pickupId;
              const detail = detailsByPickupId[round.pickupId];
              const detailError = detailErrors[round.pickupId];
              const detailLoading = detailLoadingId === round.pickupId;
              const canPrint =
                detail != null
                  ? pickupHasReceiptContent(detail)
                  : String(round.status).toUpperCase() === "COMPLETED";

              return (
                <li
                  key={round.pickupId}
                  className="overflow-hidden rounded-lg border-2 border-slate-200 bg-white"
                >
                  <div className="flex flex-wrap items-center gap-2 p-3">
                    <button
                      type="button"
                      onClick={() => toggleRound(round.pickupId)}
                      aria-expanded={expanded}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${expanded ? "rotate-180" : ""}`}
                        aria-hidden
                      />
                      <span className="font-medium text-slate-900">
                        Round {round.roundNo}
                      </span>
                      <span className="text-xs text-slate-500">
                        {round.pickupKind} · {round.pickupType}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {round.status}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                      <span>{formatDisplayDateTime(round.scheduledAt)}</span>
                      {canPrint ? (
                        <button
                          type="button"
                          onClick={() => void handlePrint(round.pickupId)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          title="Print receipt"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden />
                          Print
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {expanded ? (
                    <div className="border-t border-slate-200 bg-slate-50/50 px-3 py-3">
                      {detailLoading && !detail ? (
                        <p className="text-sm text-slate-500">
                          Loading handoff detail…
                        </p>
                      ) : null}
                      {detailError ? (
                        <div className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                          <p>{detailError}</p>
                          <button
                            type="button"
                            onClick={() => void loadDetail(round.pickupId, true)}
                            className="mt-1 text-xs font-medium underline"
                          >
                            Retry
                          </button>
                        </div>
                      ) : null}
                      {detail ? (
                        <div className="space-y-3">
                          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                            <div>
                              <dt className="text-xs text-slate-500">
                                Completed
                              </dt>
                              <dd>
                                {formatDisplayDateTime(detail.completedAt)}
                              </dd>
                            </div>
                          </dl>
                          {detail.step1 ? (
                            <HandoffStepReadOnly
                              title="Step 1 — Handoff"
                              step={detail.step1}
                            />
                          ) : (
                            <p className="text-sm text-slate-500">
                              Step 1 not completed.
                            </p>
                          )}
                          {detail.step2 ? (
                            <HandoffStepReadOnly
                              title="Step 2 — Delivery"
                              step={detail.step2}
                            />
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      {printMounted && printDetail
        ? createPortal(
            <OfficeJobPickupReceiptPrint
              job={job}
              clientLabel={clientLabel}
              detail={printDetail}
            />,
            document.body
          )
        : null}
    </>
  );
}
