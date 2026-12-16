/** Job detail (read-only). Editing: /office/jobs/[jobId]/edit */
"use client";

import {
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  AlertCircle,
  Maximize2,
  Pencil,
  RefreshCw,
  Loader2,
  Scissors,
} from "lucide-react";
import {
  getJob,
  getJobSteps,
  getJobFiles,
  getJobInvoiceDocuments,
  presignJobFileDownload,
  presignJobInvoiceDocumentDownload,
} from "@/lib/api/jobs";
import { getClient } from "@/lib/api/clients";
import { ClientNotesPin } from "@/app/office/clients/_components/ClientNotesPin";
import { getCategoryList } from "@/lib/api/categories";
import { getOfficeCuttingPlan } from "@/lib/api/cuttingPlan";
import { isCuttingPlanNotFound } from "@/lib/office/cuttingPlanErrors";
import type {
  JobDetailResponse,
  StepDetailDto,
  JobStepsSectionDto,
  JobFileAttachment,
  JobInvoiceDocumentItem,
} from "@/types/job";
import type { CategoryResponse } from "@/types/category";
import JobHistoryTablePanel from "../history/_components/JobHistoryTablePanel";
import {
  OrderInfoGroupList,
  OrderInfoSubsection,
} from "@/app/office/_components/OrderInfoSubsection";
import {
  StepsTimeline,
  JobStepsSectionTabBar,
} from "./_components/jobDetailShared";
import { JobFilesPanel } from "./_components/JobFilesPanel";
import { OfficeJobItemsFullscreenModal } from "./_components/OfficeJobItemsFullscreenModal";
import { OfficeSectionItemsWithVersions } from "./_components/OfficeSectionItemsWithVersions";
import { formatOfficeJobPriorityLabel } from "@/constants/job";
import { ORDER_INFO_READONLY_BOX_CLASS } from "@/app/office/_components/orderInfoAppearance";
import { formatAud } from "@/lib/office/jobAmount";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";
import { useFabricCuttingSections } from "@/hooks/useFabricCuttingSections";
import { useOfficeJobsListHref } from "@/hooks/useOfficeJobsListHref";
import { consumeJobCuttingPlanFlashMessage } from "@/lib/cuttingPlan/autoCalculateCuttingPlansAfterSave";
import { CuttingPlanTabPanel } from "./_components/CuttingPlanTabPanel";
import { CuttingPlanSectionSummaryModal } from "@/components/cutting-plan/CuttingPlanSectionSummaryModal";
import { JobIssuesPanel } from "@/app/office/issues/_components/JobIssuesPanel";
import { OfficeJobPickupsPanel } from "./_components/OfficeJobPickupsPanel";
import { isOfficeTerminalJobStatus } from "@/lib/office/officeTerminalJob";
import { BayNotesPin } from "@/components/bayAssignment/BayNotesPin";
import { JobBaySummaryDisplay } from "@/components/bayAssignment/JobBayAssignmentNotesSection";
import { isOfficeJobHidden } from "@/lib/office/officeJobDelete";
import { OfficeJobHiddenBanner } from "@/app/office/jobs/_components/OfficeJobHiddenBanner";
import {
  officeJobDetailHref,
  officeJobEditHref,
  parseOfficeJobNavContext,
  resolveOfficeJobBackHref,
  resolveOfficeJobBackLabel,
} from "@/lib/office/officeJobBackHref";
import { formatOrderDateDisplay } from "@/lib/office/orderAtField";

type JobDetailView =
  | "section"
  | "steps"
  | "history"
  | "cutting-plan"
  | "issues"
  | "pickups";

function formatDisplayDateTime(iso: string | null): string {
  if (!iso?.trim()) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  });
}

export default function JobDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const navContext = parseOfficeJobNavContext(searchParams);
  const jobsListHref = useOfficeJobsListHref();
  const jobId =
    typeof params.jobId === "string" ? parseInt(params.jobId, 10) : NaN;

  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jobClient, setJobClient] = useState<{
    code: string;
    name: string;
    remarks: string | null;
  } | null>(null);
  const [categoryList, setCategoryList] = useState<CategoryResponse[]>([]);
  const [detailView, setDetailView] = useState<JobDetailView>("section");
  const [jobStepsSections, setJobStepsSections] = useState<JobStepsSectionDto[] | null>(null);
  const [stepsLoading, setStepsLoading] = useState(false);
  const [stepsError, setStepsError] = useState<string | null>(null);
  const [stepsSectionTabId, setStepsSectionTabId] = useState<number | null>(null);
  const [attachments, setAttachments] = useState<JobFileAttachment[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<number | null>(
    null
  );
  const [invoiceDocuments, setInvoiceDocuments] = useState<JobInvoiceDocumentItem[]>([]);
  const [loadingInvoiceDocuments, setLoadingInvoiceDocuments] = useState(false);
  const [downloadingInvoiceDocumentId, setDownloadingInvoiceDocumentId] = useState<
    number | null
  >(null);

  const [cuttingPlanSummaryOpen, setCuttingPlanSummaryOpen] = useState(false);
  const [itemsFullscreenOpen, setItemsFullscreenOpen] = useState(false);
  const [cuttingPlanSummarySection, setCuttingPlanSummarySection] = useState<{
    sectionId: number;
    sectionName?: string;
    sectionItems: { itemId: number }[];
  } | null>(null);
  const [cuttingPlanExistenceBySectionId, setCuttingPlanExistenceBySectionId] =
    useState<Record<number, boolean>>({});
  const [cuttingPlanExistenceChecked, setCuttingPlanExistenceChecked] =
    useState(false);
  const [cuttingPlanFlashMessage, setCuttingPlanFlashMessage] = useState<
    string | null
  >(null);
  /** Referenced jobs: 표시용 jobNo (href는 jobId 유지) */
  const [referencedJobLinks, setReferencedJobLinks] = useState<
    { jobId: number; jobNo: string }[]
  >([]);
  const { workstations } = useWorkstationOptions({ includeInactive: true });
  const {
    cuttingSections,
    hasCuttingSections,
    templatesLoading: cuttingTemplatesLoading,
  } = useFabricCuttingSections(job?.sections);
  const workstationNameById = useMemo(() => {
    const m = new Map<number, string>();
    workstations.forEach((w) => {
      m.set(w.workstationId, w.name);
    });
    return m;
  }, [workstations]);

  const loadJobSteps = useCallback(() => {
    if (Number.isNaN(jobId)) return;
    setStepsLoading(true);
    setStepsError(null);
    getJobSteps(jobId)
      .then((res) => {
        setJobStepsSections(res.sections);
      })
      .catch((err) => {
        setJobStepsSections(null);
        setStepsError(
          err instanceof Error ? err.message : "Failed to load job steps."
        );
      })
      .finally(() => setStepsLoading(false));
  }, [jobId]);

  useEffect(() => {
    setJobStepsSections(null);
    setStepsError(null);
    setStepsSectionTabId(null);
  }, [jobId]);

  useEffect(() => {
    if (!jobStepsSections?.length) {
      setStepsSectionTabId(null);
      return;
    }
    setStepsSectionTabId((prev) =>
      prev != null && jobStepsSections.some((s) => s.sectionId === prev)
        ? prev
        : jobStepsSections[0].sectionId
    );
  }, [jobStepsSections]);

  useEffect(() => {
    if (detailView !== "steps" || !job || Number.isNaN(jobId)) return;
    loadJobSteps();
  }, [detailView, job, jobId, loadJobSteps]);

  useEffect(() => {
    setCuttingPlanExistenceBySectionId({});
    setCuttingPlanExistenceChecked(false);
    setCuttingPlanSummaryOpen(false);
    setCuttingPlanSummarySection(null);
    setItemsFullscreenOpen(false);
  }, [jobId]);

  useEffect(() => {
    if (detailView !== "section") return;
    if (!job || Number.isNaN(jobId)) return;
    if (!hasCuttingSections) return;
    if (cuttingPlanExistenceChecked) return;
    if (!cuttingSections?.length) return;

    let cancelled = false;

    (async () => {
      const next: Record<number, boolean> = {};
      for (const s of cuttingSections) {
        if (cancelled) return;
        try {
          const plan = await getOfficeCuttingPlan(s.sectionId);
          next[s.sectionId] =
            plan.status === "COMPLETED" && plan.planData != null;
        } catch (err) {
          next[s.sectionId] = isCuttingPlanNotFound(err) ? false : false;
        }
      }

      if (cancelled) return;
      setCuttingPlanExistenceBySectionId(next);
      setCuttingPlanExistenceChecked(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    detailView,
    job,
    jobId,
    hasCuttingSections,
    cuttingSections,
    cuttingPlanExistenceChecked,
  ]);

  const cuttingSectionIdSet = useMemo(() => {
    return new Set((cuttingSections ?? []).map((s) => s.sectionId));
  }, [cuttingSections]);

  const loadJob = useCallback(() => {
    if (Number.isNaN(jobId)) {
      setLoading(false);
      setError("Invalid job ID.");
      return;
    }
    setLoading(true);
    setError(null);
    setReferencedJobLinks([]);
    getJob(jobId)
      .then((res) => {
        setJob(res);
        getClient(res.clientId)
          .then((c) =>
            setJobClient({
              code: c.code,
              name: c.name,
              remarks: c.remarks ?? null,
            })
          )
          .catch(() => setJobClient(null));
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Failed to load job detail."
        );
      })
      .finally(() => setLoading(false));
  }, [jobId]);

  const loadAttachments = useCallback(() => {
    if (Number.isNaN(jobId)) return;
    setLoadingAttachments(true);
    getJobFiles(jobId)
      .then((rows) => setAttachments(rows))
      .catch(() => setAttachments([]))
      .finally(() => setLoadingAttachments(false));
  }, [jobId]);

  const loadInvoiceDocuments = useCallback(() => {
    if (Number.isNaN(jobId)) return;
    setLoadingInvoiceDocuments(true);
    getJobInvoiceDocuments(jobId)
      .then((res) => setInvoiceDocuments(res.documents ?? []))
      .catch(() => setInvoiceDocuments([]))
      .finally(() => setLoadingInvoiceDocuments(false));
  }, [jobId]);

  const handleDownloadAttachment = useCallback(
    async (attachment: JobFileAttachment) => {
      if (Number.isNaN(jobId)) return;
      setDownloadingAttachmentId(attachment.attachmentId);
      try {
        const res = await presignJobFileDownload(jobId, attachment.attachmentId);
        window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
      } finally {
        setDownloadingAttachmentId(null);
      }
    },
    [jobId]
  );

  const handleDownloadInvoiceDocument = useCallback(
    async (doc: JobInvoiceDocumentItem) => {
      if (Number.isNaN(jobId)) return;
      setDownloadingInvoiceDocumentId(doc.invoiceDocumentId);
      try {
        const res = await presignJobInvoiceDocumentDownload(jobId, doc.invoiceDocumentId);
        window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
      } finally {
        setDownloadingInvoiceDocumentId(null);
      }
    },
    [jobId]
  );

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  useEffect(() => {
    if (Number.isNaN(jobId)) return;
    const flash = consumeJobCuttingPlanFlashMessage(jobId);
    if (flash) {
      setCuttingPlanFlashMessage(flash);
      const timer = window.setTimeout(() => setCuttingPlanFlashMessage(null), 5000);
      return () => window.clearTimeout(timer);
    }
    setCuttingPlanFlashMessage(null);
  }, [jobId]);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

  useEffect(() => {
    loadInvoiceDocuments();
  }, [loadInvoiceDocuments]);

  useEffect(() => {
    getCategoryList()
      .then((list) => setCategoryList(list.sort((a, b) => a.sortOrder - b.sortOrder)))
      .catch(() => setCategoryList([]));
  }, []);

  useEffect(() => {
    if (!job) {
      setReferencedJobLinks([]);
      return;
    }
    const refIds = (job.referencedJobIds ?? []).filter((id) => id !== job.jobId);
    if (refIds.length === 0) {
      setReferencedJobLinks([]);
      return;
    }
    setReferencedJobLinks(refIds.map((id) => ({ jobId: id, jobNo: `#${id}` })));
    let cancelled = false;
    Promise.all(
      refIds.map((id) =>
        getJob(id)
          .then((j) => ({
            jobId: id,
            jobNo: j.jobNo?.trim() ? j.jobNo : `#${id}`,
          }))
          .catch(() => ({ jobId: id, jobNo: `#${id}` }))
      )
    ).then((rows) => {
      if (!cancelled) setReferencedJobLinks(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [job]);

  const categoryLabel =
    job && categoryList.length > 0
      ? categoryList.find((c) => c.categoryId === job.categoryId)
      : undefined;
  const categoryDisplay = categoryLabel
    ? `${categoryLabel.code} — ${categoryLabel.name}`
    : "—";

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  const backHref = resolveOfficeJobBackHref({
    from: navContext.from,
    tab: navContext.tab,
    jobStatus: job?.status,
    listHref: jobsListHref,
  });
  const backLabel = resolveOfficeJobBackLabel({
    from: navContext.from,
    tab: navContext.tab,
    jobStatus: job?.status,
    listHref: jobsListHref,
  });

  if (error && !job) {
    return (
      <div className="space-y-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  if (!job) {
    return null;
  }

  const referencedJobIdList =
    job.referencedJobIds?.filter((id) => id !== job.jobId) ?? [];
  const referencedRowsForUi =
    referencedJobIdList.length === 0
      ? []
      : referencedJobIdList.length === referencedJobLinks.length &&
          referencedJobIdList.every((id, i) => referencedJobLinks[i]?.jobId === id)
        ? referencedJobLinks
        : referencedJobIdList.map((id) => ({ jobId: id, jobNo: `#${id}` }));

  const clientLabel = jobClient
    ? `${jobClient.code} — ${jobClient.name}`
    : null;

  const readOnlyBox = (children: ReactNode) => (
    <div className={ORDER_INFO_READONLY_BOX_CLASS}>{children}</div>
  );

  return (
    <>
    <div className="office-job-detail-screen animate-fade-in w-full space-y-8">
      <div className="flex items-center gap-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      </div>

      <div className="space-y-6">
        <div className="sticky top-0 z-30 -mx-4 border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:-mx-6 md:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Job detail{" "}
              <span className="text-[#0070ba]">
                ({job.jobNo?.trim() ? job.jobNo : "—"})
              </span>
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Status:{" "}
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800">
                {job.status}
              </span>
              {isOfficeTerminalJobStatus(job.status) ? (
                <span className="ml-2 text-xs text-slate-500">(archived)</span>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {!isOfficeJobHidden(job) ? (
              <Link
                href={officeJobEditHref(jobId, navContext)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" />
                {isOfficeTerminalJobStatus(job.status)
                  ? "Edit remarks & amount"
                  : "Edit"}
              </Link>
            ) : null}
          </div>
        </div>
        </div>

        {isOfficeJobHidden(job) ? <OfficeJobHiddenBanner /> : null}

        {cuttingPlanFlashMessage ? (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              cuttingPlanFlashMessage.includes("could not be generated")
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {cuttingPlanFlashMessage}
          </div>
        ) : null}

        <div className="space-y-6">
          <section className="w-full rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Order info
            </h2>
            <OrderInfoGroupList framed>
              <div className="grid min-h-0 grid-cols-1 items-stretch gap-1.5 md:grid-cols-2 xl:grid-cols-4">
                <OrderInfoSubsection title="Identification">
                  <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <p className="text-xs text-slate-600">Referenced jobs</p>
                      {referencedRowsForUi.length > 0 ? (
                        <div className="rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900">
                          <div className="flex flex-wrap gap-x-3 gap-y-1">
                            {referencedRowsForUi.map((r) => (
                              <Link
                                key={r.jobId}
                                href={officeJobDetailHref(r.jobId, navContext)}
                                title={`Job id ${r.jobId}`}
                                className="font-medium text-[#0070ba] hover:underline"
                              >
                                {r.jobNo}
                              </Link>
                            ))}
                          </div>
                        </div>
                      ) : (
                        readOnlyBox("—")
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs text-slate-600">Client</p>
                        {jobClient?.remarks?.trim() ? (
                          <ClientNotesPin
                            remarks={jobClient.remarks}
                            clientId={job.clientId}
                          />
                        ) : null}
                      </div>
                      {readOnlyBox(
                        jobClient ? (
                          <span
                            className="block truncate"
                            title={jobClient.name}
                          >
                            {jobClient.code}
                          </span>
                        ) : (
                          `#${job.clientId}`
                        )
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-xs text-slate-600">By</p>
                      {readOnlyBox(job.createdByName?.trim() || "—")}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Job number</p>
                      {readOnlyBox(job.jobNo?.trim() ? job.jobNo : "—")}
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Order number</p>
                      <div
                        className={`${ORDER_INFO_READONLY_BOX_CLASS} overflow-x-auto`}
                      >
                        <span className="whitespace-nowrap">
                          {job.orderNo?.trim() ? job.orderNo : "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                </OrderInfoSubsection>

                <OrderInfoSubsection title="Product & handling">
                  <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Category</p>
                      {readOnlyBox(
                        <span className="block truncate" title={categoryDisplay}>
                          {categoryDisplay}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Priority</p>
                      {readOnlyBox(formatOfficeJobPriorityLabel(job.priority))}
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs text-slate-600">Bay</p>
                        <BayNotesPin
                          assignments={job.assignments ?? []}
                          jobId={job.jobId}
                        />
                      </div>
                      {readOnlyBox(
                        <JobBaySummaryDisplay
                          assignments={job.assignments ?? []}
                        />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Pickup type</p>
                      {readOnlyBox(job.pickupType?.trim() ? job.pickupType : "—")}
                    </div>
                    <div className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-1.5 sm:col-span-2 sm:grid-cols-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <p className="text-xs text-slate-600">Files</p>
                        <JobFilesPanel
                          variant="detail"
                          align="left"
                          attachments={attachments}
                          invoiceDocuments={invoiceDocuments}
                          loadingAttachments={loadingAttachments}
                          loadingInvoiceDocuments={loadingInvoiceDocuments}
                          downloadingAttachmentId={downloadingAttachmentId}
                          downloadingInvoiceDocumentId={downloadingInvoiceDocumentId}
                          onDownloadAttachment={handleDownloadAttachment}
                          onDownloadInvoiceDocument={handleDownloadInvoiceDocument}
                        />
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <p className="text-xs text-slate-600">Amount (AUD)</p>
                        {readOnlyBox(formatAud(job.amount))}
                      </div>
                    </div>
                  </div>
                </OrderInfoSubsection>

                <OrderInfoSubsection title="Schedule">
                  <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <p className="text-xs text-slate-600">Order date</p>
                      {readOnlyBox(formatOrderDateDisplay(job.orderAt))}
                    </div>
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <p className="text-xs text-slate-600">Created</p>
                      {readOnlyBox(formatDisplayDateTime(job.createdAt))}
                    </div>
                  </div>
                </OrderInfoSubsection>

                <OrderInfoSubsection title="Remarks">
                  <div className="flex min-h-0 flex-1 flex-col gap-0.5">
                    <p className="shrink-0 text-xs text-slate-600">Remarks</p>
                    <div className="min-h-[8rem] flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900">
                      {job.remarks?.trim() ? job.remarks : "—"}
                    </div>
                  </div>
                </OrderInfoSubsection>
              </div>
            </OrderInfoGroupList>
          </section>

          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDetailView("section")}
                className={`rounded-lg border-2 px-4 py-2 text-sm font-medium transition-colors ${
                  detailView === "section"
                    ? "border-[#0070ba] bg-[#0070ba] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Section
              </button>
              <button
                type="button"
                onClick={() => setDetailView("steps")}
                className={`rounded-lg border-2 px-4 py-2 text-sm font-medium transition-colors ${
                  detailView === "steps"
                    ? "border-[#0070ba] bg-[#0070ba] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Section Steps
              </button>
              <button
                type="button"
                onClick={() => setDetailView("history")}
                className={`rounded-lg border-2 px-4 py-2 text-sm font-medium transition-colors ${
                  detailView === "history"
                    ? "border-[#0070ba] bg-[#0070ba] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                History
              </button>
              {hasCuttingSections && (
                <button
                  type="button"
                  onClick={() => setDetailView("cutting-plan")}
                  className={`rounded-lg border-2 px-4 py-2 text-sm font-medium transition-colors ${
                    detailView === "cutting-plan"
                      ? "border-[#0070ba] bg-[#0070ba] text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Cutting Plan
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailView("issues")}
                className={`rounded-lg border-2 px-4 py-2 text-sm font-medium transition-colors ${
                  detailView === "issues"
                    ? "border-[#0070ba] bg-[#0070ba] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Issues
              </button>
              <button
                type="button"
                onClick={() => setDetailView("pickups")}
                className={`rounded-lg border-2 px-4 py-2 text-sm font-medium transition-colors ${
                  detailView === "pickups"
                    ? "border-[#0070ba] bg-[#0070ba] text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Pickups
              </button>
            </div>

            {detailView === "section" && (
              <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Items
                  </h2>
                  {job.sections.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setItemsFullscreenOpen(true)}
                      className="inline-flex items-center justify-center rounded-lg border-2 border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      aria-label="Open items fullscreen view"
                      title="Open items fullscreen"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden />
                    </button>
                  ) : null}
                </div>
                {job.sections.length === 0 ? (
                  <p className="text-sm text-slate-500">No sections/items.</p>
                ) : (
                  <div className="space-y-4">
                    {job.sections.map((section) => (
                      <div
                        key={section.sectionId}
                        className="rounded-lg border-2 border-slate-300 bg-slate-50/60 p-3"
                      >
                        <div className="mb-2 flex items-start justify-between gap-3">
                          <p className="text-xs font-medium text-slate-700">
                            Section: {section.sectionName?.trim() || "Section"}
                          </p>
                          {cuttingSectionIdSet.has(section.sectionId) &&
                          cuttingPlanExistenceBySectionId[section.sectionId] ? (
                            <button
                              type="button"
                              onClick={() => {
                                setCuttingPlanSummarySection({
                                  sectionId: section.sectionId,
                                  sectionName: section.sectionName,
                                  sectionItems: section.items,
                                });
                                setCuttingPlanSummaryOpen(true);
                              }}
                              className="inline-flex items-center justify-center rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              aria-label="Open cutting plan summary"
                              title="Cutting plan summary"
                            >
                              <Scissors className="h-4 w-4" aria-hidden />
                            </button>
                          ) : null}
                        </div>
                        <OfficeSectionItemsWithVersions
                          section={section}
                          onOpenIssueNavigate={() => setDetailView("issues")}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {detailView === "steps" && (
              <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Section Steps
                  </h2>
                  <button
                    type="button"
                    onClick={() => loadJobSteps()}
                    disabled={stepsLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {stepsLoading ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    )}
                    Refresh
                  </button>
                </div>
                {stepsError && (
                  <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {stepsError}
                  </div>
                )}
                {stepsLoading && jobStepsSections === null ? (
                  <p className="text-sm text-slate-500">Loading steps…</p>
                ) : jobStepsSections !== null && jobStepsSections.length === 0 ? (
                  <p className="text-sm text-slate-500">No sections.</p>
                ) : jobStepsSections !== null ? (
                  (() => {
                    const resolvedSectionId =
                      jobStepsSections.length > 0
                        ? stepsSectionTabId != null &&
                          jobStepsSections.some((s) => s.sectionId === stepsSectionTabId)
                          ? stepsSectionTabId
                          : jobStepsSections[0].sectionId
                        : null;
                    const activeSection =
                      resolvedSectionId != null
                        ? jobStepsSections.find((s) => s.sectionId === resolvedSectionId)
                        : undefined;
                    const steps: StepDetailDto[] = activeSection?.steps ?? [];
                    return (
                      <div className="space-y-2">
                        <JobStepsSectionTabBar
                          sections={jobStepsSections}
                          selectedSectionId={resolvedSectionId}
                          onSelect={setStepsSectionTabId}
                        />
                        {jobStepsSections.length === 1 && (
                          <p className="text-sm font-medium text-slate-700">
                            {jobStepsSections[0].sectionName?.trim() || "Section"}
                          </p>
                        )}
                        {steps.length === 0 ? (
                          <p className="text-xs text-slate-400">No steps.</p>
                        ) : (
                          <StepsTimeline
                            steps={steps}
                            formatDateTime={formatDisplayDateTime}
                            workstationNameById={workstationNameById}
                          />
                        )}
                      </div>
                    );
                  })()
                ) : null}
              </section>
            )}

            {detailView === "history" && (
              <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                  History
                </h2>
                <JobHistoryTablePanel
                  jobNo={job.jobNo}
                  jobId={job.jobId}
                  showChangedByFilter
                  showJobNoFilter={false}
                  enableItemNavigation={false}
                  pageSize={20}
                  showPagination
                  showJobNoColumn={false}
                />
              </section>
            )}

            {detailView === "cutting-plan" && job && hasCuttingSections && (
              cuttingTemplatesLoading ? (
                <p className="text-sm text-slate-500">Loading cutting sections…</p>
              ) : (
                <CuttingPlanTabPanel
                  mode="read"
                  jobId={job.jobId}
                  cuttingSections={cuttingSections}
                />
              )
            )}

            {detailView === "issues" && job && (
              <JobIssuesPanel
                jobId={job.jobId}
                jobNo={job.jobNo?.trim() || undefined}
              />
            )}

            {detailView === "pickups" && job && (
              <OfficeJobPickupsPanel job={job} clientLabel={clientLabel} />
            )}

            {cuttingPlanSummarySection ? (
              <CuttingPlanSectionSummaryModal
                open={cuttingPlanSummaryOpen}
                onClose={() => setCuttingPlanSummaryOpen(false)}
                onOpenFullCuttingPlan={() => {
                  setCuttingPlanSummaryOpen(false);
                  setDetailView("cutting-plan");
                }}
                section={cuttingPlanSummarySection}
              />
            ) : null}

            <OfficeJobItemsFullscreenModal
              open={itemsFullscreenOpen}
              onClose={() => setItemsFullscreenOpen(false)}
              jobNo={job.jobNo}
              sections={job.sections}
              onOpenIssueNavigate={() => {
                setItemsFullscreenOpen(false);
                setDetailView("issues");
              }}
            />
          </div>
        </div>
      </div>

    </div>
    </>
  );
}





