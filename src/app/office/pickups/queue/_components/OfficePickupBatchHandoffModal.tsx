"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  postOfficePickupBatchSignaturePresign,
  postOfficePickupBatchSign,
} from "@/lib/api/officePickupBatch";
import { getOfficeJobPickups } from "@/lib/api/officeJobPickups";
import { getJob } from "@/lib/api/jobs";
import { postOfficePickupHandoffDockets } from "@/lib/api/officePickupHandoffDockets";
import { OfficeApiError } from "@/lib/api/office";
import { OFFICE_PICKUP_SIGNATURE_ERROR_CODES } from "@/constants/officePickupSignature";
import { formatOfficePickupSignatureError } from "@/lib/office/officePickupSignatureErrorMessage";
import {
  isPickupRoundEligibleForHandoff,
  resolvePickupHandoffStep,
} from "@/lib/office/officePickupHandoffStep";
import { uploadBlobToPresignedPutUrlWithRetry } from "@/lib/office/pickupSignaturePresignUpload";
import type {
  OfficeJobPickupRoundItem,
  OfficePickupHandoffDocketRow,
} from "@/types/officePickupSignature";
import {
  OfficeSignaturePad,
  type OfficeSignaturePadHandle,
} from "@/app/office/jobs/[jobId]/_components/OfficeSignaturePad";
import { OfficePickupHandoffDocketContent } from "@/components/pickup/OfficePickupHandoffDocketContent";

const SIGNATURE_CONTENT_TYPE = "image/png";
const SIGNATURE_FILENAME = "pickup-signature.png";

type HandoffPhase = "form" | "confirm";

export type OfficePickupBatchHandoffItem = {
  jobId: number;
  pickupId: number;
  expectedVersion: number;
  jobNo?: string | null;
};

export type OfficePickupBatchHandoffModalProps = {
  open: boolean;
  onClose: () => void;
  step: number;
  items: OfficePickupBatchHandoffItem[];
  onSuccess?: () => void;
};

function verifyBatchHandoffEligibility(
  items: OfficePickupBatchHandoffItem[],
  step: number,
  roundsByJob: Map<number, OfficeJobPickupRoundItem[]>
): string | null {
  for (const it of items) {
    const label = it.jobNo?.trim() || `Job ${it.jobId}`;
    const rounds = roundsByJob.get(it.jobId) ?? [];
    const round = rounds.find((r) => r.pickupId === it.pickupId);
    if (!round) {
      return `${label}: Pickup was not found. Refresh the queue and try again.`;
    }
    if (!isPickupRoundEligibleForHandoff(round)) {
      return `${label}: This pickup is no longer awaiting a signature.`;
    }
    const resolvedStep = resolvePickupHandoffStep(round);
    if (resolvedStep !== step) {
      return `${label}: Signature step no longer matches this batch. Refresh the queue.`;
    }
  }
  return null;
}

export function OfficePickupBatchHandoffModal({
  open,
  onClose,
  step,
  items,
  onSuccess,
}: OfficePickupBatchHandoffModalProps) {
  const [docketRows, setDocketRows] = useState<OfficePickupHandoffDocketRow[]>(
    []
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);

  const [giverName, setGiverName] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const giverPadRef = useRef<OfficeSignaturePadHandle>(null);
  const receiverPadRef = useRef<OfficeSignaturePadHandle>(null);
  const signatureBlobsRef = useRef<{ giver: Blob; receiver: Blob } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [phase, setPhase] = useState<HandoffPhase>("form");

  const loadModalData = useCallback(async () => {
    setLoadError(null);
    setEligibilityError(null);
    setLoading(true);
    setDocketRows([]);
    try {
      const docketItems = items.map(({ jobId, pickupId }) => ({
        jobId,
        pickupId,
      }));
      const jobIds = [...new Set(items.map((it) => it.jobId))];

      const [docketResult, ...pickupsLists] = await Promise.all([
        postOfficePickupHandoffDockets({ items: docketItems }),
        ...jobIds.map((jobId) => getOfficeJobPickups(jobId)),
      ]);
      const jobDetails = await Promise.all(jobIds.map((jobId) => getJob(jobId)));
      const pickupTypeByJobId = new Map<number, string | null>(
        jobDetails.map((job) => [job.jobId, job.pickupType?.trim() || null])
      );

      const roundsByJob = new Map<number, OfficeJobPickupRoundItem[]>();
      jobIds.forEach((jobId, index) => {
        const list = pickupsLists[index];
        roundsByJob.set(jobId, Array.isArray(list) ? list : []);
      });

      const eligibilityMessage = verifyBatchHandoffEligibility(
        items,
        step,
        roundsByJob
      );
      setEligibilityError(eligibilityMessage);
      const normalizedDocketRows = Array.isArray(docketResult)
        ? docketResult.map((row) => ({
            ...row,
            pickupType:
              pickupTypeByJobId.get(row.jobId) ?? row.pickupType,
          }))
        : [];
      setDocketRows(normalizedDocketRows);
    } catch (e) {
      setLoadError(formatOfficePickupSignatureError(e));
      setDocketRows([]);
      setEligibilityError(null);
    } finally {
      setLoading(false);
    }
  }, [items, step]);

  useEffect(() => {
    if (!open) {
      setPhase("form");
      return;
    }
    setPhase("form");
    setGiverName("");
    setReceiverName("");
    setInlineError(null);
    signatureBlobsRef.current = null;
    giverPadRef.current?.clear();
    receiverPadRef.current?.clear();
    void loadModalData();
  }, [open, step, items, loadModalData]);

  const docketReady = docketRows.length > 0 && loadError == null;
  const canSign =
    docketReady && eligibilityError == null && !loading;

  const validateForConfirm = (): boolean => {
    setInlineError(null);

    const giver = giverName.trim();
    const receiver = receiverName.trim();
    if (!giver || !receiver) {
      setInlineError("Enter both giver and receiver names.");
      return false;
    }
    if (giverPadRef.current?.isEmpty() || receiverPadRef.current?.isEmpty()) {
      setInlineError(
        "Both signatures are required. Draw in each pad or clear and retry."
      );
      return false;
    }

    return true;
  };

  const goToConfirm = async () => {
    if (!canSign || !validateForConfirm()) return;
    const giverBlob = await giverPadRef.current?.toPngBlob();
    const receiverBlob = await receiverPadRef.current?.toPngBlob();
    if (!giverBlob || !receiverBlob) {
      setInlineError("Could not read signature images. Try again.");
      return;
    }
    signatureBlobsRef.current = { giver: giverBlob, receiver: receiverBlob };
    setPhase("confirm");
  };

  async function submitBatchHandoff() {
    setInlineError(null);

    if (!canSign) {
      setInlineError(
        eligibilityError ??
          loadError ??
          "Docket data is not ready. Close and try again."
      );
      setPhase("form");
      return;
    }

    const giver = giverName.trim();
    const receiver = receiverName.trim();
    if (!giver || !receiver) {
      setInlineError("Enter both giver and receiver names.");
      setPhase("form");
      return;
    }
    if (giverPadRef.current?.isEmpty() || receiverPadRef.current?.isEmpty()) {
      setInlineError(
        "Both signatures are required. Draw in each pad or clear and retry."
      );
      setPhase("form");
      return;
    }

    const giverBlob =
      signatureBlobsRef.current?.giver ??
      (await giverPadRef.current?.toPngBlob());
    const receiverBlob =
      signatureBlobsRef.current?.receiver ??
      (await receiverPadRef.current?.toPngBlob());
    if (!giverBlob || !receiverBlob) {
      setInlineError("Could not read signature images. Try again.");
      return;
    }

    setSubmitting(true);
    try {
      const giverPresign = await postOfficePickupBatchSignaturePresign({
        step,
        role: "GIVER",
        originalFilename: SIGNATURE_FILENAME,
        contentType: SIGNATURE_CONTENT_TYPE,
      });
      await uploadBlobToPresignedPutUrlWithRetry(
        giverPresign.uploadUrl,
        giverBlob,
        SIGNATURE_CONTENT_TYPE
      );

      const receiverPresign = await postOfficePickupBatchSignaturePresign({
        step,
        role: "RECEIVER",
        originalFilename: SIGNATURE_FILENAME,
        contentType: SIGNATURE_CONTENT_TYPE,
      });
      await uploadBlobToPresignedPutUrlWithRetry(
        receiverPresign.uploadUrl,
        receiverBlob,
        SIGNATURE_CONTENT_TYPE
      );

      await postOfficePickupBatchSign({
        step,
        giverName: giver,
        receiverName: receiver,
        giverSignatureObjectKey: giverPresign.objectKey,
        receiverSignatureObjectKey: receiverPresign.objectKey,
        items: items.map((it) => ({
          jobId: it.jobId,
          pickupId: it.pickupId,
          expectedVersion: it.expectedVersion,
        })),
      });

      giverPadRef.current?.clear();
      receiverPadRef.current?.clear();
      signatureBlobsRef.current = null;
      setPhase("form");
      onSuccess?.();
      onClose();
    } catch (e) {
      if (
        e instanceof OfficeApiError &&
        e.code === OFFICE_PICKUP_SIGNATURE_ERROR_CODES.ATTACHMENT_NOT_UPLOADED
      ) {
        setInlineError(
          "Upload did not complete on the server. Try signing again."
        );
        return;
      }
      setInlineError(
        `${formatOfficePickupSignatureError(e)} If nothing was saved, refresh the queue and try again.`
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  const count = items.length;
  const modalWidthClass =
    count > 1 ? "max-w-5xl" : "max-w-2xl";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-4 py-8">
      <div
        className={`relative flex max-h-[min(90vh,900px)] w-full ${modalWidthClass} flex-col overflow-hidden rounded-xl bg-white shadow-xl`}
        role="dialog"
        aria-labelledby="pickup-docket-batch-modal-title"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="pickup-docket-batch-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Pickup/Delivery Docket
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {count} pickup{count === 1 ? "" : "s"} · Step {step}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loadError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {loadError}
            </p>
          ) : loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
              Loading docket…
            </div>
          ) : !docketReady ? (
            <p className="text-sm text-red-700">
              Docket data could not be loaded. Close and try again.
            </p>
          ) : (
            <>
              <OfficePickupHandoffDocketContent rows={docketRows} />

              {eligibilityError ? (
                <p className="mt-4 text-sm text-amber-800">{eligibilityError}</p>
              ) : (
                <>
                  {phase === "confirm" ? (
                    <div
                      className="mt-4 rounded-lg border-2 border-[#0070ba]/25 bg-slate-50 px-4 py-5 text-sm text-slate-800 shadow-sm"
                      aria-live="polite"
                    >
                      <p className="text-center text-xs font-semibold uppercase tracking-wide text-[#0070ba]">
                        Review before submitting
                      </p>
                      <p className="mt-4 text-xs font-medium text-slate-500">
                        Step {step} · {count} pickup{count === 1 ? "" : "s"}
                      </p>
                      <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            Giver
                          </p>
                          <p className="font-medium text-slate-900">
                            {giverName.trim()}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            Receiver
                          </p>
                          <p className="font-medium text-slate-900">
                            {receiverName.trim()}
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
                        The drawn signatures apply to every pickup in the docket
                        above and will upload when you submit.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="batch-modal-giver-name"
                          className="text-xs font-medium text-slate-600"
                        >
                          Giver name
                        </label>
                        <input
                          id="batch-modal-giver-name"
                          value={giverName}
                          onChange={(e) => setGiverName(e.target.value)}
                          disabled={!canSign}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          autoComplete="name"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="batch-modal-receiver-name"
                          className="text-xs font-medium text-slate-600"
                        >
                          Receiver name
                        </label>
                        <input
                          id="batch-modal-receiver-name"
                          value={receiverName}
                          onChange={(e) => setReceiverName(e.target.value)}
                          disabled={!canSign}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          autoComplete="name"
                        />
                      </div>
                    </div>
                  )}

                  <div
                    className={
                      phase === "confirm"
                        ? "pointer-events-none fixed left-[100vw] top-0 z-0 grid w-full max-w-2xl gap-4 py-4 sm:grid-cols-2"
                        : "mt-4 grid gap-4 sm:grid-cols-2"
                    }
                    aria-hidden={phase === "confirm"}
                  >
                    <OfficeSignaturePad
                      ref={giverPadRef}
                      label="Giver signature"
                      disabled={!canSign || phase === "confirm"}
                    />
                    <OfficeSignaturePad
                      ref={receiverPadRef}
                      label="Receiver signature"
                      disabled={!canSign || phase === "confirm"}
                    />
                  </div>
                </>
              )}
            </>
          )}

          {inlineError ? (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {inlineError}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          {canSign && phase === "confirm" ? (
            <button
              type="button"
              onClick={() => {
                setInlineError(null);
                signatureBlobsRef.current = null;
                setPhase("form");
              }}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Back to edit
            </button>
          ) : null}
          {canSign ? (
            phase === "form" ? (
              <button
                type="button"
                onClick={() => void goToConfirm()}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
              >
                Review batch handoff
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitBatchHandoff()}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : null}
                {submitting ? "Submitting…" : "Submit batch handoff"}
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
