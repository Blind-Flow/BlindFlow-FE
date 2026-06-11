"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, FileText } from "lucide-react";
import {
  CLIENT_JOB_PHASE_LABEL,
  type ClientJobPhase,
} from "@/constants/clientJobPhase";
import {
  parseClientJobNavContext,
  resolveClientJobBackHref,
} from "@/lib/client/clientJobBackHref";
import {
  getClientJob,
  getClientJobInvoiceDocuments,
  getClientJobProductionSteps,
  postClientJobInvoiceDocumentPresign,
} from "@/lib/api/clientJobs";
import {
  ClientPortalApiError,
  isClientPortalForbiddenError,
} from "@/lib/api/clientFetcher";
import type {
  ClientJobDetail,
  ClientJobInvoiceDocumentsResult,
  ClientJobProductionStepsResponse,
} from "@/types/clientJob";
import { ClientJobProductionProgressBar } from "../../_components/ClientJobProductionProgress";
import { ClientPickupRequestsSection } from "./ClientPickupRequestsSection";
import { ClientJobProductionStepsPanel } from "./ClientJobProductionStepsPanel";

function formatDateLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  const d = iso.slice(0, 10);
  return d.length === 10 ? d : iso;
}

function formatDateTimeLabel(iso: string | null | undefined): string {
  if (iso == null || iso === "") return "—";
  return iso.replace("T", " ").replace(/\.\d{3}Z?$/, "").slice(0, 19);
}

/** "09:00:00" → "09:00" */
function formatTimeShort(hms: string | null | undefined): string {
  if (hms == null || hms === "") return "—";
  const parts = hms.split(":");
  if (parts.length >= 2) return `${parts[0]}:${parts[1]}`;
  return hms;
}

function jobLoadMessage(error: unknown): string {
  if (isClientPortalForbiddenError(error)) {
    return "You don't have access to this job.";
  }
  if (error instanceof ClientPortalApiError && error.httpStatus === 404) {
    return "Job not found.";
  }
  if (error instanceof ClientPortalApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Could not load job details.";
}

const CLIENT_JOB_PICKUP_PROPOSAL_PHASES = new Set<ClientJobPhase>([
  "invoiced",
  "pickup_scheduled",
  "in_transit",
]);

function showsClientPickupProposals(phase: ClientJobPhase): boolean {
  return CLIENT_JOB_PICKUP_PROPOSAL_PHASES.has(phase);
}

function DetailNavRow({ backHref }: { backHref: string }) {
  return (
    <Link
      href={backHref}
      className="inline-flex min-h-[44px] items-center text-sm font-medium text-[#0070ba]"
    >
      ← Back
    </Link>
  );
}

export function ClientJobDetailView({ jobId }: { jobId: number }) {
  const searchParams = useSearchParams();
  const navContext = parseClientJobNavContext(searchParams);
  const [job, setJob] = useState<ClientJobDetail | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [loadingJob, setLoadingJob] = useState(true);

  const [invoiceData, setInvoiceData] =
    useState<ClientJobInvoiceDocumentsResult | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  const [productionSteps, setProductionSteps] =
    useState<ClientJobProductionStepsResponse | null>(null);
  const [productionStepsError, setProductionStepsError] = useState<
    string | null
  >(null);
  const [loadingProductionSteps, setLoadingProductionSteps] = useState(false);

  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [presignError, setPresignError] = useState<string | null>(null);

  const loadJobAndInvoices = useCallback(async () => {
    setJob(null);
    setJobError(null);
    setInvoiceData(null);
    setInvoiceError(null);
    setProductionSteps(null);
    setProductionStepsError(null);
    setPresignError(null);
    setLoadingJob(true);

    try {
      const j = await getClientJob(jobId);
      setJob(j);
    } catch (e) {
      setJobError(jobLoadMessage(e));
      setLoadingJob(false);
      return;
    }
    setLoadingJob(false);

    setLoadingInvoices(true);
    setLoadingProductionSteps(true);

    const [invSettled, stepsSettled] = await Promise.allSettled([
      getClientJobInvoiceDocuments(jobId),
      getClientJobProductionSteps(jobId),
    ]);

    if (invSettled.status === "fulfilled") {
      setInvoiceData(invSettled.value);
      setInvoiceError(null);
    } else {
      setInvoiceData(null);
      const e = invSettled.reason;
      setInvoiceError(
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not load invoices."
      );
    }

    if (stepsSettled.status === "fulfilled") {
      setProductionSteps(stepsSettled.value);
      setProductionStepsError(null);
    } else {
      setProductionSteps(null);
      const e = stepsSettled.reason;
      setProductionStepsError(
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not load production steps."
      );
    }

    setLoadingInvoices(false);
    setLoadingProductionSteps(false);
  }, [jobId]);

  useEffect(() => {
    loadJobAndInvoices();
  }, [loadJobAndInvoices]);

  const reloadProductionStepsOnly = useCallback(async () => {
    setProductionStepsError(null);
    setLoadingProductionSteps(true);
    try {
      const steps = await getClientJobProductionSteps(jobId);
      setProductionSteps(steps);
    } catch (e) {
      setProductionSteps(null);
      setProductionStepsError(
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not load production steps."
      );
    } finally {
      setLoadingProductionSteps(false);
    }
  }, [jobId]);

  const reloadInvoicesOnly = useCallback(async () => {
    setInvoiceError(null);
    setPresignError(null);
    setLoadingInvoices(true);
    try {
      const inv = await getClientJobInvoiceDocuments(jobId);
      setInvoiceData(inv);
    } catch (e) {
      setInvoiceError(
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not load invoices."
      );
    } finally {
      setLoadingInvoices(false);
    }
  }, [jobId]);

  const handleDownload = async (invoiceDocumentId: number) => {
    setPresignError(null);
    setDownloadingId(invoiceDocumentId);
    try {
      const { downloadUrl } = await postClientJobInvoiceDocumentPresign(
        jobId,
        invoiceDocumentId
      );
      window.location.assign(downloadUrl);
    } catch (e) {
      const msg =
        e instanceof ClientPortalApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not get download link.";
      setPresignError(msg);
    } finally {
      setDownloadingId(null);
    }
  };

  const backHref = resolveClientJobBackHref({
    from: navContext.from,
    tab: navContext.tab,
    keyword: navContext.keyword,
    phase: navContext.phase,
    clientPhase: job?.clientPhase,
  });
  if (loadingJob && !jobError) {
    return (
      <div className="mx-auto min-h-dvh min-h-screen max-w-lg bg-slate-50 px-4 py-6">
        <div className="mb-4 h-11 animate-pulse rounded-lg bg-slate-200" />
        <div className="mb-4 h-16 animate-pulse rounded-lg bg-slate-200" />
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-xl bg-white shadow-sm ring-1 ring-slate-100" />
          <div className="h-36 animate-pulse rounded-xl bg-white shadow-sm ring-1 ring-slate-100" />
        </div>
      </div>
    );
  }

  if (jobError) {
    return (
      <div className="mx-auto min-h-dvh min-h-screen max-w-lg bg-slate-50 px-4 py-8">
        <div className="mb-6">
          <DetailNavRow backHref={backHref} />
        </div>
        <div
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900"
          role="alert"
        >
          <p>{jobError}</p>
          <button
            type="button"
            onClick={() => loadJobAndInvoices()}
            className="mt-3 min-h-[44px] rounded-lg bg-red-100 px-4 text-sm font-medium text-red-950"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!job) return null;

  const phaseLabel =
    CLIENT_JOB_PHASE_LABEL[job.clientPhase] ?? job.clientPhase;
  const pickup = job.confirmedPickup;
  const showPickupProposals = showsClientPickupProposals(job.clientPhase);
  const hasPickupType =
    job.pickupType != null && job.pickupType.trim() !== "";
  const showStep1SignedAt =
    job.step1SignedAt != null && job.step1SignedAt !== "";
  const showShippedAt =
    job.clientPhase === "shipped" &&
    job.shippedAt != null &&
    job.shippedAt !== "";
  const hasInvoices =
    invoiceData != null && invoiceData.documents.length > 0;
  const showInvoicesSection = hasInvoices || invoiceError != null;

  return (
    <div className="mx-auto min-h-dvh min-h-screen max-w-lg bg-slate-50 px-4 py-6">
      <header className="mb-4">
        <DetailNavRow backHref={backHref} />
        <div className="mt-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {job.jobNo}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">{job.orderNo}</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
            {phaseLabel}
          </span>
        </div>
      </header>

      {showInvoicesSection ? (
        <section
          className="mb-4 rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm ring-1 ring-slate-100"
          aria-labelledby="invoice-heading"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2
              id="invoice-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Invoices
            </h2>
            {invoiceData != null ? (
              <button
                type="button"
                onClick={() => reloadInvoicesOnly()}
                disabled={loadingInvoices}
                className="min-h-[36px] shrink-0 rounded-lg px-2 text-xs font-medium text-[#0070ba] hover:underline disabled:opacity-50"
              >
                Refresh
              </button>
            ) : null}
          </div>

          {invoiceError ? (
            <div
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-950"
              role="alert"
            >
              <p>{invoiceError}</p>
              <button
                type="button"
                onClick={() => reloadInvoicesOnly()}
                className="mt-2 min-h-[40px] rounded-lg bg-amber-100 px-3 text-sm font-medium"
              >
                Retry
              </button>
            </div>
          ) : null}

          {presignError ? (
            <p className="mt-2 text-sm text-red-600" role="alert">
              {presignError}
            </p>
          ) : null}

          {hasInvoices ? (
            <ul className="divide-y divide-slate-100">
              {invoiceData!.documents.map((doc) => {
                const busy = downloadingId === doc.invoiceDocumentId;
                return (
                  <li key={doc.invoiceDocumentId}>
                    <div className="flex items-center gap-2 py-2">
                      <FileText
                        className="h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden
                      />
                      <p
                        className="min-w-0 flex-1 truncate text-sm text-slate-900"
                        title={doc.fileName}
                      >
                        {doc.fileName}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDownload(doc.invoiceDocumentId)}
                        disabled={busy}
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-50"
                        aria-busy={busy}
                        aria-label={
                          busy
                            ? `Preparing download for ${doc.fileName}`
                            : `Download ${doc.fileName}`
                        }
                      >
                        <Download
                          className="h-4 w-4 shrink-0 text-[#0070ba]"
                          aria-hidden
                        />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>
      ) : null}

      <section
        className="rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm ring-1 ring-slate-100"
        aria-labelledby="job-summary-heading"
      >
        <h2
          id="job-summary-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Order detail
        </h2>
        <dl className="mt-2 space-y-2 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="shrink-0 text-xs font-medium text-slate-500">
              Ordered
            </dt>
            <dd className="text-right text-slate-900">
              {formatDateTimeLabel(job.orderAt)}
            </dd>
          </div>
          {showStep1SignedAt ? (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-xs font-medium text-slate-500">
                Step 1 handoff
              </dt>
              <dd className="text-right text-slate-900">
                {formatDateTimeLabel(job.step1SignedAt)}
              </dd>
            </div>
          ) : null}
          {showShippedAt ? (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-xs font-medium text-slate-500">
                Shipped
              </dt>
              <dd className="text-right text-slate-900">
                {formatDateTimeLabel(job.shippedAt)}
              </dd>
            </div>
          ) : null}
          {hasPickupType ? (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-xs font-medium text-slate-500">
                Pickup type
              </dt>
              <dd className="text-right text-slate-900">{job.pickupType}</dd>
            </div>
          ) : null}
          <div className="pt-1">
            <ClientJobProductionProgressBar
              compact
              percent={job.productionProgressPercent ?? 0}
            />
          </div>
        </dl>
      </section>

      <ClientJobProductionStepsPanel
        loading={loadingProductionSteps}
        error={productionStepsError}
        data={productionSteps}
        onRetry={reloadProductionStepsOnly}
      />

      {pickup != null ? (
        <section
          className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm ring-1 ring-slate-100"
          aria-labelledby="pickup-heading"
        >
          <h2
            id="pickup-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Pickup & schedule
          </h2>
          <dl className="mt-2 space-y-2 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-xs font-medium text-slate-500">
                Date
              </dt>
              <dd className="text-right text-slate-900">
                {formatDateLabel(pickup.confirmedDate)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-xs font-medium text-slate-500">
                Time
              </dt>
              <dd className="text-right text-slate-900">
                {formatTimeShort(pickup.confirmedTimeStart)} –{" "}
                {formatTimeShort(pickup.confirmedTimeEnd)}
              </dd>
            </div>
            {pickup.scheduledAt != null && pickup.scheduledAt !== "" ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-xs font-medium text-slate-500">
                  Scheduled at
                </dt>
                <dd className="text-right text-slate-900">
                  {formatDateTimeLabel(pickup.scheduledAt)}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : null}

      {showPickupProposals ? (
        <ClientPickupRequestsSection
          jobId={jobId}
          clientPhase={job.clientPhase}
        />
      ) : null}
    </div>
  );
}
