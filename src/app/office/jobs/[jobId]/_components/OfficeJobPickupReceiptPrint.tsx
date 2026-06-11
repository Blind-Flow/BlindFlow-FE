"use client";

import type {
  JobDetailResponse,
} from "@/types/job";
import type {
  OfficeJobPickupDetailResponse,
  OfficeJobPickupHandoffStepDetail,
} from "@/types/officePickupSignature";

function formatReceiptDateTime(iso: string | null | undefined): string {
  if (iso == null || iso.trim() === "") return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  });
}

function ReceiptStepBlock({
  title,
  step,
}: {
  title: string;
  step: OfficeJobPickupHandoffStepDetail;
}) {
  return (
    <div className="mb-6 break-inside-avoid">
      <h3 className="mb-2 border-b border-slate-300 pb-1 text-sm font-semibold text-slate-900">
        {title}
      </h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <div>
          <dt className="text-slate-500">Giver</dt>
          <dd className="font-medium text-slate-900">
            {step.giverName?.trim() || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Receiver</dt>
          <dd className="font-medium text-slate-900">
            {step.receiverName?.trim() || "—"}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-slate-500">Signed at</dt>
          <dd>{formatReceiptDateTime(step.signedAt)}</dd>
        </div>
      </dl>
      <div className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <p className="mb-1 text-xs text-slate-500">Giver signature</p>
          {step.giverSignatureDownloadUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={step.giverSignatureDownloadUrl}
              alt="Giver signature"
              className="max-h-28 w-full border border-slate-200 object-contain"
            />
          ) : (
            <p className="text-sm text-slate-400">—</p>
          )}
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">Receiver signature</p>
          {step.receiverSignatureDownloadUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={step.receiverSignatureDownloadUrl}
              alt="Receiver signature"
              className="max-h-28 w-full border border-slate-200 object-contain"
            />
          ) : (
            <p className="text-sm text-slate-400">—</p>
          )}
        </div>
      </div>
    </div>
  );
}

export type OfficeJobPickupReceiptPrintProps = {
  job: JobDetailResponse;
  clientLabel: string | null;
  detail: OfficeJobPickupDetailResponse;
};

/** Browser print 전용 영수증 (@media print — globals.css) */
export function OfficeJobPickupReceiptPrint({
  job,
  clientLabel,
  detail,
}: OfficeJobPickupReceiptPrintProps) {
  const hasStep1 = detail.step1 != null;
  const hasStep2 = detail.step2 != null;

  return (
    <div
      id="office-job-pickup-receipt-root"
      className="office-job-pickup-receipt-print hidden bg-white p-8 text-slate-900"
      aria-hidden
    >
      <header className="mb-6 border-b-2 border-slate-800 pb-4">
        <p className="text-xs font-medium uppercase tracking-widest text-slate-500">
          Pickup handoff receipt
        </p>
        <h1 className="mt-1 text-xl font-bold">
          {job.jobNo?.trim() || `Job #${job.jobId}`}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Order {job.orderNo?.trim() || "—"} ·{" "}
          {clientLabel ?? `#${job.clientId}`}
        </p>
      </header>

      <section className="mb-6 text-sm">
        <h2 className="mb-2 font-semibold">Pickup round</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <div>
            <dt className="text-slate-500">Round</dt>
            <dd>{detail.roundNo}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Kind</dt>
            <dd>{detail.pickupKind}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Type</dt>
            <dd>{detail.pickupType}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd>{detail.status}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Scheduled</dt>
            <dd>{formatReceiptDateTime(detail.scheduledAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Completed</dt>
            <dd>{formatReceiptDateTime(detail.completedAt)}</dd>
          </div>
        </dl>
      </section>

      {hasStep1 && detail.step1 ? (
        <ReceiptStepBlock title="Step 1 — Handoff" step={detail.step1} />
      ) : null}
      {hasStep2 && detail.step2 ? (
        <ReceiptStepBlock title="Step 2 — Delivery" step={detail.step2} />
      ) : null}

      {!hasStep1 && !hasStep2 ? (
        <p className="text-sm text-slate-500">No completed handoff steps.</p>
      ) : null}

      <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">
        Printed {formatReceiptDateTime(new Date().toISOString())}
      </footer>
    </div>
  );
}
