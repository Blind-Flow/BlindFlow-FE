/** Job detail (read-only). Editing: /office/jobs/[jobId]/edit */
"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  RefreshCw,
  Loader2,
  ChevronDown,
} from "lucide-react";
import {
  getJob,
  getJobSteps,
  getJobFiles,
  presignJobFileDownload,
} from "@/lib/api/jobs";
import { getClient } from "@/lib/api/clients";
import { getCategoryList } from "@/lib/api/categories";
import type {
  FieldSchemaItem,
  JobDetailResponse,
  ItemDetailDto,
  StepDetailDto,
  JobStepsSectionDto,
  JobFileAttachment,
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
  normalizeFieldSchemaName,
} from "./_components/jobDetailShared";
import { formatOfficeJobPriorityLabel } from "@/constants/job";
import { ORDER_INFO_READONLY_BOX_CLASS } from "@/app/office/_components/orderInfoAppearance";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";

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

function itemCellText(item: ItemDetailDto, key: string): string {
  const data = item.itemData ?? {};
  const value = data[key];
  if (value == null) return "—";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export default function JobDetailPage() {
  const params = useParams();
  const jobId =
    typeof params.jobId === "string" ? parseInt(params.jobId, 10) : NaN;

  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clientLabel, setClientLabel] = useState<string | null>(null);
  const [categoryList, setCategoryList] = useState<CategoryResponse[]>([]);
  const [detailView, setDetailView] = useState<"section" | "steps" | "history">("section");
  const [jobStepsSections, setJobStepsSections] = useState<JobStepsSectionDto[] | null>(null);
  const [stepsLoading, setStepsLoading] = useState(false);
  const [stepsError, setStepsError] = useState<string | null>(null);
  const [stepsSectionTabId, setStepsSectionTabId] = useState<number | null>(null);
  const [attachments, setAttachments] = useState<JobFileAttachment[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<number | null>(
    null
  );
  const [filesDropdownOpen, setFilesDropdownOpen] = useState(false);
  const filesDropdownRef = useRef<HTMLDivElement>(null);
  /** Referenced jobs: 표시용 jobNo (href는 jobId 유지) */
  const [referencedJobLinks, setReferencedJobLinks] = useState<
    { jobId: number; jobNo: string }[]
  >([]);
  const { workstations } = useWorkstationOptions({ includeInactive: true });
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
          .then((c) => setClientLabel(`${c.code} — ${c.name}`))
          .catch(() => setClientLabel(null));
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

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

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

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (
        filesDropdownRef.current &&
        !filesDropdownRef.current.contains(e.target as Node)
      ) {
        setFilesDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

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

  if (error && !job) {
    return (
      <div className="space-y-4">
        <Link
          href="/office/jobs"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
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

  const readOnlyBox = (children: ReactNode) => (
    <div className={ORDER_INFO_READONLY_BOX_CLASS}>{children}</div>
  );

  return (
    <div className="animate-fade-in w-full space-y-8">
      <div className="flex items-center gap-4">
        <Link
          href="/office/jobs"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to list
        </Link>
      </div>

      <div className="space-y-6">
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
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/office/jobs/${jobId}/edit`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
          </div>
        </div>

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
                                href={`/office/jobs/${r.jobId}`}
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
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <p className="text-xs text-slate-600">Client</p>
                      {readOnlyBox(clientLabel ?? `#${job.clientId}`)}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Job number</p>
                      {readOnlyBox(job.jobNo?.trim() ? job.jobNo : "—")}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Order number</p>
                      {readOnlyBox(job.orderNo?.trim() ? job.orderNo : "—")}
                    </div>
                  </div>
                </OrderInfoSubsection>

                <OrderInfoSubsection title="Product & handling">
                  <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Category</p>
                      {readOnlyBox(categoryDisplay)}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Priority</p>
                      {readOnlyBox(formatOfficeJobPriorityLabel(job.priority))}
                    </div>
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <p className="text-xs text-slate-600">Pickup type</p>
                      {readOnlyBox(job.pickupType?.trim() ? job.pickupType : "—")}
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5 sm:col-span-2">
                      <p className="text-xs text-slate-600">Original document (PDF)</p>
                      <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                        <div className="relative inline-block" ref={filesDropdownRef}>
                          <button
                            type="button"
                            onClick={() => setFilesDropdownOpen((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Files ({attachments.length})
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${
                                filesDropdownOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {filesDropdownOpen && (
                            <div className="absolute left-0 top-full z-20 mt-1 w-72 overflow-hidden rounded-lg border-2 border-slate-200 bg-white shadow-lg">
                              <div className="max-h-56 overflow-y-auto p-1.5">
                                {loadingAttachments ? (
                                  <p className="px-2 py-2 text-xs text-slate-500">
                                    Loading files...
                                  </p>
                                ) : attachments.length === 0 ? (
                                  <p className="px-2 py-2 text-xs text-slate-500">No files</p>
                                ) : (
                                  attachments.map((attachment) => (
                                    <div
                                      key={attachment.attachmentId}
                                      className="mb-1 flex min-w-0 items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1.5 last:mb-0"
                                    >
                                      <p
                                        className="min-w-0 flex-1 truncate text-xs text-slate-700"
                                        title={attachment.fileName}
                                      >
                                        {attachment.fileName}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadAttachment(attachment)}
                                        disabled={
                                          downloadingAttachmentId === attachment.attachmentId
                                        }
                                        className="inline-flex shrink-0 items-center rounded border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        {downloadingAttachmentId === attachment.attachmentId
                                          ? "Opening..."
                                          : "View"}
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </OrderInfoSubsection>

                <OrderInfoSubsection title="Schedule & bay">
                  <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                    <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-3 gap-y-1.5 sm:grid-cols-2">
                      <div className="flex flex-col gap-0.5 sm:col-span-2">
                        <p className="text-xs text-slate-600">Order date & time</p>
                        {readOnlyBox(formatDisplayDateTime(job.orderAt ?? null))}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <p className="text-xs text-slate-600">Est. delivery</p>
                        {readOnlyBox(job.estimateDelivery?.trim() ? job.estimateDelivery : "—")}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <p className="text-xs text-slate-600">Bay</p>
                        {readOnlyBox(
                          job.bayNumber != null ? String(job.bayNumber) : "—"
                        )}
                      </div>
                    </div>
                    <div className="mt-auto flex w-full shrink-0 flex-col gap-0.5">
                      <p className="text-xs text-slate-600">Confirmed at</p>
                      {readOnlyBox(formatDisplayDateTime(job.confirmAt))}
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
            </div>

            {detailView === "section" && (
              <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Items
                </h2>
                {job.sections.length === 0 ? (
                  <p className="text-sm text-slate-500">No sections/items.</p>
                ) : (
                  <div className="space-y-4">
                    {job.sections.map((section) => {
                      const discoveredFieldKeys = Array.from(
                        new Set(
                          section.items.flatMap((item) =>
                            Object.keys(item.itemData ?? {})
                          )
                        )
                      ).filter((key) => key !== "workstationId");
                      const fieldsSchema = section.fieldsSchema ?? [];
                      const fieldsSchemaByKey = new Map(
                        fieldsSchema
                          .map((schema) => {
                            const key = normalizeFieldSchemaName(schema);
                            return key ? [key, schema] : null;
                          })
                          .filter(
                            (entry): entry is [string, FieldSchemaItem] =>
                              entry !== null
                          )
                      );
                      const schemaOrderedKeys = fieldsSchema
                        .map((schema) => ({
                          key: normalizeFieldSchemaName(schema),
                          order: schema.options?.order ?? Number.MAX_SAFE_INTEGER,
                        }))
                        .filter(
                          (entry): entry is { key: string; order: number } =>
                            entry.key !== null
                        )
                        .sort((a, b) => a.order - b.order)
                        .map((entry) => entry.key);
                      const extraKeys = discoveredFieldKeys.filter(
                        (key) => !schemaOrderedKeys.includes(key)
                      );
                      const fieldKeys = [...schemaOrderedKeys, ...extraKeys];

                      return (
                        <div
                          key={section.sectionId}
                          className="rounded-lg border-2 border-slate-300 bg-slate-50/60 p-3"
                        >
                          <p className="mb-2 text-xs font-medium text-slate-700">
                            Section: {section.sectionName} (#{section.sectionId})
                          </p>
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[480px] border-2 border-slate-300 text-left text-xs border-collapse">
                              <thead className="bg-slate-200">
                                <tr>
                                  <th className="border-b-2 border-r-2 border-slate-300 px-2 py-1.5 font-medium text-slate-700">
                                    #
                                  </th>
                                  {fieldKeys.map((key) => (
                                    <th
                                      key={key}
                                      className="border-b-2 border-r-2 border-slate-300 px-2 py-1.5 font-medium text-slate-700"
                                    >
                                      {fieldsSchemaByKey.get(key)?.label ?? key}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {section.items.map((item, index) => (
                                  <tr key={item.itemId}>
                                    <td className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-700">
                                      {index + 1}
                                    </td>
                                    {fieldKeys.map((key) => (
                                      <td
                                        key={key}
                                        className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-900"
                                      >
                                        {itemCellText(item, key)}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                                {section.items.length === 0 && (
                                  <tr>
                                    <td
                                      colSpan={Math.max(1, 1 + fieldKeys.length)}
                                      className="border-b border-slate-200 px-2 py-2 text-[11px] text-slate-400"
                                    >
                                      No items.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}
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
                            {jobStepsSections[0].sectionName} (#
                            {jobStepsSections[0].sectionId})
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
                  showChangedByFilter
                  showJobNoFilter={false}
                  enableItemNavigation={false}
                  pageSize={20}
                  showPagination
                  showJobNoColumn={false}
                />
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
