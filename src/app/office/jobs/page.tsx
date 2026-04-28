"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Briefcase,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ExternalLink,
  Loader2,
  X,
  Check,
} from "lucide-react";
import {
  approveJobsReviewBatch,
  getJob,
  getJobs,
  rejectJobReview,
} from "@/lib/api/jobs";
import { OfficeApiError } from "@/lib/api/office";
import { getCategoryList } from "@/lib/api/categories";
import { searchClients } from "@/lib/api/clients";
import type { JobSummaryResponse, OfficeJobListSortBy } from "@/types/job";
import type { CategoryResponse } from "@/types/category";
import type { ClientResponse } from "@/types/client";
import {
  OFFICE_JOB_STATUS_LABEL,
  JOB_LIST_PRIORITY_FILTER,
  formatJobListPriority,
  isUrgentJobListPriority,
} from "@/constants/job";
import {
  OFFICE_JOBS_ACTIVE_STATUSES,
  OFFICE_JOBS_QUEUE_KEYS,
  OFFICE_JOBS_QUEUE_LABEL_BY_KEY,
  OFFICE_JOBS_QUEUE_STATUS_BY_KEY,
  type OfficeJobsQueueKey,
  parseOfficeJobsQueueKey,
} from "@/constants/officeJobsQueue";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";

const PAGE_SIZE = 20;
type SortDir = "asc" | "desc";
const REVIEW_REJECT_REASON_TYPE = "REVIEW_REJECT";
const REVIEW_APPROVE_CONFLICT_CODE = "JOB409_BATCH_REVIEW_APPROVE";

const PRIORITY_OPTIONS: { value: string; label: string }[] = [
  { value: JOB_LIST_PRIORITY_FILTER.URGENT, label: "Urgent" },
  { value: JOB_LIST_PRIORITY_FILTER.NORMAL, label: "Normal" },
  { value: JOB_LIST_PRIORITY_FILTER.LOW, label: "Low" },
];
const ALL_ACTIVE_STATUS_OPTIONS = OFFICE_JOBS_ACTIVE_STATUSES.map((status) => ({
  value: status,
  label: OFFICE_JOB_STATUS_LABEL[status],
}));

function getOfficeJobStatusBadgeClass(status: string): string {
  if (status.trim().toUpperCase() === "IN_PROGRESS") {
    return "bg-amber-100 text-amber-950 ring-1 ring-inset ring-amber-200/90";
  }
  return "bg-slate-100 text-slate-700";
}

function activeCategoriesSorted(list: CategoryResponse[]) {
  return list
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function OfficeJobsListPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openManageCategories } = useOfficeCategoryModal();
  const [page, setPage] = useState(0);
  const [sortBy, setSortBy] = useState<OfficeJobListSortBy>("priority");
  /** 대시보드 기본: 긴급(1) → 일반(2) → 낮음(3) — BE sortBy=priority, sortDir=ASC */
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [listClientFilter, setListClientFilter] = useState<{
    clientId: number;
    code: string;
    name: string;
  } | null>(null);
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchResults, setClientSearchResults] = useState<ClientResponse[]>(
    []
  );
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const clientFilterRef = useRef<HTMLDivElement>(null);
  const clientSearchInputRef = useRef<HTMLInputElement>(null);
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [data, setData] = useState<{
    content: JobSummaryResponse[];
    totalPages: number;
    totalElements: number;
    size: number;
    number: number;
    first: boolean;
    last: boolean;
  } | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queueCounts, setQueueCounts] = useState<
    Partial<Record<OfficeJobsQueueKey, number>>
  >({});
  const [queueCountsLoading, setQueueCountsLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selectedJobIds, setSelectedJobIds] = useState<number[]>([]);
  const [isBatchApproving, setIsBatchApproving] = useState(false);
  const [rejectTargetJob, setRejectTargetJob] = useState<JobSummaryResponse | null>(
    null
  );
  const [rejectReasonDetail, setRejectReasonDetail] = useState("");
  const [isRejectSubmitting, setIsRejectSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
    failedJobIds?: number[];
  } | null>(null);

  const sortDirParam = sortDir === "asc" ? "ASC" : "DESC";
  const queueParam = searchParams.get("queue");
  const activeQueue = parseOfficeJobsQueueKey(queueParam);
  const isReviewQueue = activeQueue === "review";
  const isAllActiveQueue = activeQueue === "all_active";
  const activeStatusFilter = isAllActiveQueue ? statusFilter : "";
  const selectedStatuses = useMemo(
    () =>
      isAllActiveQueue
        ? activeStatusFilter
          ? [activeStatusFilter]
          : OFFICE_JOBS_ACTIVE_STATUSES
        : [OFFICE_JOBS_QUEUE_STATUS_BY_KEY[activeQueue]],
    [activeQueue, activeStatusFilter, isAllActiveQueue]
  );

  useEffect(() => {
    if (queueParam === activeQueue) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("queue", activeQueue);
    router.replace(`${pathname}?${next.toString()}`);
  }, [activeQueue, pathname, queueParam, router, searchParams]);

  useEffect(() => {
    if (!isAllActiveQueue && statusFilter) {
      setStatusFilter("");
      setPage(0);
    }
  }, [isAllActiveQueue, statusFilter]);

  useEffect(() => {
    getCategoryList()
      .then((list) => setCategoryOptions(activeCategoriesSorted(list)))
      .catch(() => setCategoryOptions([]));
  }, []);

  useEffect(() => {
    if (!clientSearchOpen) return;
    const t = setTimeout(() => {
      const q = clientSearchQuery.trim();
      setClientSearchLoading(true);
      searchClients({ q: q || undefined, size: 25 })
        .then((pageRes) => setClientSearchResults(pageRes.content ?? []))
        .catch(() => setClientSearchResults([]))
        .finally(() => setClientSearchLoading(false));
    }, 320);
    return () => clearTimeout(t);
  }, [clientSearchQuery, clientSearchOpen]);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (
        clientFilterRef.current &&
        !clientFilterRef.current.contains(e.target as Node)
      ) {
        setClientSearchOpen(false);
        setClientSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    if (!clientSearchOpen) return;
    const id = requestAnimationFrame(() =>
      clientSearchInputRef.current?.focus()
    );
    return () => cancelAnimationFrame(id);
  }, [clientSearchOpen]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getJobs({
      page,
      size: PAGE_SIZE,
      sortBy,
      sortDir: sortDirParam,
      status: selectedStatuses,
      priority: priorityFilter || undefined,
      category: categoryFilter !== "" ? categoryFilter : undefined,
      keyword: appliedKeyword.trim() || undefined,
      clientId: listClientFilter?.clientId,
    })
      .then((res) => {
        setData({
          content: res.content,
          totalPages: res.totalPages,
          totalElements: res.totalElements,
          size: res.size,
          number: res.number,
          first: res.first,
          last: res.last,
        });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load jobs.");
      })
      .finally(() => setLoading(false));
  }, [
    page,
    sortBy,
    sortDir,
    selectedStatuses,
    priorityFilter,
    categoryFilter,
    appliedKeyword,
    listClientFilter?.clientId,
    reloadNonce,
  ]);

  useEffect(() => {
    let cancelled = false;
    setQueueCountsLoading(true);
    Promise.allSettled(
      OFFICE_JOBS_QUEUE_KEYS.map(async (queueKey) => {
        const res = await getJobs({
          page: 0,
          size: 1,
          status:
            queueKey === "all_active"
              ? OFFICE_JOBS_ACTIVE_STATUSES
              : [OFFICE_JOBS_QUEUE_STATUS_BY_KEY[queueKey]],
          priority: priorityFilter || undefined,
          category: categoryFilter !== "" ? categoryFilter : undefined,
          keyword: appliedKeyword.trim() || undefined,
          clientId: listClientFilter?.clientId,
        });
        return { queueKey, total: res.totalElements };
      })
    )
      .then((results) => {
        if (cancelled) return;
        const next: Partial<Record<OfficeJobsQueueKey, number>> = {};
        results.forEach((result) => {
          if (result.status !== "fulfilled") return;
          next[result.value.queueKey] = result.value.total;
        });
        setQueueCounts(next);
      })
      .finally(() => {
        if (!cancelled) setQueueCountsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    priorityFilter,
    categoryFilter,
    appliedKeyword,
    listClientFilter?.clientId,
    reloadNonce,
  ]);

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start = data ? data.number * data.size + 1 : 0;
  const end = data
    ? Math.min((data.number + 1) * data.size, data.totalElements)
    : 0;

  useEffect(() => {
    setSelectedJobIds([]);
  }, [content.length, page, isReviewQueue, activeQueue]);

  const triggerReload = () => setReloadNonce((prev) => prev + 1);

  const selectedIdSet = useMemo(() => new Set(selectedJobIds), [selectedJobIds]);
  const selectedJobsOnPage = useMemo(
    () => content.filter((job) => selectedIdSet.has(job.jobId)),
    [content, selectedIdSet]
  );
  const isAllSelectedOnPage =
    isReviewQueue &&
    content.length > 0 &&
    content.every((job) => selectedIdSet.has(job.jobId));

  const parseFailedJobIds = (value: unknown): number[] => {
    if (!value || typeof value !== "object") return [];
    const failed = (value as { failedJobIds?: unknown }).failedJobIds;
    if (!Array.isArray(failed)) return [];
    return failed
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0);
  };

  const resolveExpectedUpdatedAt = async (job: JobSummaryResponse) => {
    if (job.updatedAt && job.updatedAt.trim()) return job.updatedAt;
    const latest = await getJob(job.jobId);
    if (!latest.updatedAt?.trim()) {
      throw new Error("Unable to resolve expectedUpdatedAt.");
    }
    return latest.updatedAt;
  };

  const toggleSelectOne = (jobId: number) => {
    setSelectedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId]
    );
  };

  const toggleSelectAllOnPage = () => {
    if (isAllSelectedOnPage) {
      setSelectedJobIds([]);
      return;
    }
    setSelectedJobIds(content.map((job) => job.jobId));
  };

  const handleApproveSelected = async () => {
    if (!isReviewQueue || selectedJobsOnPage.length === 0 || isBatchApproving) return;
    setFeedback(null);
    setIsBatchApproving(true);
    try {
      const uniqueJobs = Array.from(
        new Map(selectedJobsOnPage.map((job) => [job.jobId, job])).values()
      );
      const items = await Promise.all(
        uniqueJobs.map(async (job) => ({
          jobId: job.jobId,
          expectedUpdatedAt: await resolveExpectedUpdatedAt(job),
        }))
      );
      await approveJobsReviewBatch({ items });
      setFeedback({
        tone: "success",
        message: `${items.length} job(s) approved in review queue.`,
      });
      setSelectedJobIds([]);
      triggerReload();
    } catch (err) {
      if (
        err instanceof OfficeApiError &&
        err.code === REVIEW_APPROVE_CONFLICT_CODE
      ) {
        setFeedback({
          tone: "error",
          message: err.message || "Review approve conflict occurred.",
          failedJobIds: parseFailedJobIds(err.result),
        });
      } else {
        setFeedback({
          tone: "error",
          message: err instanceof Error ? err.message : "Failed to approve jobs.",
        });
      }
      triggerReload();
    } finally {
      setIsBatchApproving(false);
    }
  };

  const openRejectModal = (job: JobSummaryResponse) => {
    setRejectTargetJob(job);
    setRejectReasonDetail("");
    setFeedback(null);
  };

  const closeRejectModal = () => {
    if (isRejectSubmitting) return;
    setRejectTargetJob(null);
    setRejectReasonDetail("");
  };

  const handleRejectSubmit = async () => {
    const target = rejectTargetJob;
    const reasonDetail = rejectReasonDetail.trim();
    if (!target || !reasonDetail || isRejectSubmitting) return;
    setIsRejectSubmitting(true);
    setFeedback(null);
    try {
      const expectedUpdatedAt = await resolveExpectedUpdatedAt(target);
      await rejectJobReview(target.jobId, {
        reasonType: REVIEW_REJECT_REASON_TYPE,
        reasonDetail,
        expectedUpdatedAt,
      });
      setFeedback({
        tone: "success",
        message: `Job #${target.jobId} rejected and moved to in progress.`,
      });
      setRejectTargetJob(null);
      setRejectReasonDetail("");
      setSelectedJobIds((prev) => prev.filter((id) => id !== target.jobId));
      triggerReload();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to reject review.",
      });
      triggerReload();
    } finally {
      setIsRejectSubmitting(false);
    }
  };

  const selectQueue = (queueKey: OfficeJobsQueueKey) => {
    if (queueKey === activeQueue) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("queue", queueKey);
    router.push(`${pathname}?${next.toString()}`);
    setPage(0);
  };

  const handleSort = (field: OfficeJobListSortBy) => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir(field === "priority" ? "asc" : "desc");
    }
    setPage(0);
  };

  const applyFilters = () => {
    setAppliedKeyword(keyword);
    setPage(0);
  };

  const SortableTh = ({
    field,
    label,
  }: {
    field: OfficeJobListSortBy;
    label: string;
  }) => (
    <th className="px-4 py-3 font-medium text-slate-700">
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex items-center gap-1 hover:text-slate-900"
        aria-label={`Sort by ${label} ${sortBy === field ? (sortDir === "asc" ? "ascending" : "descending") : ""}`}
      >
        {label}
        {sortBy === field ? (
          sortDir === "asc" ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        )}
      </button>
    </th>
  );

  const formatDate = (s: string | null) => {
    if (!s) return "—";
    try {
      const d = new Date(s);
      return d.toLocaleDateString("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      return s;
    }
  };

  const formatDateTime = (s: string | null) => {
    if (!s) return "—";
    try {
      const d = new Date(s);
      return d.toLocaleString("en-GB", {
        dateStyle: "short",
        timeStyle: "short",
      });
    } catch {
      return s;
    }
  };

  const formatProgress = (rate: number) => {
    if (!Number.isFinite(rate)) return "—";
    return `${Math.round(rate)}%`;
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        <p className="font-medium">Error</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Jobs
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
            Dashboard for jobs currently in progress.
          </p>
        </div>
        <Link
          href="/office/jobs/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New Job
        </Link>
      </div>

      <div className="mb-4 flex justify-end">
        <div
          role="tablist"
          aria-label="Jobs queue tabs"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {OFFICE_JOBS_QUEUE_KEYS.map((queueKey) => {
            const isActive = queueKey === activeQueue;
            const count = queueCounts[queueKey];
            const countLabel =
              queueCountsLoading && count == null
                ? "..."
                : count == null
                  ? "-"
                  : String(count);
            return (
              <button
                key={queueKey}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectQueue(queueKey)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#0070ba] text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {OFFICE_JOBS_QUEUE_LABEL_BY_KEY[queueKey]} ({countLabel})
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters — Priority → Status(All Active) → Client → Category */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="min-w-[140px]">
          <label
            htmlFor="filter-priority"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Priority
          </label>
          <select
            id="filter-priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {isAllActiveQueue ? (
          <div className="min-w-[150px]">
            <label
              htmlFor="filter-status"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              <option value="">All statuses</option>
              {ALL_ACTIVE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div
          ref={clientFilterRef}
          className="relative min-w-[220px] max-w-[min(100%,280px)]"
        >
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Client
          </span>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              id="filter-client"
              aria-expanded={clientSearchOpen}
              aria-haspopup="listbox"
              onClick={() => setClientSearchOpen((o) => !o)}
              className="flex min-h-[38px] flex-1 items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
            >
              <span
                className={
                  listClientFilter ? "truncate font-medium" : "text-slate-400"
                }
              >
                {listClientFilter
                  ? `${listClientFilter.code} — ${listClientFilter.name}`
                  : "All clients"}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${clientSearchOpen ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            {listClientFilter ? (
              <button
                type="button"
                onClick={() => {
                  setListClientFilter(null);
                  setClientSearchQuery("");
                  setClientSearchOpen(false);
                  setPage(0);
                }}
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                aria-label="Clear client filter"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {clientSearchOpen && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
              <div className="border-b border-slate-100 p-1.5">
                <input
                  ref={clientSearchInputRef}
                  type="search"
                  value={clientSearchQuery}
                  onChange={(e) => setClientSearchQuery(e.target.value)}
                  placeholder="Search by code or name…"
                  autoComplete="off"
                  aria-controls="job-list-client-results"
                  className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                />
              </div>
              <ul
                id="job-list-client-results"
                role="listbox"
                aria-label="Clients"
                className="max-h-48 overflow-y-auto py-1"
              >
                {clientSearchLoading ? (
                  <li className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    Searching…
                  </li>
                ) : clientSearchResults.length === 0 ? (
                  <li className="px-3 py-3 text-sm text-slate-500">
                    No clients match. Try another search.
                  </li>
                ) : (
                  clientSearchResults.map((c) => (
                    <li key={c.clientId} role="presentation">
                      <button
                        type="button"
                        role="option"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setListClientFilter({
                            clientId: c.clientId,
                            code: c.code,
                            name: c.name,
                          });
                          setClientSearchQuery("");
                          setClientSearchOpen(false);
                          setPage(0);
                        }}
                        className="flex w-full px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                      >
                        <span className="font-medium text-slate-900">{c.code}</span>
                        <span className="ml-2 truncate text-slate-600">{c.name}</span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>
        <div className="min-w-[160px]">
          <label
            htmlFor="filter-category"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Category
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__manage__") {
                openManageCategories((list) => {
                  const active = activeCategoriesSorted(list);
                  setCategoryOptions(active);
                  setCategoryFilter((prev) => {
                    if (prev && !active.some((c) => c.code === prev)) {
                      setPage(0);
                      return "";
                    }
                    return prev;
                  });
                });
                return;
              }
              setCategoryFilter(v);
              setPage(0);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
          >
            <option value="">All categories</option>
            {categoryOptions.map((c) => (
              <option key={c.categoryId} value={c.code}>
                {c.name}
              </option>
            ))}
            <option value="__manage__">Manage categories…</option>
          </select>
        </div>
        <div className="min-w-[220px] flex-1 basis-[200px]">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Keyword
          </span>
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              id="filter-keyword"
              type="search"
              placeholder="Job no. or remarks…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              aria-label="Search by job number or remarks"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={applyFilters}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0070ba] focus:ring-offset-2"
        >
          Apply
        </button>
      </div>

      {feedback ? (
        <div
          className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <p className="font-medium">{feedback.message}</p>
          {feedback.failedJobIds && feedback.failedJobIds.length > 0 ? (
            <p className="mt-1">
              Failed jobIds: {feedback.failedJobIds.join(", ")}
            </p>
          ) : null}
        </div>
      ) : null}

      {isReviewQueue ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isAllSelectedOnPage}
              onChange={toggleSelectAllOnPage}
              className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
              disabled={content.length === 0 || isBatchApproving}
            />
            Select all on page
          </label>
          <span className="text-sm text-slate-500">
            {selectedJobsOnPage.length} selected
          </span>
          <button
            type="button"
            onClick={handleApproveSelected}
            disabled={selectedJobsOnPage.length === 0 || isBatchApproving}
            className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:pointer-events-none disabled:opacity-60"
          >
            {isBatchApproving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Approve selected
          </button>
        </div>
      ) : null}

      {content.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-12 text-center">
          <Briefcase className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700">No jobs yet</p>
          <p className="mt-1 text-sm text-slate-500">
            {activeStatusFilter ||
            priorityFilter ||
            categoryFilter ||
            appliedKeyword ||
            listClientFilter
              ? "No jobs match your filters. Try changing or clearing filters."
              : "Create your first job."}
          </p>
          <Link
            href="/office/jobs/new"
            className="mt-4 inline-flex items-center gap-2 text-[#0070ba] hover:underline"
          >
            <Plus className="h-4 w-4" />
            New Job
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-300">
                  <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">
                    #
                  </th>
                  {isReviewQueue ? (
                    <th className="w-10 px-2 py-3 text-center text-xs font-medium text-slate-500">
                      <span className="sr-only">Select</span>
                    </th>
                  ) : null}
                  <SortableTh field="priority" label="Priority" />
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Status
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Job No.
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Order No.
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Client
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">Bay</th>
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Order at
                  </th>
                  <SortableTh field="dueDate" label="Est. delivery" />
                  <SortableTh field="createdAt" label="Created" />
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Progress
                  </th>
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {content.map((job, i) => (
                  <tr
                    key={job.jobId}
                    className={`border-b border-slate-200 last:border-b-0 hover:bg-slate-50 ${
                      selectedIdSet.has(job.jobId) ? "bg-blue-50/60" : ""
                    }`}
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {page * PAGE_SIZE + i + 1}
                    </td>
                    {isReviewQueue ? (
                      <td className="w-10 px-2 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIdSet.has(job.jobId)}
                          onChange={() => toggleSelectOne(job.jobId)}
                          className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                          disabled={isBatchApproving}
                          aria-label={`Select job ${job.jobNo}`}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <span
                        className={
                          isUrgentJobListPriority(job.priority)
                            ? "font-medium text-red-600"
                            : "text-slate-600"
                        }
                      >
                        {formatJobListPriority(job.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${getOfficeJobStatusBadgeClass(job.status)}`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {job.jobNo}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.orderNo ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.clientName ?? `#${job.clientId}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.bayNumber ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(job.orderAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(job.estimateDelivery)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDateTime(job.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatProgress(job.progressRate)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {isReviewQueue ? (
                          <button
                            type="button"
                            onClick={() => openRejectModal(job)}
                            className="inline-flex items-center rounded-md border border-red-200 px-2 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                            disabled={isRejectSubmitting}
                          >
                            Reject
                          </button>
                        ) : null}
                        <Link
                          href={`/office/jobs/${job.jobId}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                          title="View detail"
                        >
                          <ExternalLink className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">Detail</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3">
              <p className="text-sm text-slate-600">
                {totalElements > 0 ? `${start}–${end} of ${totalElements}` : "0"}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={data?.first}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="text-sm text-slate-600">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={data?.last}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {rejectTargetJob ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Reject review</h2>
            <p className="mt-1 text-sm text-slate-600">
              Job <span className="font-medium">{rejectTargetJob.jobNo}</span> will
              move back to in progress.
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Reason detail
            </label>
            <textarea
              value={rejectReasonDetail}
              onChange={(e) => setRejectReasonDetail(e.target.value)}
              rows={5}
              maxLength={2000}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              placeholder="Enter reject reason"
            />
            <p className="mt-1 text-right text-xs text-slate-500">
              {rejectReasonDetail.length}/2000
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeRejectModal}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                disabled={isRejectSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRejectSubmit}
                disabled={!rejectReasonDetail.trim() || isRejectSubmitting}
                className="inline-flex items-center gap-2 rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:pointer-events-none disabled:opacity-60"
              >
                {isRejectSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Submit reject
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function OfficeJobsListPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[240px] items-center justify-center">
          <p className="text-slate-500">Loading...</p>
        </div>
      }
    >
      <OfficeJobsListPageContent />
    </Suspense>
  );
}
