"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  getOfficeJobPickups,
  postOfficeJobPickupSignaturePresignUpload,
  postOfficeJobPickupSign,
} from "@/lib/api/officeJobPickups";
import { getJob } from "@/lib/api/jobs";
import { postOfficePickupHandoffDockets } from "@/lib/api/officePickupHandoffDockets";
import { OfficeApiError } from "@/lib/api/office";
import { OFFICE_PICKUP_SIGNATURE_ERROR_CODES } from "@/constants/officePickupSignature";
import {
  formatOfficePickupSignatureError,
  isOfficePickupSignatureVersionConflictError,
} from "@/lib/office/officePickupSignatureErrorMessage";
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

export type OfficePickupHandoffModalProps = {
  open: boolean;
  onClose: () => void;
  jobId: number;
  pickupId: number;
  jobNo?: string | null;
  /** 큐 행의 pickupType (표시용; 확정은 서버 라운드 기준) */
  pickupTypeHint?: string | null;
  onSuccess?: () => void;
};

export function OfficePickupHandoffModal({
  open,
  onClose,
  jobId,
  pickupId,
  jobNo,
  pickupTypeHint,
  onSuccess,
}: OfficePickupHandoffModalProps) {
  const [rounds, setRounds] = useState<OfficeJobPickupRoundItem[]>([]);
  const [docketRows, setDocketRows] = useState<OfficePickupHandoffDocketRow[]>(
    []
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [giverName, setGiverName] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const giverPadRef = useRef<OfficeSignaturePadHandle>(null);
  const receiverPadRef = useRef<OfficeSignaturePadHandle>(null);
  const signatureBlobsRef = useRef<{ giver: Blob; receiver: Blob } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [phase, setPhase] = useState<HandoffPhase>("form");

  const loadModalData = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    setDocketRows([]);
    setRounds([]);
    try {
      const [docketResult, pickupsList, jobDetail] = await Promise.all([
        postOfficePickupHandoffDockets({
          items: [{ jobId, pickupId }],
        }),
        getOfficeJobPickups(jobId),
        getJob(jobId),
      ]);
      const latestPickupType = jobDetail.pickupType?.trim() || null;
      const normalizedDocketRows = Array.isArray(docketResult)
        ? docketResult.map((row) => ({
            ...row,
            pickupType: latestPickupType ?? row.pickupType,
          }))
        : [];
      setDocketRows(normalizedDocketRows);
      setRounds(Array.isArray(pickupsList) ? pickupsList : []);
    } catch (e) {
      setLoadError(formatOfficePickupSignatureError(e));
      setDocketRows([]);
      setRounds([]);
    } finally {
      setLoading(false);
    }
  }, [jobId, pickupId]);

  useEffect(() => {
    if (!open) {
      setPhase("form");
      return;
    }
    setPhase("form");
    setGiverName("");
    setReceiverName("");
    setInlineError(null);
    setSuccessMessage(null);
    signatureBlobsRef.current = null;
    void loadModalData();
  }, [open, pickupId, jobId, loadModalData]);

  const selectedRound = useMemo(
    () => rounds.find((r) => r.pickupId === pickupId) ?? null,
    [rounds, pickupId]
  );

  const currentStep = selectedRound
    ? resolvePickupHandoffStep(selectedRound)
    : null;

  const eligible =
    selectedRound != null && isPickupRoundEligibleForHandoff(selectedRound);

  const docketReady = docketRows.length > 0 && loadError == null;
  const canSign =
    docketReady && eligible && currentStep != null && !loading;

  useEffect(() => {
    if (!eligible || currentStep == null) {
      setPhase("form");
    }
  }, [eligible, currentStep]);

  const validateForConfirm = (): boolean => {
    setInlineError(null);
    setSuccessMessage(null);

    if (!selectedRound || currentStep == null || !eligible) {
      setInlineError(
        "This pickup is not awaiting a signature step. Refresh and try again."
      );
      return false;
    }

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
    if (!validateForConfirm()) return;
    const giverBlob = await giverPadRef.current?.toPngBlob();
    const receiverBlob = await receiverPadRef.current?.toPngBlob();
    if (!giverBlob || !receiverBlob) {
      setInlineError("Could not read signature images. Try again.");
      return;
    }
    signatureBlobsRef.current = { giver: giverBlob, receiver: receiverBlob };
    setPhase("confirm");
  };

  const submitHandoff = async () => {
    setInlineError(null);
    setSuccessMessage(null);

    if (!selectedRound || currentStep == null || !eligible) {
      setInlineError(
        "This pickup is not awaiting a signature step. Refresh and try again."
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
      const giverPresign = await postOfficeJobPickupSignaturePresignUpload(
        jobId,
        selectedRound.pickupId,
        {
          step: currentStep,
          role: "GIVER",
          originalFilename: SIGNATURE_FILENAME,
          contentType: SIGNATURE_CONTENT_TYPE,
        }
      );
      await uploadBlobToPresignedPutUrlWithRetry(
        giverPresign.uploadUrl,
        giverBlob,
        SIGNATURE_CONTENT_TYPE
      );

      const receiverPresign = await postOfficeJobPickupSignaturePresignUpload(
        jobId,
        selectedRound.pickupId,
        {
          step: currentStep,
          role: "RECEIVER",
          originalFilename: SIGNATURE_FILENAME,
          contentType: SIGNATURE_CONTENT_TYPE,
        }
      );
      await uploadBlobToPresignedPutUrlWithRetry(
        receiverPresign.uploadUrl,
        receiverBlob,
        SIGNATURE_CONTENT_TYPE
      );

      const result = await postOfficeJobPickupSign(jobId, {
        pickupId: selectedRound.pickupId,
        step: currentStep,
        giverName: giver,
        receiverName: receiver,
        giverSignatureObjectKey: giverPresign.objectKey,
        receiverSignatureObjectKey: receiverPresign.objectKey,
        expectedVersion: selectedRound.version,
      });

      if (result.nextStepRequired === 2) {
        setSuccessMessage(
          "Step 1 recorded. Refresh the queue when ready for step 2."
        );
      } else {
        setSuccessMessage(
          result.completedPickup
            ? "Pickup handoff completed."
            : "Handoff step saved."
        );
      }

      giverPadRef.current?.clear();
      receiverPadRef.current?.clear();
      signatureBlobsRef.current = null;
      setPhase("form");
      await loadModalData();
      onSuccess?.();

      if (result.nextStepRequired !== 2 && result.completedPickup) {
        onClose();
      }
    } catch (e) {
      if (isOfficePickupSignatureVersionConflictError(e)) {
        setInlineError(formatOfficePickupSignatureError(e));
        await loadModalData();
        return;
      }
      if (
        e instanceof OfficeApiError &&
        e.code === OFFICE_PICKUP_SIGNATURE_ERROR_CODES.ATTACHMENT_NOT_UPLOADED
      ) {
        setInlineError(
          "Upload did not complete on the server. Refresh rounds and try again."
        );
        return;
      }
      setInlineError(formatOfficePickupSignatureError(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const titleJob = jobNo?.trim() ? jobNo : `Job #${jobId}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8">
      <div
        className="relative flex max-h-[min(90vh,900px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
        role="dialog"
        aria-labelledby="pickup-docket-modal-title"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="pickup-docket-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Pickup/Delivery Docket
            </h2>
            <p className="mt-1 truncate text-sm text-slate-600">{titleJob}</p>
            {pickupTypeHint?.trim() && !docketReady ? (
              <p className="mt-1 text-xs text-slate-500">
                {pickupTypeHint.trim()}
              </p>
            ) : null}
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

              {!selectedRound ? (
                <p className="mt-4 text-sm text-amber-800">
                  This pickup round was not found. It may have been removed —
                  close and refresh the queue.
                </p>
              ) : !eligible || currentStep == null ? (
                <p className="mt-4 text-sm text-amber-800">
                  This row is no longer awaiting a signature (
                  {selectedRound.status}). Refresh the queue or pick another
                  item.
                </p>
              ) : (
                <>
              {phase === "confirm" ? (
                <div
                  className="rounded-lg border-2 border-[#0070ba]/25 bg-slate-50 px-4 py-5 text-sm text-slate-800 shadow-sm"
                  aria-live="polite"
                >
                  <p className="text-center text-xs font-semibold uppercase tracking-wide text-[#0070ba]">
                    Review before submitting
                  </p>
                  <dl className="mt-4 space-y-3">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Job</dt>
                      <dd className="font-medium text-slate-900">{titleJob}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Pickup
                      </dt>
                      <dd className="text-slate-900">
                        Round{" "}
                        <span className="font-semibold tabular-nums">
                          {selectedRound.roundNo}
                        </span>
                        {" · "}
                        {selectedRound.pickupKind}
                        {" · "}
                        <span className="font-medium">Step {currentStep}</span>
                      </dd>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Giver
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {giverName.trim()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Receiver
                        </dt>
                        <dd className="font-medium text-slate-900">
                          {receiverName.trim()}
                        </dd>
                      </div>
                    </div>
                  </dl>
                  <p className="mt-4 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
                    Your drawn signatures will upload when you submit.
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-4 text-sm text-slate-700">
                    Round{" "}
                    <span className="font-semibold">{selectedRound.roundNo}</span>
                    {" · "}
                    {selectedRound.pickupKind}
                    {" · "}
                    <span className="font-medium">Step {currentStep}</span>
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="modal-giver-name"
                        className="text-xs font-medium text-slate-600"
                      >
                        Giver name
                      </label>
                      <input
                        id="modal-giver-name"
                        value={giverName}
                        onChange={(e) => setGiverName(e.target.value)}
                        disabled={!canSign}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        autoComplete="name"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="modal-receiver-name"
                        className="text-xs font-medium text-slate-600"
                      >
                        Receiver name
                      </label>
                      <input
                        id="modal-receiver-name"
                        value={receiverName}
                        onChange={(e) => setReceiverName(e.target.value)}
                        disabled={!canSign}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        autoComplete="name"
                      />
                    </div>
                  </div>
                </>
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

          {successMessage ? (
            <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              {successMessage}
            </p>
          ) : null}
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
            Close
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
                Review handoff
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submitHandoff()}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : null}
                {submitting ? "Submitting…" : "Submit handoff"}
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
