/** Job detail + content update + status change */
"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, AlertCircle, Pencil, Loader2, ChevronDown, X, CheckCircle2, Circle } from "lucide-react";
import { getJob, updateJob, updateJobStatus } from "@/lib/api/jobs";
import { getClient, searchClients } from "@/lib/api/clients";
import { getCategoryList } from "@/lib/api/categories";
import type {
  JobDetailResponse,
  ItemDetailDto,
  JobUpdateItem,
  JobUpdateRequest,
  StepDetailDto,
} from "@/types/job";
import type { ClientResponse } from "@/types/client";
import type { CategoryResponse } from "@/types/category";
import JobHistoryTablePanel from "../history/_components/JobHistoryTablePanel";
import {
  OrderInfoGroupList,
  OrderInfoSubsection,
} from "@/app/office/_components/OrderInfoSubsection";

type StatusOption = {
  value: string;
  label: string;
};

const STATUS_OPTIONS: StatusOption[] = [
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
];

/** Step status → label, color, icon for timeline */
function stepStatusStyle(status: string): { label: string; className: string; Icon: typeof CheckCircle2 } {
  const u = status.toUpperCase();
  if (u === "COMPLETED") {
    return { label: "Completed", className: "bg-emerald-50 border-emerald-200 text-emerald-800", Icon: CheckCircle2 };
  }
  if (u === "IN_PROGRESS") {
    return { label: "In progress", className: "bg-amber-50 border-amber-200 text-amber-800", Icon: Loader2 };
  }
  return { label: "Pending", className: "bg-slate-50 border-slate-200 text-slate-600", Icon: Circle };
}

function StepsTimeline({
  steps,
  formatDateTime,
}: {
  steps: StepDetailDto[];
  formatDateTime: (iso: string | null) => string;
}) {
  return (
    <ul className="relative space-y-2">
      {steps.map((step) => {
        const { label, className, Icon } = stepStatusStyle(step.status);
        return (
          <li
            key={step.stepId}
            className={`relative flex gap-3 rounded-lg border-2 p-3 ${className}`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center" aria-hidden>
              {step.status.toUpperCase() === "IN_PROGRESS" ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Icon className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">{step.workerSig ?? step.status}</p>
              <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
                <span className="text-slate-500">Status</span>
                <span>{label}</span>
                <span className="text-slate-500">Workstation</span>
                <span>{step.workstationId ?? "—"}</span>
                <span className="text-slate-500">User</span>
                <span>{step.userId ?? "—"}</span>
                <span className="text-slate-500">Started</span>
                <span>{formatDateTime(step.startedAt)}</span>
                <span className="text-slate-500">Completed</span>
                <span>{formatDateTime(step.completedAt)}</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function JobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const jobId =
    typeof params.jobId === "string" ? parseInt(params.jobId, 10) : NaN;

  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [jobNoValue, setJobNoValue] = useState("");
  const [orderNoValue, setOrderNoValue] = useState("");
  const [clientIdValue, setClientIdValue] = useState("");
  /** Client display: office uses client code (+ name); submit still uses clientId */
  const [selectedClient, setSelectedClient] = useState<{
    clientId: number;
    code: string;
    name: string;
  } | null>(null);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchResults, setClientSearchResults] = useState<ClientResponse[]>([]);
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const clientSelectRef = useRef<HTMLDivElement>(null);
  const [categoryList, setCategoryList] = useState<CategoryResponse[]>([]);
  const [categoryIdValue, setCategoryIdValue] = useState("");
  const [bayNumberValue, setBayNumberValue] = useState("");
  const [orderAtValue, setOrderAtValue] = useState("");
  const [estimateDeliveryValue, setEstimateDeliveryValue] = useState("");
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalFilePreviewUrl, setOriginalFilePreviewUrl] = useState<string | null>(null);

  const [remarks, setRemarks] = useState("");
  const [priorityValue, setPriorityValue] = useState("");
  const [pickupType, setPickupType] = useState("");
  const [itemsJson, setItemsJson] = useState<Record<number, string>>({});
  const [newItems, setNewItems] = useState<{ tempId: number; sectionId: number }[]>(
    []
  );
  const [nextTempId, setNextTempId] = useState(-1);
  const [removedItemIds, setRemovedItemIds] = useState<number[]>([]);
  const [itemsJsonError, setItemsJsonError] = useState<string | null>(null);
  const [savingContent, setSavingContent] = useState(false);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusValue, setStatusValue] = useState<string>("");
  const [reasonType, setReasonType] = useState("");
  const [reasonDetail, setReasonDetail] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  /** Job detail content view: Section (items only) vs Section Steps (공정 단계 타임라인) */
  const [detailView, setDetailView] = useState<"section" | "steps" | "history">("section");
  const originalFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (originalFilePreviewUrl) {
        URL.revokeObjectURL(originalFilePreviewUrl);
      }
    };
  }, [originalFilePreviewUrl]);

  /** ISO string → local YYYY-MM-DDTHH:mm for datetime-local (no seconds). Australia/local TZ. */
  const isoToDatetimeLocal = (iso: string | null): string => {
    if (!iso?.trim()) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  /** Local YYYY-MM-DDTHH:mm → ISO string for API (minute precision, no seconds in input). */
  const datetimeLocalToIso = (local: string): string | null => {
    if (!local?.trim()) return null;
    const d = new Date(local);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString();
  };
  /** Display datetime in local/AU style, no seconds. */
  const formatDisplayDateTime = (iso: string | null): string => {
    if (!iso?.trim()) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-AU", {
      dateStyle: "medium",
      timeStyle: "short",
      hour12: false,
    });
  };

  // itemData를 엑셀 셀 단위로 편집하기 위한 헬퍼
  const getItemFieldValue = (itemId: number, key: string): string => {
    const json = itemsJson[itemId];
    if (!json) return "";
    try {
      const obj = JSON.parse(json) as Record<string, unknown>;
      const value = obj[key];
      if (value == null) return "";
      return typeof value === "object" ? JSON.stringify(value) : String(value);
    } catch {
      // JSON이 깨져 있으면 일단 빈 값만 보여준다.
      return "";
    }
  };

  const updateItemFieldValue = (
    item: ItemDetailDto,
    key: string,
    nextValue: string
  ) => {
    let base: Record<string, unknown>;
    const currentJson = itemsJson[item.itemId];
    if (currentJson) {
      try {
        base = JSON.parse(currentJson) as Record<string, unknown>;
      } catch {
        base = { ...(item.itemData ?? {}) };
      }
    } else {
      base = { ...(item.itemData ?? {}) };
    }

    // 빈 문자열이면 키 제거, 아니면 문자열로 저장 (필요 시 타입 캐스팅은 이후 확장)
    if (nextValue === "") {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete base[key];
    } else {
      base[key] = nextValue;
    }

    const nextJson = JSON.stringify(base, null, 2);
    setItemsJson((prev) => ({
      ...prev,
      [item.itemId]: nextJson,
    }));
  };

  const loadJob = useCallback(() => {
    if (Number.isNaN(jobId)) {
      setLoading(false);
      setError("Invalid job ID.");
      return;
    }
    setLoading(true);
    setError(null);
    getJob(jobId)
      .then((res) => {
        setJob(res);
        setRemarks(res.remarks ?? "");
        setJobNoValue(res.jobNo ?? "");
        setOrderNoValue(res.orderNo ?? "");
        setPriorityValue(res.priority ?? "");
        setPickupType(res.pickupType ?? "");
        setClientIdValue(String(res.clientId));
        setCategoryIdValue(String(res.categoryId));
        getClient(res.clientId)
          .then((c) =>
            setSelectedClient({
              clientId: c.clientId,
              code: c.code,
              name: c.name,
            })
          )
          .catch(() => setSelectedClient(null));
        setBayNumberValue(
          res.bayNumber != null ? String(res.bayNumber) : ""
        );
        setOrderAtValue(isoToDatetimeLocal(res.orderAt ?? ""));
        setEstimateDeliveryValue(res.estimateDelivery ?? "");
        const initial: Record<number, string> = {};
        res.sections.forEach((section) => {
          section.items.forEach((item) => {
            initial[item.itemId] = JSON.stringify(item.itemData ?? {}, null, 2);
          });
        });
        setItemsJson(initial);
        setNewItems([]);
        setNextTempId(-1);
        setRemovedItemIds([]);
        setItemsJsonError(null);
        setStatusValue(res.status);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Failed to load job detail."
        );
      })
      .finally(() => setLoading(false));
  }, [jobId]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  useEffect(() => {
    getCategoryList()
      .then((list) => setCategoryList(list.sort((a, b) => a.sortOrder - b.sortOrder)))
      .catch(() => setCategoryList([]));
  }, []);

  // Client search: debounced; search by client code + name. When dropdown opens with empty query, show first page.
  useEffect(() => {
    if (!clientSearchOpen) return;
    const t = setTimeout(() => {
      const q = clientSearchQuery.trim();
      setClientSearchLoading(true);
      searchClients({ q: q || undefined, size: 25 })
        .then((page) => setClientSearchResults(page.content))
        .catch(() => setClientSearchResults([]))
        .finally(() => setClientSearchLoading(false));
    }, 320);
    return () => clearTimeout(t);
  }, [clientSearchQuery, clientSearchOpen]);

  // Outside click to close client dropdown
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (clientSelectRef.current && !clientSelectRef.current.contains(e.target as Node)) {
        setClientSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const handleSubmitContent = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!job || Number.isNaN(jobId)) return;
      setError(null);
      setItemsJsonError(null);

      const body: JobUpdateRequest = {};

      const trimmedRemarks = remarks.trim();
      if (trimmedRemarks !== (job.remarks ?? "")) {
        body.remarks = trimmedRemarks || undefined;
      }

      const trimmedJobNo = jobNoValue.trim();
      if (trimmedJobNo !== (job.jobNo ?? "")) {
        body.jobNo = trimmedJobNo || undefined;
      }

      const trimmedOrderNo = orderNoValue.trim();
      if (trimmedOrderNo !== (job.orderNo ?? "")) {
        body.orderNo = trimmedOrderNo || null;
      }

      if (priorityValue !== (job.priority ?? "")) {
        body.priority = priorityValue || undefined;
      }

      const trimmedPickupType = pickupType.trim();
      if (trimmedPickupType !== (job.pickupType ?? "")) {
        body.pickupType = trimmedPickupType || undefined;
      }

      const clientIdNum = Number(clientIdValue);
      if (!Number.isNaN(clientIdNum) && clientIdNum !== job.clientId) {
        body.clientId = clientIdNum;
      }

      const categoryIdNum = Number(categoryIdValue);
      if (
        categoryIdValue.trim() !== "" &&
        !Number.isNaN(categoryIdNum) &&
        categoryIdNum !== job.categoryId
      ) {
        body.categoryId = categoryIdNum;
      }

      const bayNum =
        bayNumberValue.trim() === ""
          ? null
          : Number.isNaN(Number(bayNumberValue))
          ? job.bayNumber
          : Number(bayNumberValue);
      if (bayNum !== job.bayNumber) {
        body.bayNumber = bayNum;
      }

      const orderAtIso = datetimeLocalToIso(orderAtValue);
      const jobOrderAtNorm = job.orderAt
        ? new Date(job.orderAt).toISOString()
        : null;
      if ((orderAtIso ?? null) !== jobOrderAtNorm) {
        body.orderAt = orderAtIso ?? null;
      }

      const estimateDeliveryTrimmed = estimateDeliveryValue.trim();
      if (estimateDeliveryTrimmed !== (job.estimateDelivery ?? "")) {
        body.estimateDelivery = estimateDeliveryTrimmed || null;
      }

      const itemsPayload: JobUpdateItem[] = [];
      try {
        job.sections.forEach((section) => {
          const sectionNewItems = newItems.filter(
            (n) => n.sectionId === section.sectionId
          );
          const existingItems = section.items.filter(
            (item) => !removedItemIds.includes(item.itemId)
          );

          const allItems: ItemDetailDto[] = [
            ...existingItems,
            ...sectionNewItems.map((n) => ({
              itemId: n.tempId,
              sectionId: section.sectionId,
              itemData: {},
              status: "",
              createdAt: "",
              updatedAt: "",
              steps: [],
            })),
          ];

          allItems.forEach((item) => {
            const currentJson = itemsJson[item.itemId];
            const baseData =
              item.itemId > 0 ? item.itemData ?? {} : ({} as Record<string, unknown>);
            const sourceJson =
              currentJson ?? JSON.stringify(baseData, null, 2);
            const parsed = sourceJson.trim()
              ? (JSON.parse(sourceJson) as Record<string, unknown>)
              : {};

            itemsPayload.push({
              itemId: item.itemId > 0 ? item.itemId : undefined,
              sectionId: section.sectionId,
              itemData: parsed,
            });
          });
        });
      } catch (err) {
        setItemsJsonError(
          err instanceof Error ? err.message : "Invalid JSON in items."
        );
        return;
      }

      body.items = itemsPayload;

      setSavingContent(true);
      updateJob(jobId, body)
        .then(() => {
          setSuccessMessage("Job updated.");
          loadJob();
          setTimeout(() => setSuccessMessage(null), 2500);
        })
        .catch((err) => {
          setError(
            err instanceof Error ? err.message : "Failed to update job."
          );
        })
        .finally(() => setSavingContent(false));
    },
    [
      job,
      jobId,
      remarks,
      jobNoValue,
      orderNoValue,
      priorityValue,
      pickupType,
      clientIdValue,
      categoryIdValue,
      bayNumberValue,
      orderAtValue,
      estimateDeliveryValue,
      itemsJson,
      newItems,
      removedItemIds,
      loadJob,
    ]
  );

  const openStatusModal = () => {
    if (!job) return;
    setStatusValue(job.status);
    setReasonType("");
    setReasonDetail("");
    setStatusModalOpen(true);
  };

  const handleSubmitStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || Number.isNaN(jobId)) return;
    if (!statusValue) return;
    setSavingStatus(true);
    setError(null);
    updateJobStatus(jobId, {
      status: statusValue,
      reasonType: reasonType.trim() || undefined,
      reasonDetail: reasonDetail.trim() || undefined,
    })
      .then(() => {
        setStatusModalOpen(false);
        setSuccessMessage("Status updated.");
        loadJob();
        setTimeout(() => setSuccessMessage(null), 2500);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Failed to update status."
        );
      })
      .finally(() => setSavingStatus(false));
  };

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
              Job detail
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Job #{job.jobNo} · Status:{" "}
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800">
                {job.status}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openStatusModal}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              Change status
            </button>
          </div>
        </div>

        {successMessage && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmitContent} className="space-y-6">
        {/* Job info (summary + editable fields) */}
        <section className="rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Order info
          </h2>
          <OrderInfoGroupList framed={false}>
            <OrderInfoSubsection title="Identification">
              <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="relative flex flex-col gap-0.5" ref={clientSelectRef}>
                  <p className="text-xs text-slate-600">Client (code or name)</p>
                  {selectedClient && !clientSearchOpen ? (
                    <div className="flex items-center gap-2 rounded-lg border-2 border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900">
                      <span className="flex-1 font-medium">
                        {selectedClient.code} — {selectedClient.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setClientSearchOpen(true)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
                        aria-label="Change client"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedClient(null);
                          setClientIdValue("");
                          setClientSearchQuery("");
                          setClientSearchOpen(true);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
                        aria-label="Clear client"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={clientSearchQuery}
                        onChange={(e) => setClientSearchQuery(e.target.value)}
                        onFocus={() => setClientSearchOpen(true)}
                        placeholder="Search by client code or name"
                        className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                        autoComplete="off"
                      />
                      {clientSearchOpen && (
                        <div className="absolute z-10 mt-1 max-h-60 w-full min-w-[200px] overflow-auto rounded-lg border-2 border-slate-300 bg-white py-1 shadow-lg">
                          {clientSearchLoading ? (
                            <div className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-slate-500">
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                              Searching…
                            </div>
                          ) : clientSearchResults.length === 0 ? (
                            <div className="px-3 py-4 text-sm text-slate-500">
                              No clients found. Try another search.
                            </div>
                          ) : (
                            <ul className="py-0">
                              {clientSearchResults.map((c) => (
                                <li key={c.clientId}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedClient({
                                        clientId: c.clientId,
                                        code: c.code,
                                        name: c.name,
                                      });
                                      setClientIdValue(String(c.clientId));
                                      setClientSearchQuery("");
                                      setClientSearchOpen(false);
                                    }}
                                    className="w-full px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                                  >
                                    <span className="font-medium text-slate-900">
                                      {c.code}
                                    </span>
                                    <span className="ml-2 text-slate-600">
                                      {c.name}
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Job number</p>
                  <input
                    type="text"
                    value={jobNoValue}
                    onChange={(e) => setJobNoValue(e.target.value)}
                    placeholder="e.g. JOB-2025-001"
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Order number</p>
                  <input
                    type="text"
                    value={orderNoValue}
                    onChange={(e) => setOrderNoValue(e.target.value)}
                    placeholder="e.g. ORD-12345"
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
              </div>
            </OrderInfoSubsection>

            <OrderInfoSubsection title="Product & handling">
              <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Category</p>
                  <select
                    value={categoryIdValue}
                    onChange={(e) => setCategoryIdValue(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  >
                    <option value="">Select category</option>
                    {categoryList.map((cat) => (
                      <option key={cat.categoryId} value={cat.categoryId}>
                        {cat.code} — {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Priority</p>
                  <select
                    value={priorityValue}
                    onChange={(e) => setPriorityValue(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  >
                    <option value="">Select</option>
                    <option value="urgent">Urgent</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Pickup type</p>
                  <select
                    id="job-pickupType"
                    value={pickupType}
                    onChange={(e) => setPickupType(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  >
                    <option value="">Select</option>
                    <option value="Delivery">Delivery</option>
                    <option value="PickUp">Pick up</option>
                  </select>
                </div>
              </div>
            </OrderInfoSubsection>

            <OrderInfoSubsection title="Schedule & bay">
              <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Order date & time</p>
                  <input
                    type="datetime-local"
                    step="60"
                    value={orderAtValue}
                    onChange={(e) => setOrderAtValue(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Est. delivery</p>
                  <input
                    type="text"
                    value={estimateDeliveryValue}
                    onChange={(e) => setEstimateDeliveryValue(e.target.value)}
                    placeholder="e.g. 2026-03-20"
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Confirmed at (read-only)</p>
                  <div className="rounded-lg border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {formatDisplayDateTime(job.confirmAt)}
                  </div>
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Bay</p>
                  <input
                    type="number"
                    value={bayNumberValue}
                    onChange={(e) => setBayNumberValue(e.target.value)}
                    className="w-full rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
              </div>
            </OrderInfoSubsection>

            <OrderInfoSubsection title="Remarks">
              <div className="grid grid-cols-1 gap-x-3 gap-y-4 md:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-xs text-slate-600">Remarks</p>
                  <textarea
                    id="job-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    rows={3}
                    placeholder="Notes for this job (optional)"
                    className="w-full min-h-[5.5rem] rounded-lg border-2 border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-xs text-slate-600">Original document (PDF)</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={originalFileInputRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        if (originalFilePreviewUrl) {
                          URL.revokeObjectURL(originalFilePreviewUrl);
                        }
                        if (file) {
                          setOriginalFile(file);
                          setOriginalFilePreviewUrl(URL.createObjectURL(file));
                        } else {
                          setOriginalFile(null);
                          setOriginalFilePreviewUrl(null);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => originalFileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {originalFile ? "Replace file" : "Upload file"}
                    </button>
                    <button
                      type="button"
                      disabled={!originalFilePreviewUrl}
                      onClick={() => {
                        if (originalFilePreviewUrl) {
                          window.open(
                            originalFilePreviewUrl,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      View file
                    </button>
                  </div>
                  <p
                    className="truncate text-xs text-slate-500"
                    title={originalFile?.name}
                  >
                    {originalFile?.name ?? "No file selected"}
                  </p>
                </div>
              </div>
            </OrderInfoSubsection>
          </OrderInfoGroupList>
        </section>

        {/* Section vs Section Steps view toggle */}
        <div className="flex gap-2">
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

        {/* Section view: Items grid only */}
        {detailView === "section" && (
        <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
            Items
          </h2>
          {itemsJsonError && (
            <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {itemsJsonError}
            </div>
          )}
          {job.sections.length === 0 ? (
            <p className="text-sm text-slate-500">No sections/items.</p>
          ) : (
            <div className="space-y-4">
              {job.sections.map((section) => {
                const fieldKeys = Array.from(
                  new Set(
                    section.items.flatMap((item) =>
                      Object.keys(item.itemData ?? {})
                    )
                  )
                ).filter((key) => key !== "workstationId");

                // 같은 섹션의 아이템들은 같은 공정 단계를 공유한다고 가정하고,
                // 대표 아이템(첫 번째)의 steps를 섹션 전체의 진행표로 사용.
                const representativeSteps =
                  section.items[0]?.steps ?? [];

                return (
                  <div
                    key={section.sectionId}
                    className="rounded-lg border-2 border-slate-300 bg-slate-50/60 p-3"
                  >
                    <p className="mb-2 text-xs font-medium text-slate-700">
                      Section: {section.sectionName} (#{section.sectionId})
                    </p>

                    {/* 섹션 단위 아이템 테이블 (엑셀 형태) */}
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
                                {key}
                              </th>
                            ))}
                            <th className="border-b-2 border-r-2 border-slate-300 px-2 py-1.5 font-medium text-slate-700">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const sectionNewItems = newItems.filter(
                              (n) => n.sectionId === section.sectionId
                            );
                            const existingItems = section.items.filter(
                              (item) => !removedItemIds.includes(item.itemId)
                            );
                            const allItems: ItemDetailDto[] = [
                              ...existingItems,
                              ...sectionNewItems.map((n) => ({
                                itemId: n.tempId,
                                sectionId: section.sectionId,
                                itemData: {},
                                status: "",
                                createdAt: "",
                                updatedAt: "",
                                steps: [],
                              })),
                            ];

                            const handleRemoveItem = (item: ItemDetailDto) => {
                              if (item.itemId > 0) {
                                setRemovedItemIds((prev) =>
                                  prev.includes(item.itemId)
                                    ? prev
                                    : [...prev, item.itemId]
                                );
                              } else {
                                setNewItems((prev) =>
                                  prev.filter((n) => n.tempId !== item.itemId)
                                );
                                setItemsJson((prev) => {
                                  const next = { ...prev };
                                  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
                                  delete next[item.itemId];
                                  return next;
                                });
                              }
                            };

                            return allItems.map((item, index) => (
                              <tr key={item.itemId}>
                                <td className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-700">
                                  {index + 1}
                                </td>
                                {fieldKeys.map((key) => (
                                  <td
                                    key={key}
                                    className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-900"
                                  >
                                    <input
                                      className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px] text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                                      value={getItemFieldValue(item.itemId, key)}
                                      onChange={(e) =>
                                        updateItemFieldValue(
                                          item,
                                          key,
                                          e.target.value
                                        )
                                      }
                                    />
                                  </td>
                                ))}
                                <td className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-700">
                                    <button
                                    type="button"
                                    onClick={() => handleRemoveItem(item)}
                                    className="rounded border border-slate-400 px-2 py-0.5 text-[11px] text-slate-700 hover:bg-slate-100"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ));
                          })()}
                          {section.items.length === 0 && (
                            <tr>
                              <td
                                colSpan={2 + fieldKeys.length}
                                className="border-b border-slate-200 px-2 py-2 text-[11px] text-slate-400"
                              >
                                No items.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-2">
                      <button
                        type="button"
                        className="rounded border-2 border-slate-400 border-dashed px-3 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                        onClick={() => {
                          setNewItems((prev) => [
                            ...prev,
                            { tempId: nextTempId, sectionId: section.sectionId },
                          ]);
                          setNextTempId((prev) => prev - 1);
                        }}
                      >
                        + Add item
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </section>
        )}

        {/* Section Steps view: 공정 단계 타임라인 (항상 창 별 2-컬럼 느낌) */}
        {detailView === "steps" && job && (
          <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
              Section Steps
            </h2>
            {job.sections.length === 0 ? (
              <p className="text-sm text-slate-500">No sections.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {job.sections.map((section) => {
                  const steps: StepDetailDto[] = section.items[0]?.steps ?? [];
                  return (
                    <div key={section.sectionId} className="space-y-2">
                      <p className="text-sm font-medium text-slate-700">
                        {section.sectionName} (#{section.sectionId})
                      </p>
                      {steps.length === 0 ? (
                        <p className="text-xs text-slate-400">No steps.</p>
                      ) : (
                        <StepsTimeline steps={steps} formatDateTime={formatDisplayDateTime} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* History view: job-specific changes */}
        {detailView === "history" && job && (
          <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
              History
            </h2>
            <JobHistoryTablePanel
              jobNo={job.jobNo ?? ""}
              showChangedByFilter
              showJobNoFilter={false}
              enableItemNavigation={false}
              pageSize={20}
              showPagination
              showJobNoColumn={false}
            />
          </section>
        )}

        <div className="flex gap-3 border-t-2 border-slate-300 pt-4">
          <button
            type="submit"
            disabled={savingContent}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
          >
            {savingContent && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            )}
            {savingContent ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/office/jobs")}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
        </form>
      </div>

      {/* Status modal */}
      {statusModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Change status
            </h2>
            <form onSubmit={handleSubmitStatus} className="space-y-4">
              <div className="space-y-1">
                <label
                  htmlFor="job-status"
                  className="text-sm text-slate-700"
                >
                  Status
                </label>
                <select
                  id="job-status"
                  value={statusValue}
                  onChange={(e) => setStatusValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                  required
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="job-reason-type"
                  className="text-sm text-slate-700"
                >
                  Reason type (optional)
                </label>
                <input
                  id="job-reason-type"
                  type="text"
                  value={reasonType}
                  onChange={(e) => setReasonType(e.target.value)}
                  placeholder="e.g. Delay, Cancel, Update"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="job-reason-detail"
                  className="text-sm text-slate-700"
                >
                  Reason detail (optional)
                </label>
                <textarea
                  id="job-reason-detail"
                  rows={3}
                  value={reasonDetail}
                  onChange={(e) => setReasonDetail(e.target.value)}
                  placeholder="Add more context if needed"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  disabled={savingStatus}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStatus}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
                >
                  {savingStatus && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  {savingStatus ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

