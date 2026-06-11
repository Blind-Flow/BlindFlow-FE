"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  postOfficePickupBatchSignaturePresign,
  postOfficePickupBatchSign,
} from "@/lib/api/officePickupBatch";
import { OfficeApiError } from "@/lib/api/office";
import { OFFICE_PICKUP_SIGNATURE_ERROR_CODES } from "@/constants/officePickupSignature";
import { formatOfficePickupSignatureError } from "@/lib/office/officePickupSignatureErrorMessage";
import { uploadBlobToPresignedPutUrlWithRetry } from "@/lib/office/pickupSignaturePresignUpload";
import {
  OfficeSignaturePad,
  type OfficeSignaturePadHandle,
} from "@/app/office/jobs/[jobId]/_components/OfficeSignaturePad";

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

function PickupJobList({ items }: { items: OfficePickupBatchHandoffItem[] }) {
  return (
    <ul className="list-inside list-disc space-y-0.5">
      {items.map((it) => (
        <li key={`${it.jobId}-${it.pickupId}`}>
          <span className="font-medium">
            {it.jobNo?.trim() || `Job #${it.jobId}`}
          </span>
          {" · Pickup "}
          <span className="tabular-nums">{it.pickupId}</span>
          {" · v"}
          <span className="tabular-nums">{it.expectedVersion}</span>
        </li>
      ))}
    </ul>
  );
}

export function OfficePickupBatchHandoffModal({
  open,
  onClose,
  step,
  items,
  onSuccess,
}: OfficePickupBatchHandoffModalProps) {
  const [giverName, setGiverName] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const giverPadRef = useRef<OfficeSignaturePadHandle>(null);
  const receiverPadRef = useRef<OfficeSignaturePadHandle>(null);
  const signatureBlobsRef = useRef<{ giver: Blob; receiver: Blob } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [phase, setPhase] = useState<HandoffPhase>("form");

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
  }, [open, step, items]);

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

  async function submitBatchHandoff() {
    setInlineError(null);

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

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-4 py-8">
      <div
        className="relative flex max-h-[min(90vh,900px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
        role="dialog"
        aria-labelledby="batch-handoff-modal-title"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="batch-handoff-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Batch pickup handoff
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
          <>
            {phase === "confirm" ? (
              <div
                className="rounded-lg border-2 border-[#0070ba]/25 bg-slate-50 px-4 py-5 text-sm text-slate-800 shadow-sm"
                aria-live="polite"
              >
                <p className="text-center text-xs font-semibold uppercase tracking-wide text-[#0070ba]">
                  Review before submitting
                </p>
                <p className="mt-4 text-xs font-medium text-slate-500">
                  Step {step} · {count} pickup{count === 1 ? "" : "s"}
                </p>
                <div className="mt-2 max-h-[min(40vh,280px)] overflow-y-auto rounded-md border border-slate-200/80 bg-white/70 px-3 py-2 text-xs text-slate-700">
                  <PickupJobList items={items} />
                </div>
                <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Giver</p>
                    <p className="font-medium text-slate-900">
                      {giverName.trim()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Receiver</p>
                    <p className="font-medium text-slate-900">
                      {receiverName.trim()}
                    </p>
                  </div>
                </div>
                <p className="mt-4 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
                  The drawn signatures apply to every pickup listed above and will
                  upload when you submit.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 max-h-32 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-700">
                  <PickupJobList items={items} />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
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
                      disabled={submitting}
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
                      disabled={submitting}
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
                disabled={submitting || phase === "confirm"}
              />
              <OfficeSignaturePad
                ref={receiverPadRef}
                label="Receiver signature"
                disabled={submitting || phase === "confirm"}
              />
            </div>
          </>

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
          {phase === "confirm" ? (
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
          {phase === "form" ? (
            <button
              type="button"
              onClick={goToConfirm}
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
          )}
        </div>
      </div>
    </div>
  );
}
