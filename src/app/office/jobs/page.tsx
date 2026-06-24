"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import DOMPurify from "dompurify";
import {
  Plus,
  Briefcase,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ClipboardList,
  ExternalLink,
  Loader2,
  Upload,
  X,
  Check,
} from "lucide-react";
import {
  BtnBold,
  BtnItalic,
  BtnLink,
  BtnNumberedList,
  BtnStyles,
  BtnUnderline,
  BtnBulletList,
  Editor,
  EditorProvider,
  Toolbar,
} from "react-simple-wysiwyg";
import {
  approveJobsReviewBatch,
  deleteJobInvoiceDocument,
  getJob,
  getJobInvoiceDocuments,
  getJobs,
  getOfficeJobsSummary,
  markJobsInvoiceBatch,
  rejectJobReview,
  sendJobInvoicesMail,
  skipJobInvoice,
  uploadJobInvoiceDocuments,
} from "@/lib/api/jobs";
import { OfficeApiError } from "@/lib/api/office";
import {
  JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
  tryApplyInvoiceVersionConflict,
} from "@/lib/office/jobInvoiceDocumentsVersionConflict";
import {
  INVOICE_UPLOAD_LIMITS_HINT,
  validateInvoiceUploadFiles,
} from "@/lib/office/invoiceDocumentLimits";
import {
  INVOICE_MAIL_SUBJECT_MAX,
  buildInvoiceMailBodyHtml,
  buildInvoiceMailSubject,
  validateInvoiceMailBodyHtml,
  validateInvoiceMailSubject,
} from "@/lib/office/invoiceMailTemplate";
import { getCategoryList } from "@/lib/api/categories";
import { getClientUsers, searchClients } from "@/lib/api/clients";
import type {
  JobInvoiceDocumentItem,
  JobInvoiceMarkBatchResultJob,
  JobInvoiceSendMailItem,
  JobSummaryResponse,
  OfficeJobListSortBy,
  OfficeJobsSummaryResponse,
} from "@/types/job";
import type { CategoryResponse } from "@/types/category";
import type { ClientResponse } from "@/types/client";
import type { UserListResponse } from "@/types/user";
import {
  OFFICE_JOB_STATUS_LABEL,
  JOB_LIST_PRIORITY_FILTER_OPTIONS,
  formatJobListPriority,
  getJobListPriorityCellClass,
  getJobListPriorityRowClass,
  normalizeOfficeJobStatus,
} from "@/constants/job";
import {
  OFFICE_JOBS_ACTIVE_STATUSES,
  OFFICE_JOBS_QUEUE_KEYS,
  OFFICE_JOBS_QUEUE_LABEL_BY_KEY,
  officeJobsSummaryCountForQueue,
  parseOfficeJobsQueueKey,
  resolveOfficeJobsActiveListStatuses,
  type OfficeJobsQueueKey,
} from "@/constants/officeJobsQueue";
import {
  OFFICE_JOB_LIST_SCOPE,
  OFFICE_JOB_LIST_ACTIVE_DEFAULT_SORT,
} from "@/constants/officeJobList";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";
import { OfficeJobListProductionCell } from "@/app/office/jobs/_components/OfficeJobListProductionCell";
import {
  OfficeJobPickupScheduleStatusBadge,
  resolveOfficeJobPickupScheduleBadgeKind,
} from "@/app/office/jobs/_components/OfficeJobPickupScheduleStatusBadge";
import { OfficePickupSignatureQueueList } from "@/app/office/pickups/queue/_components/OfficePickupSignatureQueueList";
import {
  OfficeJobPickupSchedulePanel,
  type OfficeJobPickupSchedulePanelJob,
} from "@/app/office/jobs/_components/pickup-schedule/OfficeJobPickupSchedulePanel";
import { findOfficePickupRequestById } from "@/lib/api/findOfficePickupRequest";
import {
  parseOfficePickupQueuePanelParams,
} from "@/lib/office/officePickupQueueHref";
import { OpenIssueBadge } from "@/components/issues/OpenIssueBadge";
import { OfficePickupBulkReviewModal } from "@/app/office/pickup-requests/_components/OfficePickupBulkReviewModal";
import {
  officePickupBulkSnapshotFromJobSummary,
  type OfficePickupBulkReviewItemSnapshot,
} from "@/app/office/pickup-requests/_components/officePickupBulkReviewTypes";
import {
  PICKUP_BATCH_MAX_ITEMS,
  isPickupBatchSelectionAtLimit,
} from "@/lib/pickup/pickupBatchError";

const PAGE_SIZE = 20;
const JOB_LIST_FEEDBACK_AUTO_DISMISS_MS = 5000;
type SortDir = "asc" | "desc";
const REVIEW_REJECT_REASON_TYPE = "REVIEW_REJECT";
const REVIEW_APPROVE_CONFLICT_CODE = "JOB409_BATCH_REVIEW_APPROVE";
const INVOICE_MARK_CONFLICT_CODE = "JOB409_BATCH_INVOICE_MARK";
/** 인보이스 메일: 선택 Job이 서로 다른 고객사일 때(백엔드 JOB403_INVOICE_MAIL_CLIENT 대응) */
const INVOICE_MAIL_CLIENT_MISMATCH_MESSAGE =
  "Invoice email can only be sent for jobs belonging to the same client. Select jobs for one client only.";

type PendingInvoiceMailGroup = {
  clientId: number;
  clientName: string;
  jobs: JobSummaryResponse[];
  expectedUpdatedAtByJobId: Record<number, string>;
};

function buildPendingInvoiceMailGroups(
  jobs: JobSummaryResponse[],
  expectedUpdatedAtByJobId: Record<number, string>
): PendingInvoiceMailGroup[] {
  const byClientId = new Map<number, JobSummaryResponse[]>();
  for (const job of jobs) {
    const existing = byClientId.get(job.clientId);
    if (existing) {
      existing.push(job);
    } else {
      byClientId.set(job.clientId, [job]);
    }
  }
  return Array.from(byClientId.entries()).map(([clientId, clientJobs]) => {
    const overrides: Record<number, string> = {};
    for (const job of clientJobs) {
      const updatedAt = expectedUpdatedAtByJobId[job.jobId];
      if (updatedAt?.trim()) {
        overrides[job.jobId] = updatedAt.trim();
      }
    }
    const first = clientJobs[0];
    return {
      clientId,
      clientName: first.clientName?.trim() || `#${clientId}`,
      jobs: clientJobs,
      expectedUpdatedAtByJobId: overrides,
    };
  });
}

const PRIORITY_OPTIONS = JOB_LIST_PRIORITY_FILTER_OPTIONS;
const ALL_ACTIVE_STATUS_OPTIONS = OFFICE_JOBS_ACTIVE_STATUSES.map((status) => ({
  value: status,
  label: OFFICE_JOB_STATUS_LABEL[status],
}));

function getOfficeJobStatusBadgeClass(_status: string): string {
  return "bg-slate-100 text-slate-700";
}

function activeCategoriesSorted(list: CategoryResponse[]) {
  return list
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function jobToPickupPanelJob(job: JobSummaryResponse): OfficeJobPickupSchedulePanelJob {
  return {
    jobId: job.jobId,
    jobNo: job.jobNo,
    clientName: job.clientName,
  };
}

function sanitizeInvoiceBodyHtml(html: string): string {
  /** `dompurify`는 Node(SSR)에서 `sanitize` 없이 스텁만 노출됨 — 클라이언트에서만 실제 정화 */
  const purify = DOMPurify as {
    sanitize?: (dirty: string, cfg: import("dompurify").Config) => string;
  };
  if (typeof purify.sanitize !== "function") {
    return "";
  }
  return purify
    .sanitize(html, {
      ALLOWED_TAGS: [
        "p",
        "br",
        "strong",
        "b",
        "em",
        "i",
        "u",
        "ul",
        "ol",
        "li",
        "a",
        "span",
        "div",
      ],
      ALLOWED_ATTR: ["href", "target", "rel"],
    })
    .trim();
}

function OfficeJobsListPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openManageCategories } = useOfficeCategoryModal();
  const [page, setPage] = useState(0);
  const [manualSort, setManualSort] = useState<{
    sortBy: OfficeJobListSortBy;
    sortDir: SortDir;
  } | null>(null);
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
  const [jobsSummary, setJobsSummary] = useState<OfficeJobsSummaryResponse | null>(
    null
  );
  const [queueCountsLoading, setQueueCountsLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selectedJobIds, setSelectedJobIds] = useState<number[]>([]);
  const [isBatchApproving, setIsBatchApproving] = useState(false);
  const [isBatchMarkingInvoiced, setIsBatchMarkingInvoiced] = useState(false);
  const [skipTargetJob, setSkipTargetJob] = useState<JobSummaryResponse | null>(null);
  const [skipReasonType, setSkipReasonType] = useState("");
  const [skipReasonDetail, setSkipReasonDetail] = useState("");
  const [isSkipSubmitting, setIsSkipSubmitting] = useState(false);
  const [sendTargetJobs, setSendTargetJobs] = useState<JobSummaryResponse[]>([]);
  const [sendInvoiceByJobId, setSendInvoiceByJobId] = useState<
    Record<number, { documents: JobInvoiceDocumentItem[]; updatedAt: string }>
  >({});
  /** mark-batch 직후 등 send-mail의 expectedUpdatedAt을 문서 API보다 우선할 때 */
  const [sendMailExpectedUpdatedAtOverrideByJobId, setSendMailExpectedUpdatedAtOverrideByJobId] =
    useState<Record<number, string> | null>(null);
  const [sendInvoiceDocsLoading, setSendInvoiceDocsLoading] = useState(false);
  /** mark-batch 성공 후 고객사별로 메일 compose 배너를 표시 */
  const [pendingInvoiceMailGroups, setPendingInvoiceMailGroups] = useState<
    PendingInvoiceMailGroup[]
  >([]);
  /** pending 배너에서 Compose로 연 send 모달 — 닫을 때 해당 고객사 그룹만 제거 */
  const [pendingMailComposeClientId, setPendingMailComposeClientId] = useState<
    number | null
  >(null);
  const [sendRecipientMode, setSendRecipientMode] = useState<"user" | "email">("user");
  const [sendRecipientUserId, setSendRecipientUserId] = useState("");
  const [sendRecipientEmail, setSendRecipientEmail] = useState("");
  const [sendSubject, setSendSubject] = useState("");
  const [sendBodyHtml, setSendBodyHtml] = useState("");
  const [uploadingInvoiceDocs, setUploadingInvoiceDocs] = useState(false);
  const [deletingInvoiceDocumentId, setDeletingInvoiceDocumentId] = useState<number | null>(null);
  const [sendRecipientOptions, setSendRecipientOptions] = useState<UserListResponse[]>([]);
  const [sendRecipientLoading, setSendRecipientLoading] = useState(false);
  const [isSendSubmitting, setIsSendSubmitting] = useState(false);
  const sendFilesInputRef = useRef<HTMLInputElement>(null);
  const [invoiceUploadModalJob, setInvoiceUploadModalJob] =
    useState<JobSummaryResponse | null>(null);
  const [invoiceUploadDocuments, setInvoiceUploadDocuments] = useState<
    JobInvoiceDocumentItem[]
  >([]);
  const [invoiceUploadDocsLoading, setInvoiceUploadDocsLoading] = useState(false);
  const [invoiceUploadExpectedUpdatedAt, setInvoiceUploadExpectedUpdatedAt] = useState<
    string | null
  >(null);
  const [invoiceUploadUploading, setInvoiceUploadUploading] = useState(false);
  const [invoiceUploadDeletingId, setInvoiceUploadDeletingId] = useState<number | null>(
    null
  );
  const invoiceListUploadInputRef = useRef<HTMLInputElement>(null);
  const [rejectTargetJob, setRejectTargetJob] = useState<JobSummaryResponse | null>(
    null
  );
  const [rejectReasonDetail, setRejectReasonDetail] = useState("");
  const [isRejectSubmitting, setIsRejectSubmitting] = useState(false);
  const [pickupPanelJob, setPickupPanelJob] =
    useState<OfficeJobPickupSchedulePanelJob | null>(null);
  const [pickupPanelInitialRequestId, setPickupPanelInitialRequestId] = useState<
    number | null
  >(null);
  const [selectedBulkPickupItems, setSelectedBulkPickupItems] = useState<
    Map<number, OfficePickupBulkReviewItemSnapshot>
  >(() => new Map());
  const [pickupBulkReviewOpen, setPickupBulkReviewOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
    failedJobIds?: number[];
  } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(() => {
      setFeedback(null);
    }, JOB_LIST_FEEDBACK_AUTO_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [feedback]);

  useEffect(() => {
    if (searchParams.get("jobDeleted") !== "1") return;
    setFeedback({
      tone: "success",
      message: "Job deleted.",
    });
    const next = new URLSearchParams(searchParams.toString());
    next.delete("jobDeleted");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const queueParam = searchParams.get("queue");
  const activeQueue = parseOfficeJobsQueueKey(queueParam);
  const isPickupQueue = activeQueue === "pickup";
  const isReviewQueue = activeQueue === "review";
  const isInvoiceQueue = activeQueue === "invoice";
  const isSelectableQueue = isReviewQueue || isInvoiceQueue;
  const isAllActiveQueue = activeQueue === "all_active";
  const isHandoffQueue = activeQueue === "handoff";
  const { pickupJobId, pickupRequestId } = useMemo(
    () => parseOfficePickupQueuePanelParams(searchParams),
    [searchParams]
  );
  const activeStatusFilter = isAllActiveQueue ? statusFilter : "";
  const listStatuses = useMemo(
    () => resolveOfficeJobsActiveListStatuses(activeQueue, activeStatusFilter),
    [activeQueue, activeStatusFilter]
  );

  const listSortParams = useMemo(() => {
    if (manualSort) {
      return {
        sortBy: manualSort.sortBy,
        sortDir: manualSort.sortDir === "asc" ? "ASC" : "DESC",
      };
    }
    return { ...OFFICE_JOB_LIST_ACTIVE_DEFAULT_SORT };
  }, [manualSort]);

  const activeSortField = manualSort?.sortBy ?? null;
  const activeSortDir = manualSort?.sortDir ?? null;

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
    setPendingInvoiceMailGroups([]);
    setPendingMailComposeClientId(null);
  }, [activeQueue]);

  useEffect(() => {
    if (!invoiceUploadModalJob) return;
    let cancelled = false;
    setInvoiceUploadDocsLoading(true);
    getJobInvoiceDocuments(invoiceUploadModalJob.jobId)
      .then((res) => {
        if (cancelled) return;
        setInvoiceUploadDocuments(res.documents ?? []);
        if (res.updatedAt?.trim()) {
          setInvoiceUploadExpectedUpdatedAt(res.updatedAt);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setInvoiceUploadDocuments([]);
        setInvoiceUploadExpectedUpdatedAt(null);
      })
      .finally(() => {
        if (!cancelled) setInvoiceUploadDocsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [invoiceUploadModalJob]);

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
    if (isHandoffQueue) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    getJobs({
      scope: OFFICE_JOB_LIST_SCOPE.ACTIVE,
      page,
      size: PAGE_SIZE,
      ...listSortParams,
      ...(listStatuses?.length ? { status: listStatuses } : {}),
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
    listSortParams,
    listStatuses,
    priorityFilter,
    categoryFilter,
    appliedKeyword,
    listClientFilter?.clientId,
    reloadNonce,
    isHandoffQueue,
  ]);

  useEffect(() => {
    let cancelled = false;
    setQueueCountsLoading(true);
    getOfficeJobsSummary(
      listClientFilter?.clientId != null
        ? { clientId: listClientFilter.clientId }
        : undefined
    )
      .then((summary) => {
        if (!cancelled) setJobsSummary(summary);
      })
      .catch(() => {
        if (!cancelled) setJobsSummary(null);
      })
      .finally(() => {
        if (!cancelled) setQueueCountsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [listClientFilter?.clientId, reloadNonce]);

  const content = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;
  const start = data ? data.number * data.size + 1 : 0;
  const end = data
    ? Math.min((data.number + 1) * data.size, data.totalElements)
    : 0;

  const triggerReload = () => setReloadNonce((prev) => prev + 1);

  const syncPickupPanelSearchParams = useCallback(
    (jobId: number | null, requestId: number | null = null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (jobId != null && jobId > 0) {
        next.set("pickupJobId", String(jobId));
        if (requestId != null && requestId > 0) {
          next.set("pickupRequestId", String(requestId));
        } else {
          next.delete("pickupRequestId");
        }
      } else {
        next.delete("pickupJobId");
        next.delete("pickupRequestId");
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const openPickupPanel = useCallback(
    (job: JobSummaryResponse, requestId: number | null = null) => {
      setPickupPanelJob(jobToPickupPanelJob(job));
      setPickupPanelInitialRequestId(requestId);
      syncPickupPanelSearchParams(job.jobId, requestId);
    },
    [syncPickupPanelSearchParams]
  );

  const closePickupPanel = useCallback(() => {
    setPickupPanelJob(null);
    setPickupPanelInitialRequestId(null);
    syncPickupPanelSearchParams(null, null);
  }, [syncPickupPanelSearchParams]);

  const handlePickupPanelMutation = useCallback(
    (options?: { jobLeftQueue?: boolean }) => {
      triggerReload();
      if (options?.jobLeftQueue) {
        setFeedback({
          tone: "success",
          message:
            "Pickup schedule confirmed. The job has left the pickup queue.",
        });
        closePickupPanel();
      }
    },
    [closePickupPanel, triggerReload]
  );

  const clearPickupPanelInitialRequestId = useCallback(() => {
    setPickupPanelInitialRequestId(null);
    if (pickupPanelJob != null) {
      syncPickupPanelSearchParams(pickupPanelJob.jobId, null);
    }
  }, [pickupPanelJob, syncPickupPanelSearchParams]);

  useEffect(() => {
    if (!isPickupQueue) {
      if (pickupPanelJob != null) {
        setPickupPanelJob(null);
        setPickupPanelInitialRequestId(null);
      }
      return;
    }

    if (pickupJobId == null) {
      if (pickupRequestId != null) {
        let cancelled = false;
        findOfficePickupRequestById(pickupRequestId)
          .then((row) => {
            if (cancelled || !row) return;
            syncPickupPanelSearchParams(row.jobId, pickupRequestId);
          })
          .catch(() => {
            if (cancelled) return;
            setFeedback({
              tone: "error",
              message: `Pickup request #${pickupRequestId} could not be loaded.`,
            });
            syncPickupPanelSearchParams(null, null);
          });
        return () => {
          cancelled = true;
        };
      }

      if (pickupPanelJob != null) {
        setPickupPanelJob(null);
        setPickupPanelInitialRequestId(null);
      }
      return;
    }

    if (pickupPanelJob?.jobId === pickupJobId) {
      if (
        pickupRequestId != null &&
        pickupPanelInitialRequestId !== pickupRequestId
      ) {
        setPickupPanelInitialRequestId(pickupRequestId);
      }
      return;
    }

    const fromList = content.find((job) => job.jobId === pickupJobId);
    if (fromList) {
      setPickupPanelJob(jobToPickupPanelJob(fromList));
      setPickupPanelInitialRequestId(pickupRequestId);
      return;
    }

    let cancelled = false;
    getJob(pickupJobId)
      .then((detail) => {
        if (cancelled) return;
        setPickupPanelJob({
          jobId: detail.jobId,
          jobNo: detail.jobNo,
          clientName: null,
        });
        setPickupPanelInitialRequestId(pickupRequestId);
      })
      .catch(() => {
        if (cancelled) return;
        setFeedback({
          tone: "error",
          message: `Job #${pickupJobId} could not be loaded for the pickup panel.`,
        });
        syncPickupPanelSearchParams(null, null);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isPickupQueue,
    pickupJobId,
    pickupRequestId,
    content,
    pickupPanelJob?.jobId,
    pickupPanelInitialRequestId,
    syncPickupPanelSearchParams,
  ]);

  useEffect(() => {
    setSelectedJobIds([]);
  }, [content.length, page, isReviewQueue, activeQueue]);

  useEffect(() => {
    if (!isPickupQueue) {
      setSelectedBulkPickupItems(new Map());
      setPickupBulkReviewOpen(false);
    }
  }, [isPickupQueue]);

  const selectedIdSet = useMemo(() => new Set(selectedJobIds), [selectedJobIds]);
  const selectedJobsOnPage = useMemo(
    () => content.filter((job) => selectedIdSet.has(job.jobId)),
    [content, selectedIdSet]
  );
  const isAllSelectedOnPage =
    isSelectableQueue &&
    content.length > 0 &&
    content.every((job) => selectedIdSet.has(job.jobId));
  const isSelectionBusy = isReviewQueue
    ? isBatchApproving
    : isInvoiceQueue
      ? isBatchMarkingInvoiced
      : false;

  const selectedBulkPickupList = useMemo(
    () => Array.from(selectedBulkPickupItems.values()),
    [selectedBulkPickupItems]
  );
  const selectedBulkPickupCount = selectedBulkPickupList.length;
  const pickupBulkSelectableOnPage = useMemo(
    () => content.filter((job) => job.pendingPickupRequest != null),
    [content]
  );
  const isAllPickupBulkSelectedOnPage =
    isPickupQueue &&
    pickupBulkSelectableOnPage.length > 0 &&
    pickupBulkSelectableOnPage.every((job) =>
      selectedBulkPickupItems.has(job.jobId)
    );

  const togglePickupBulkSelectOne = useCallback((job: JobSummaryResponse) => {
    const snapshot = officePickupBulkSnapshotFromJobSummary(job);
    if (!snapshot) return;
    setSelectedBulkPickupItems((prev) => {
      const next = new Map(prev);
      if (next.has(job.jobId)) {
        next.delete(job.jobId);
        return next;
      }
      if (isPickupBatchSelectionAtLimit(next.size)) {
        return prev;
      }
      next.set(job.jobId, snapshot);
      return next;
    });
  }, []);

  const togglePickupBulkSelectAllOnPage = useCallback(() => {
    if (!isPickupQueue || pickupBulkSelectableOnPage.length === 0) return;
    setSelectedBulkPickupItems((prev) => {
      if (
        pickupBulkSelectableOnPage.every((job) => prev.has(job.jobId))
      ) {
        const next = new Map(prev);
        for (const job of pickupBulkSelectableOnPage) {
          next.delete(job.jobId);
        }
        return next;
      }
      const next = new Map(prev);
      for (const job of pickupBulkSelectableOnPage) {
        if (next.size >= PICKUP_BATCH_MAX_ITEMS) break;
        const snapshot = officePickupBulkSnapshotFromJobSummary(job);
        if (snapshot && !next.has(job.jobId)) {
          next.set(job.jobId, snapshot);
        }
      }
      return next;
    });
  }, [isPickupQueue, pickupBulkSelectableOnPage]);

  const parseFailedJobIds = (value: unknown): number[] => {
    if (!value || typeof value !== "object") return [];
    const failed = (value as { failedJobIds?: unknown }).failedJobIds;
    if (!Array.isArray(failed)) return [];
    return failed
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0);
  };

  const parseMarkBatchResultJobs = (value: unknown): JobInvoiceMarkBatchResultJob[] => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const jobs = (value as { jobs?: unknown }).jobs;
    if (!Array.isArray(jobs)) return [];
    const parsed: JobInvoiceMarkBatchResultJob[] = [];
    for (const row of jobs) {
      if (row == null || typeof row !== "object" || Array.isArray(row)) continue;
      const r = row as Record<string, unknown>;
      if (typeof r.jobId !== "number" || typeof r.updatedAt !== "string") continue;
      parsed.push({
        jobId: r.jobId,
        status: typeof r.status === "string" ? r.status : "",
        updatedAt: r.updatedAt,
      });
    }
    return parsed;
  };

  const schedulePendingInvoiceMailAfterMarkBatch = (
    uniqueJobs: JobSummaryResponse[],
    resultJobs: JobInvoiceMarkBatchResultJob[]
  ) => {
    const jobsForMail =
      resultJobs.length > 0
        ? uniqueJobs.filter((j) => resultJobs.some((r) => r.jobId === j.jobId))
        : uniqueJobs;
    const expectedUpdatedAtByJobId: Record<number, string> = {};
    for (const r of resultJobs) {
      if (r.updatedAt?.trim()) {
        expectedUpdatedAtByJobId[r.jobId] = r.updatedAt.trim();
      }
    }
    if (jobsForMail.length > 0) {
      setPendingInvoiceMailGroups(
        buildPendingInvoiceMailGroups(jobsForMail, expectedUpdatedAtByJobId)
      );
    } else {
      setPendingInvoiceMailGroups([]);
    }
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

  const handleMarkSelectedInvoiced = async () => {
    if (!isInvoiceQueue || selectedJobsOnPage.length === 0 || isBatchMarkingInvoiced) return;
    setFeedback(null);
    setIsBatchMarkingInvoiced(true);
    const uniqueJobs = Array.from(
      new Map(selectedJobsOnPage.map((job) => [job.jobId, job])).values()
    );
    try {
      const items = await Promise.all(
        uniqueJobs.map(async (job) => ({
          jobId: job.jobId,
          expectedUpdatedAt: await resolveExpectedUpdatedAt(job),
        }))
      );
      const markResponse = await markJobsInvoiceBatch({ items });
      schedulePendingInvoiceMailAfterMarkBatch(uniqueJobs, markResponse.jobs ?? []);
      setFeedback({
        tone: "success",
        message: `${items.length} job(s) marked as invoiced.`,
      });
      setSelectedJobIds([]);
      triggerReload();
    } catch (err) {
      if (
        err instanceof OfficeApiError &&
        err.code === INVOICE_MARK_CONFLICT_CODE
      ) {
        const resultJobs = parseMarkBatchResultJobs(err.result);
        if (resultJobs.length > 0) {
          schedulePendingInvoiceMailAfterMarkBatch(uniqueJobs, resultJobs);
        } else {
          setPendingInvoiceMailGroups([]);
        }
        const failedJobIds = parseFailedJobIds(err.result);
        const successCount = Math.max(0, selectedJobsOnPage.length - failedJobIds.length);
        setFeedback({
          tone: "error",
          message:
            successCount > 0
              ? `${successCount} job(s) processed, but some failed due to update conflict.`
              : err.message || "Invoice batch mark conflict occurred.",
          failedJobIds,
        });
      } else {
        setPendingInvoiceMailGroups([]);
        setFeedback({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Failed to mark jobs as invoiced.",
        });
      }
      triggerReload();
    } finally {
      setIsBatchMarkingInvoiced(false);
    }
  };

  const openRejectModal = (job: JobSummaryResponse) => {
    setRejectTargetJob(job);
    setRejectReasonDetail("");
    setFeedback(null);
  };

  const openSkipModal = (job: JobSummaryResponse) => {
    setSkipTargetJob(job);
    setSkipReasonType("");
    setSkipReasonDetail("");
    setFeedback(null);
  };

  const openSendModalForJobs = (
    jobs: JobSummaryResponse[],
    options?: { expectedUpdatedAtByJobId?: Record<number, string> }
  ) => {
    const unique = Array.from(new Map(jobs.map((j) => [j.jobId, j])).values());
    if (unique.length === 0) return;
    const clientIds = new Set(unique.map((j) => j.clientId));
    if (clientIds.size > 1) {
      setFeedback({
        tone: "error",
        message: INVOICE_MAIL_CLIENT_MISMATCH_MESSAGE,
      });
      return;
    }
    const overrides = options?.expectedUpdatedAtByJobId;
    const overrideMap =
      overrides && Object.keys(overrides).length > 0 ? { ...overrides } : null;
    setSendMailExpectedUpdatedAtOverrideByJobId(overrideMap);
    setSendTargetJobs(unique);
    setSendInvoiceByJobId({});
    setSendRecipientMode("user");
    setSendRecipientUserId("");
    setSendRecipientEmail("");
    const jobNos = unique.map((j) => j.jobNo);
    setSendSubject(buildInvoiceMailSubject(jobNos));
    setSendBodyHtml(buildInvoiceMailBodyHtml(jobNos));
    setFeedback(null);
  };

  const dismissPendingInvoiceMailGroup = (clientId: number) => {
    setPendingInvoiceMailGroups((prev) =>
      prev.filter((group) => group.clientId !== clientId)
    );
  };

  const openPendingInvoiceMailModal = (group: PendingInvoiceMailGroup) => {
    setPendingMailComposeClientId(group.clientId);
    openSendModalForJobs(group.jobs, {
      expectedUpdatedAtByJobId: group.expectedUpdatedAtByJobId,
    });
  };

  const closeSendModal = () => {
    if (isSendSubmitting) return;
    const composedClientId = pendingMailComposeClientId;
    setSendTargetJobs([]);
    setSendInvoiceByJobId({});
    setSendMailExpectedUpdatedAtOverrideByJobId(null);
    setSendRecipientMode("user");
    setSendRecipientUserId("");
    setSendRecipientEmail("");
    setSendSubject("");
    setSendBodyHtml("");
    setSendRecipientOptions([]);
    setSendRecipientLoading(false);
    setPendingMailComposeClientId(null);
    if (composedClientId != null) {
      setPendingInvoiceMailGroups((prev) =>
        prev.filter((group) => group.clientId !== composedClientId)
      );
    }
  };

  const closeSkipModal = () => {
    if (isSkipSubmitting) return;
    setSkipTargetJob(null);
    setSkipReasonType("");
    setSkipReasonDetail("");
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

  const handleSkipSubmit = async () => {
    const target = skipTargetJob;
    const reasonDetail = skipReasonDetail.trim();
    const reasonType = skipReasonType.trim();
    if (!target || !reasonDetail || isSkipSubmitting) return;
    if (reasonDetail.length > 2000) {
      setFeedback({
        tone: "error",
        message: "Reason detail must be at most 2000 characters.",
      });
      return;
    }
    if (reasonType.length > 20) {
      setFeedback({
        tone: "error",
        message: "Reason type must be at most 20 characters.",
      });
      return;
    }
    setIsSkipSubmitting(true);
    setFeedback(null);
    try {
      const expectedUpdatedAt = await resolveExpectedUpdatedAt(target);
      await skipJobInvoice(target.jobId, {
        reasonDetail,
        reasonType: reasonType || undefined,
        expectedUpdatedAt,
      });
      setFeedback({
        tone: "success",
        message: `Job #${target.jobId} skipped from invoice flow.`,
      });
      setSkipTargetJob(null);
      setSkipReasonType("");
      setSkipReasonDetail("");
      setSelectedJobIds((prev) => prev.filter((id) => id !== target.jobId));
      triggerReload();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to skip invoice.",
      });
      triggerReload();
    } finally {
      setIsSkipSubmitting(false);
    }
  };

  useEffect(() => {
    const first = sendTargetJobs[0];
    if (!first) return;
    setSendRecipientLoading(true);
    getClientUsers(first.clientId, { page: 0, size: 100, sort: "fullName,asc" })
      .then((res) => {
        const users = (res.content ?? []).filter((u) => u.isActive);
        setSendRecipientOptions(users);
      })
      .catch(() => setSendRecipientOptions([]))
      .finally(() => setSendRecipientLoading(false));
  }, [sendTargetJobs]);

  useEffect(() => {
    if (sendTargetJobs.length === 0) {
      setSendInvoiceByJobId({});
      setSendInvoiceDocsLoading(false);
      return;
    }
    let cancelled = false;
    setSendInvoiceDocsLoading(true);
    Promise.all(
      sendTargetJobs.map((j) =>
        getJobInvoiceDocuments(j.jobId).then((res) => ({
          jobId: j.jobId,
          documents: res.documents ?? [],
          updatedAt: res.updatedAt?.trim() ?? "",
        }))
      )
    )
      .then((rows) => {
        if (cancelled) return;
        const byJob: Record<
          number,
          { documents: JobInvoiceDocumentItem[]; updatedAt: string }
        > = {};
        for (const r of rows) {
          const override = sendMailExpectedUpdatedAtOverrideByJobId?.[r.jobId]?.trim();
          byJob[r.jobId] = {
            documents: r.documents,
            updatedAt: override || r.updatedAt,
          };
        }
        setSendInvoiceByJobId(byJob);
      })
      .catch(() => {
        if (cancelled) return;
        setSendInvoiceByJobId({});
      })
      .finally(() => {
        if (!cancelled) setSendInvoiceDocsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sendTargetJobs, sendMailExpectedUpdatedAtOverrideByJobId]);

  const clearSendMailExpectedOverrideForJob = (jobId: number) => {
    setSendMailExpectedUpdatedAtOverrideByJobId((prev) => {
      if (!prev || !(jobId in prev)) return prev;
      const next = { ...prev };
      delete next[jobId];
      return Object.keys(next).length > 0 ? next : null;
    });
  };

  const ensureSendExpectedUpdatedAtForJob = async (jobId: number): Promise<string> => {
    const override = sendMailExpectedUpdatedAtOverrideByJobId?.[jobId]?.trim();
    if (override) return override;
    const cached = sendInvoiceByJobId[jobId]?.updatedAt?.trim();
    if (cached) return cached;
    const job = sendTargetJobs.find((j) => j.jobId === jobId);
    if (!job) throw new Error("No target job selected.");
    const resolved = await resolveExpectedUpdatedAt(job);
    setSendInvoiceByJobId((prev) => ({
      ...prev,
      [jobId]: {
        documents: prev[jobId]?.documents ?? [],
        updatedAt: resolved,
      },
    }));
    return resolved;
  };

  const openInvoiceUploadModal = (job: JobSummaryResponse) => {
    setInvoiceUploadModalJob(job);
    setInvoiceUploadDocuments([]);
    setInvoiceUploadExpectedUpdatedAt(null);
    setFeedback(null);
  };

  const closeInvoiceUploadModal = () => {
    if (invoiceUploadUploading || invoiceUploadDeletingId != null) return;
    setInvoiceUploadModalJob(null);
    setInvoiceUploadDocuments([]);
    setInvoiceUploadExpectedUpdatedAt(null);
    if (invoiceListUploadInputRef.current) invoiceListUploadInputRef.current.value = "";
  };

  const ensureInvoiceUploadExpectedUpdatedAt = async (): Promise<string> => {
    if (!invoiceUploadModalJob) throw new Error("No job selected.");
    if (invoiceUploadExpectedUpdatedAt?.trim()) return invoiceUploadExpectedUpdatedAt;
    const resolved = await resolveExpectedUpdatedAt(invoiceUploadModalJob);
    setInvoiceUploadExpectedUpdatedAt(resolved);
    return resolved;
  };

  const handleInvoiceListModalUpload = async (files: FileList | null) => {
    if (!invoiceUploadModalJob || !files || invoiceUploadUploading) return;
    const fileRows = Array.from(files);
    const validationError = validateInvoiceUploadFiles(fileRows);
    if (validationError) {
      setFeedback({ tone: "error", message: validationError });
      return;
    }
    const jobId = invoiceUploadModalJob.jobId;
    setInvoiceUploadUploading(true);
    setFeedback(null);
    try {
      const expectedUpdatedAt = await ensureInvoiceUploadExpectedUpdatedAt();
      const result = await uploadJobInvoiceDocuments(jobId, fileRows, expectedUpdatedAt);
      let nextDocs = result.documents ?? [];
      if (nextDocs.length === 0) {
        try {
          const listed = await getJobInvoiceDocuments(jobId);
          nextDocs = listed.documents ?? [];
        } catch {
          /* keep [] */
        }
      }
      setInvoiceUploadDocuments(nextDocs);
      setInvoiceUploadExpectedUpdatedAt(result.updatedAt);
      triggerReload();
    } catch (err) {
      const synced = tryApplyInvoiceVersionConflict(err, jobId, (p) => {
        if (p.documents != null) setInvoiceUploadDocuments(p.documents);
        setInvoiceUploadExpectedUpdatedAt(p.updatedAt);
      });
      if (synced) {
        setFeedback({
          tone: "error",
          message: JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
        });
      } else {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Failed to upload invoice documents.",
        });
      }
      triggerReload();
    } finally {
      setInvoiceUploadUploading(false);
      if (invoiceListUploadInputRef.current) invoiceListUploadInputRef.current.value = "";
    }
  };

  const handleInvoiceListModalDelete = async (invoiceDocumentId: number) => {
    if (!invoiceUploadModalJob || invoiceUploadDeletingId != null) return;
    const jobId = invoiceUploadModalJob.jobId;
    setInvoiceUploadDeletingId(invoiceDocumentId);
    setFeedback(null);
    try {
      const expectedUpdatedAt = await ensureInvoiceUploadExpectedUpdatedAt();
      const result = await deleteJobInvoiceDocument(jobId, invoiceDocumentId, {
        expectedUpdatedAt,
      });
      let nextDocs = result.documents ?? [];
      if (nextDocs.length === 0) {
        try {
          const listed = await getJobInvoiceDocuments(jobId);
          nextDocs = listed.documents ?? [];
        } catch {
          /* keep mutation payload */
        }
      }
      setInvoiceUploadDocuments(nextDocs);
      setInvoiceUploadExpectedUpdatedAt(result.updatedAt);
      triggerReload();
    } catch (err) {
      const synced = tryApplyInvoiceVersionConflict(err, jobId, (p) => {
        if (p.documents != null) setInvoiceUploadDocuments(p.documents);
        setInvoiceUploadExpectedUpdatedAt(p.updatedAt);
      });
      if (synced) {
        setFeedback({
          tone: "error",
          message: JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
        });
      } else {
        setFeedback({
          tone: "error",
          message:
            err instanceof Error ? err.message : "Failed to delete invoice document.",
        });
      }
      triggerReload();
    } finally {
      setInvoiceUploadDeletingId(null);
    }
  };

  const handleUploadSendDocuments = async (files: FileList | null) => {
    const soleJob = sendTargetJobs.length === 1 ? sendTargetJobs[0] : null;
    if (!soleJob || !files || uploadingInvoiceDocs) return;
    const fileRows = Array.from(files);
    const validationError = validateInvoiceUploadFiles(fileRows);
    if (validationError) {
      setFeedback({ tone: "error", message: validationError });
      return;
    }
    setUploadingInvoiceDocs(true);
    setFeedback(null);
    try {
      const jobId = soleJob.jobId;
      const expectedUpdatedAt = await ensureSendExpectedUpdatedAtForJob(jobId);
      const result = await uploadJobInvoiceDocuments(jobId, fileRows, expectedUpdatedAt);
      let nextDocs = result.documents ?? [];
      if (nextDocs.length === 0) {
        try {
          const listed = await getJobInvoiceDocuments(jobId);
          nextDocs = listed.documents ?? [];
        } catch {
          /* keep [] */
        }
      }
      setSendInvoiceByJobId((prev) => ({
        ...prev,
        [jobId]: { documents: nextDocs, updatedAt: result.updatedAt },
      }));
      clearSendMailExpectedOverrideForJob(jobId);
    } catch (err) {
      const synced = tryApplyInvoiceVersionConflict(err, soleJob.jobId, (p) => {
        clearSendMailExpectedOverrideForJob(soleJob.jobId);
        setSendInvoiceByJobId((prev) => ({
          ...prev,
          [soleJob.jobId]: {
            documents: p.documents ?? prev[soleJob.jobId]?.documents ?? [],
            updatedAt: p.updatedAt,
          },
        }));
      });
      if (synced) {
        setFeedback({
          tone: "error",
          message: JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
        });
      } else {
        const message =
          err instanceof Error ? err.message : "Failed to upload invoice documents.";
        setFeedback({ tone: "error", message });
      }
    } finally {
      setUploadingInvoiceDocs(false);
      if (sendFilesInputRef.current) sendFilesInputRef.current.value = "";
    }
  };

  const handleDeleteSendDocument = async (jobId: number, invoiceDocumentId: number) => {
    const sole = sendTargetJobs.length === 1 ? sendTargetJobs[0] : null;
    if (!sole || sole.jobId !== jobId || deletingInvoiceDocumentId != null) return;
    setDeletingInvoiceDocumentId(invoiceDocumentId);
    setFeedback(null);
    try {
      const expectedUpdatedAt = await ensureSendExpectedUpdatedAtForJob(jobId);
      const result = await deleteJobInvoiceDocument(jobId, invoiceDocumentId, {
        expectedUpdatedAt,
      });
      let nextDocs = result.documents ?? [];
      if (nextDocs.length === 0) {
        try {
          const listed = await getJobInvoiceDocuments(jobId);
          nextDocs = listed.documents ?? [];
        } catch {
          /* keep mutation payload */
        }
      }
      setSendInvoiceByJobId((prev) => ({
        ...prev,
        [jobId]: { documents: nextDocs, updatedAt: result.updatedAt },
      }));
      clearSendMailExpectedOverrideForJob(jobId);
    } catch (err) {
      const synced = tryApplyInvoiceVersionConflict(err, jobId, (p) => {
        clearSendMailExpectedOverrideForJob(jobId);
        setSendInvoiceByJobId((prev) => ({
          ...prev,
          [jobId]: {
            documents: p.documents ?? prev[jobId]?.documents ?? [],
            updatedAt: p.updatedAt,
          },
        }));
      });
      if (synced) {
        setFeedback({
          tone: "error",
          message: JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
        });
      } else {
        const message =
          err instanceof Error ? err.message : "Failed to delete invoice document.";
        setFeedback({ tone: "error", message });
      }
    } finally {
      setDeletingInvoiceDocumentId(null);
    }
  };

  const handleSendSubmit = async () => {
    if (sendTargetJobs.length === 0 || isSendSubmitting) return;
    const subject = sendSubject.trim();
    const sanitizedBodyHtml = sanitizeInvoiceBodyHtml(sendBodyHtml);
    const recipientUserId =
      sendRecipientMode === "user" ? Number(sendRecipientUserId) : undefined;
    const recipientEmail =
      sendRecipientMode === "email" ? sendRecipientEmail.trim() : "";

    for (const job of sendTargetJobs) {
      const ids = (sendInvoiceByJobId[job.jobId]?.documents ?? []).map(
        (d) => d.invoiceDocumentId
      );
      if (ids.length === 0) {
        setFeedback({
          tone: "error",
          message: `Add at least one invoice document for job ${job.jobNo} before sending.`,
        });
        return;
      }
    }
    const subjectErr = validateInvoiceMailSubject(sendSubject);
    if (subjectErr) {
      setFeedback({ tone: "error", message: subjectErr });
      return;
    }
    const bodyErr = validateInvoiceMailBodyHtml(
      sanitizedBodyHtml,
      sendTargetJobs.map((j) => j.jobNo)
    );
    if (bodyErr) {
      setFeedback({ tone: "error", message: bodyErr });
      return;
    }
    if (sendRecipientMode === "user") {
      if (!Number.isInteger(recipientUserId) || (recipientUserId ?? 0) <= 0) {
        setFeedback({ tone: "error", message: "Select one recipient user." });
        return;
      }
    } else if (!recipientEmail) {
      setFeedback({ tone: "error", message: "Recipient email is required." });
      return;
    }

    setIsSendSubmitting(true);
    setFeedback(null);
    try {
      const buildSendMailItems = async (): Promise<JobInvoiceSendMailItem[]> =>
        Promise.all(
          sendTargetJobs.map(async (job) => {
            const override =
              sendMailExpectedUpdatedAtOverrideByJobId?.[job.jobId]?.trim();
            let expectedUpdatedAt =
              override || sendInvoiceByJobId[job.jobId]?.updatedAt?.trim();
            if (!expectedUpdatedAt) {
              expectedUpdatedAt = await ensureSendExpectedUpdatedAtForJob(job.jobId);
            }
            return {
              jobId: job.jobId,
              expectedUpdatedAt,
              invoiceDocumentIds: (
                sendInvoiceByJobId[job.jobId]?.documents ?? []
              ).map((d) => d.invoiceDocumentId),
            };
          })
        );

      const mailRequestBase = {
        subject,
        bodyHtml: sanitizedBodyHtml,
        ...(sendRecipientMode === "user"
          ? { recipientUserId: recipientUserId as number }
          : { recipientEmail }),
      };

      const items = await buildSendMailItems();
      let sendResult;
      try {
        sendResult = await sendJobInvoicesMail({ items, ...mailRequestBase });
      } catch (firstErr) {
        let conflictJobId: number | null = null;
        let conflictUpdatedAt: string | null = null;
        for (const job of sendTargetJobs) {
          if (
            tryApplyInvoiceVersionConflict(firstErr, job.jobId, (p) => {
              clearSendMailExpectedOverrideForJob(job.jobId);
              setSendInvoiceByJobId((prev) => ({
                ...prev,
                [job.jobId]: {
                  documents: p.documents ?? prev[job.jobId]?.documents ?? [],
                  updatedAt: p.updatedAt,
                },
              }));
              conflictJobId = job.jobId;
              conflictUpdatedAt = p.updatedAt;
            })
          ) {
            break;
          }
        }
        if (conflictJobId == null || !conflictUpdatedAt) throw firstErr;
        const retryItems = items.map((item) =>
          item.jobId === conflictJobId
            ? { ...item, expectedUpdatedAt: conflictUpdatedAt! }
            : item
        );
        sendResult = await sendJobInvoicesMail({
          items: retryItems,
          ...mailRequestBase,
        });
      }

      const sentCount = sendTargetJobs.length;
      setFeedback({
        tone: "success",
        message:
          sentCount === 1
            ? `Invoice email sent for job ${sendTargetJobs[0].jobNo} to ${sendResult.recipientEmail}.`
            : `Invoice email sent for ${sentCount} jobs to ${sendResult.recipientEmail}.`,
      });
      const sentJobIds = new Set(sendTargetJobs.map((j) => j.jobId));
      closeSendModal();
      setSelectedJobIds((prev) => prev.filter((id) => !sentJobIds.has(id)));
      triggerReload();
    } catch (err) {
      let synced = false;
      for (const job of sendTargetJobs) {
        if (
          tryApplyInvoiceVersionConflict(err, job.jobId, (p) => {
            clearSendMailExpectedOverrideForJob(job.jobId);
            setSendInvoiceByJobId((prev) => ({
              ...prev,
              [job.jobId]: {
                documents: p.documents ?? prev[job.jobId]?.documents ?? [],
                updatedAt: p.updatedAt,
              },
            }));
          })
        ) {
          synced = true;
          break;
        }
      }
      if (synced) {
        setFeedback({
          tone: "error",
          message: JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
        });
      } else {
        const message =
          err instanceof OfficeApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Failed to send invoice email.";
        setFeedback({ tone: "error", message });
        triggerReload();
      }
    } finally {
      setIsSendSubmitting(false);
    }
  };

  const sanitizedSendBodyPreview = useMemo(
    () => sanitizeInvoiceBodyHtml(sendBodyHtml),
    [sendBodyHtml]
  );

  const totalSendInvoiceDocuments = useMemo(
    () =>
      sendTargetJobs.reduce(
        (sum, job) => sum + (sendInvoiceByJobId[job.jobId]?.documents?.length ?? 0),
        0
      ),
    [sendTargetJobs, sendInvoiceByJobId]
  );

  const selectQueue = (queueKey: OfficeJobsQueueKey) => {
    if (queueKey === activeQueue) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("queue", queueKey);
    if (queueKey !== "pickup") {
      next.delete("pickupJobId");
      next.delete("pickupRequestId");
    }
    setPickupPanelJob(null);
    setPickupPanelInitialRequestId(null);
    router.push(`${pathname}?${next.toString()}`);
    setPage(0);
  };

  const handleSort = (field: OfficeJobListSortBy) => {
    setManualSort((prev) => {
      if (prev?.sortBy === field) {
        return {
          sortBy: field,
          sortDir: prev.sortDir === "asc" ? "desc" : "asc",
        };
      }
      return {
        sortBy: field,
        sortDir: field === "priority" ? "asc" : "desc",
      };
    });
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
        aria-label={`Sort by ${label} ${activeSortField === field ? (activeSortDir === "asc" ? "ascending" : "descending") : ""}`}
      >
        {label}
        {activeSortField === field ? (
          activeSortDir === "asc" ? (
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

  const formatOrderAtDate = (s: string | null) => {
    if (!s) return "—";
    try {
      const d = new Date(s);
      return d.toLocaleDateString("en-GB", { dateStyle: "short" });
    } catch {
      return s;
    }
  };

  if (!isHandoffQueue && loading && !data) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  if (!isHandoffQueue && error && !data) {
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
            {isHandoffQueue
              ? "Jobs that need pickup handoff signatures. Open a job from the list below to enter names, signatures, and confirmation."
              : isPickupQueue
                ? "Invoiced jobs awaiting pickup scheduling. Select a job to review client proposals or confirm by phone."
                : "Dashboard for active jobs currently in progress."}{" "}
            {!isHandoffQueue ? (
              <Link
                href="/office/jobs/archive"
                className="text-[#0070ba] hover:underline"
              >
                View archive
              </Link>
            ) : null}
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

      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
        <div
          role="tablist"
          aria-label="Jobs queue tabs"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {OFFICE_JOBS_QUEUE_KEYS.map((queueKey) => {
            const isActive = queueKey === activeQueue;
            const count =
              jobsSummary != null
                ? officeJobsSummaryCountForQueue(jobsSummary, queueKey)
                : null;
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

      {isHandoffQueue ? (
        <OfficePickupSignatureQueueList
          embedded
          onQueueMutation={triggerReload}
        />
      ) : (
        <>
      {/* Filters — Priority → Status(All) → Client → Category */}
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

      {pendingInvoiceMailGroups.length > 0 ? (
        <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <p className="font-medium">Send invoice email?</p>
          <ul className="mt-2 space-y-2">
            {pendingInvoiceMailGroups.map((group) => (
              <li
                key={group.clientId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-100 bg-white/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sky-950">{group.clientName}</p>
                  <p className="text-xs text-sky-900/90">
                    {group.jobs.map((j) => j.jobNo).join(", ")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openPendingInvoiceMailModal(group)}
                    className="inline-flex items-center rounded-md bg-[#0070ba] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#005ea6]"
                  >
                    Compose email
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissPendingInvoiceMailGroup(group.clientId)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Dismiss
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {isPickupQueue ? (
        <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
          {!loading && content.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isAllPickupBulkSelectedOnPage}
                  onChange={togglePickupBulkSelectAllOnPage}
                  className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                  aria-label="Select all reviewable jobs on page"
                />
                Select all on page
              </label>
              <span className="text-sm tabular-nums text-slate-500">
                {selectedBulkPickupCount} / {PICKUP_BATCH_MAX_ITEMS}
              </span>
              <button
                type="button"
                onClick={() => setPickupBulkReviewOpen(true)}
                disabled={selectedBulkPickupCount === 0}
                className="inline-flex items-center gap-2 rounded-md bg-[#0070ba] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
              >
                Bulk pickup review
              </button>
            </div>
          ) : null}
          <Link
            href="/office/pickup-requests"
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#0070ba] bg-white px-3 py-2 text-sm font-medium text-[#0070ba] transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <ClipboardList className="h-4 w-4" aria-hidden />
            All pickup requests
          </Link>
        </div>
      ) : null}

      {isSelectableQueue ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isAllSelectedOnPage}
              onChange={toggleSelectAllOnPage}
              className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
              disabled={content.length === 0 || isSelectionBusy}
            />
            Select all on page
          </label>
          <span className="text-sm text-slate-500">
            {selectedJobsOnPage.length} selected
          </span>
          {isReviewQueue ? (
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
          ) : null}
          {isInvoiceQueue ? (
            <button
              type="button"
              onClick={handleMarkSelectedInvoiced}
              disabled={selectedJobsOnPage.length === 0 || isBatchMarkingInvoiced}
              className="inline-flex items-center gap-2 rounded-md bg-[#0070ba] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
            >
              {isBatchMarkingInvoiced ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Mark selected invoiced
            </button>
          ) : null}
        </div>
      ) : null}

      <div
        className={
          isPickupQueue && pickupPanelJob
            ? "flex flex-col gap-4 lg:flex-row lg:items-start"
            : undefined
        }
      >
        <div
          className={
            isPickupQueue && pickupPanelJob ? "min-w-0 flex-1" : undefined
          }
        >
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
                  {isSelectableQueue || isPickupQueue ? (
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
                  <th className="px-4 py-3 font-medium text-slate-700">
                    Order at
                  </th>
                  <th className="px-4 py-3 font-medium text-slate-700">By</th>
                  <th className="w-24 px-3 py-3 font-medium text-slate-700">
                    Progress
                  </th>
                  {isPickupQueue ? (
                    <th className="px-4 py-3 font-medium text-slate-700">
                      Pickup
                    </th>
                  ) : null}
                  <th className="w-0 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {content.map((job, i) => {
                  const openIssueCount = job.openIssueCount ?? 0;
                  const isPickupPanelOpen =
                    pickupPanelJob?.jobId === job.jobId;

                  return (
                  <tr
                    key={job.jobId}
                    className={`border-b border-slate-200 last:border-b-0 hover:bg-slate-50 ${
                      selectedIdSet.has(job.jobId) ||
                      selectedBulkPickupItems.has(job.jobId)
                        ? "bg-blue-50/60"
                        : ""
                    } ${isPickupPanelOpen ? "bg-sky-50/70" : ""} ${getJobListPriorityRowClass(job.priority)}`}
                  >
                    <td className="w-10 px-2 py-3 text-center text-xs text-slate-500">
                      {page * PAGE_SIZE + i + 1}
                    </td>
                    {isSelectableQueue ? (
                      <td className="w-10 px-2 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIdSet.has(job.jobId)}
                          onChange={() => toggleSelectOne(job.jobId)}
                          className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                          disabled={isSelectionBusy}
                          aria-label={`Select job ${job.jobNo}`}
                        />
                      </td>
                    ) : null}
                    {isPickupQueue ? (
                      <td className="w-10 px-2 py-3 text-center">
                        {job.pendingPickupRequest != null ? (
                          <input
                            type="checkbox"
                            checked={selectedBulkPickupItems.has(job.jobId)}
                            onChange={() => togglePickupBulkSelectOne(job)}
                            disabled={
                              !selectedBulkPickupItems.has(job.jobId) &&
                              isPickupBatchSelectionAtLimit(selectedBulkPickupCount)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba] disabled:opacity-40"
                            aria-label={`Select ${job.jobNo} for bulk pickup review`}
                          />
                        ) : null}
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <span className={getJobListPriorityCellClass(job.priority)}>
                        {formatJobListPriority(job.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${getOfficeJobStatusBadgeClass(job.status)}`}
                        >
                          {job.status}
                        </span>
                        {normalizeOfficeJobStatus(job.status) ===
                        "remake_in_progress" ? (
                          <span className="inline-flex rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-800">
                            Remake
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {isPickupQueue ? (
                        <Link
                          href={`/office/jobs/${job.jobId}`}
                          className="text-[#0070ba] hover:underline"
                        >
                          {job.jobNo}
                        </Link>
                      ) : (
                        job.jobNo
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.orderNo ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {job.clientName ?? `#${job.clientId}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatOrderAtDate(job.orderAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{job.createdByName?.trim() || "—"}</span>
                        <OpenIssueBadge count={openIssueCount} size="sm" />
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <OfficeJobListProductionCell
                        percent={job.productionProgressPercent}
                      />
                    </td>
                    {isPickupQueue ? (
                      <td className="px-4 py-3">
                        <OfficeJobPickupScheduleStatusBadge
                          job={job}
                          onReviewClick={() => openPickupPanel(job)}
                        />
                        {resolveOfficeJobPickupScheduleBadgeKind(job) == null ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : null}
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {isPickupQueue && job.pendingPickupRequest == null ? (
                          <button
                            type="button"
                            onClick={() => openPickupPanel(job)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#0070ba] px-2 py-1.5 text-xs font-medium text-[#0070ba] hover:bg-slate-50"
                            title="Schedule pickup for this job"
                          >
                            Schedule
                          </button>
                        ) : null}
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
                        {isInvoiceQueue ? (
                          <button
                            type="button"
                            onClick={() => openInvoiceUploadModal(job)}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 px-2 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:pointer-events-none disabled:opacity-60"
                            disabled={invoiceUploadUploading || invoiceUploadDeletingId != null}
                            title="Upload invoice files"
                            aria-label="Upload invoice files"
                          >
                            <Upload className="h-4 w-4 shrink-0" />
                            <span className="sr-only sm:not-sr-only">Invoices</span>
                          </button>
                        ) : null}
                        {isInvoiceQueue ? (
                          <button
                            type="button"
                            onClick={() => openSkipModal(job)}
                            className="inline-flex items-center rounded-md border border-amber-200 px-2 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50"
                            disabled={isSkipSubmitting}
                          >
                            Skip
                          </button>
                        ) : null}
                        {!isPickupQueue ? (
                          <Link
                            href={`/office/jobs/${job.jobId}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0070ba]"
                            title="View detail"
                          >
                            <ExternalLink className="h-4 w-4" />
                            <span className="sr-only sm:not-sr-only">Detail</span>
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                  );
                })}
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
        </div>

        {isPickupQueue && pickupPanelJob ? (
          <OfficeJobPickupSchedulePanel
            job={pickupPanelJob}
            onClose={closePickupPanel}
            onMutation={handlePickupPanelMutation}
            initialPickupRequestId={pickupPanelInitialRequestId}
            onInitialRequestHandled={clearPickupPanelInitialRequestId}
          />
        ) : null}
      </div>

        </>
      )}

      <OfficePickupBulkReviewModal
        open={pickupBulkReviewOpen}
        items={selectedBulkPickupList}
        onClose={() => setPickupBulkReviewOpen(false)}
        onSuccess={(message) => {
          setFeedback({ tone: "success", message });
          setSelectedBulkPickupItems(new Map());
          setPickupBulkReviewOpen(false);
          triggerReload();
        }}
        onListRefresh={triggerReload}
      />

      {invoiceUploadModalJob ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-4 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Invoice files</h2>
            <p className="mt-1 text-sm text-slate-600">
              Job <span className="font-medium">{invoiceUploadModalJob.jobNo}</span>
            </p>
            <div className="mt-3 rounded-lg border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  {INVOICE_UPLOAD_LIMITS_HINT}
                </p>
                <button
                  type="button"
                  onClick={() => invoiceListUploadInputRef.current?.click()}
                  disabled={invoiceUploadUploading}
                  className="inline-flex items-center rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
                >
                  {invoiceUploadUploading ? "Uploading…" : "Upload"}
                </button>
              </div>
              <input
                ref={invoiceListUploadInputRef}
                type="file"
                multiple
                accept=".pdf,.xlsx"
                className="hidden"
                onChange={(e) => void handleInvoiceListModalUpload(e.target.files)}
              />
              {invoiceUploadDocsLoading ? (
                <p className="text-sm text-slate-500">Loading…</p>
              ) : invoiceUploadDocuments.length === 0 ? (
                <p className="text-sm text-slate-500">No files yet.</p>
              ) : (
                <ul className="max-h-52 space-y-1.5 overflow-y-auto">
                  {invoiceUploadDocuments.map((doc) => (
                    <li
                      key={doc.invoiceDocumentId}
                      className="flex items-center justify-between gap-2 rounded border border-slate-100 bg-slate-50/80 px-2 py-1.5 text-sm text-slate-800"
                    >
                      <span className="min-w-0 truncate">{doc.fileName}</span>
                      <button
                        type="button"
                        onClick={() => void handleInvoiceListModalDelete(doc.invoiceDocumentId)}
                        disabled={invoiceUploadDeletingId === doc.invoiceDocumentId}
                        className="shrink-0 rounded border border-red-200 px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:pointer-events-none disabled:opacity-60"
                      >
                        {invoiceUploadDeletingId === doc.invoiceDocumentId
                          ? "…"
                          : "Delete"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={closeInvoiceUploadModal}
                disabled={invoiceUploadUploading || invoiceUploadDeletingId != null}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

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
      {skipTargetJob ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Skip invoice</h2>
            <p className="mt-1 text-sm text-slate-600">
              Job <span className="font-medium">{skipTargetJob.jobNo}</span> will be
              marked as skipped in invoice flow.
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Reason type (optional)
            </label>
            <input
              type="text"
              value={skipReasonType}
              onChange={(e) => setSkipReasonType(e.target.value)}
              maxLength={20}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              placeholder="Enter reason type"
            />
            <p className="mt-1 text-right text-xs text-slate-500">
              {skipReasonType.length}/20
            </p>
            <label className="mt-3 block text-sm font-medium text-slate-700">
              Reason detail
            </label>
            <textarea
              value={skipReasonDetail}
              onChange={(e) => setSkipReasonDetail(e.target.value)}
              rows={5}
              maxLength={2000}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
              placeholder="Enter skip reason"
            />
            <p className="mt-1 text-right text-xs text-slate-500">
              {skipReasonDetail.length}/2000
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeSkipModal}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                disabled={isSkipSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSkipSubmit}
                disabled={!skipReasonDetail.trim() || isSkipSubmitting}
                className="inline-flex items-center gap-2 rounded-md bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:pointer-events-none disabled:opacity-60"
              >
                {isSkipSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Submit skip
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {sendTargetJobs.length > 0 ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="shrink-0 border-b border-slate-100 px-5 pt-5 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">Send invoice email</h2>
              <p className="mt-1 text-sm text-slate-600">
                {sendTargetJobs.length === 1 ? (
                  <>
                    Job <span className="font-medium">{sendTargetJobs[0].jobNo}</span>
                  </>
                ) : (
                  <>
                    <span className="font-medium">{sendTargetJobs.length} jobs</span>
                    <span className="text-slate-500">
                      {" "}
                      ({sendTargetJobs.map((j) => j.jobNo).join(", ")})
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <label className="block text-sm font-medium text-slate-700">
                Invoice documents
              </label>
              <p className="mt-1 text-xs text-slate-500">
                All listed files are attached to the email (per job). Limits apply when uploading
                files ({INVOICE_UPLOAD_LIMITS_HINT.toLowerCase()}).
              </p>
              <div className="mt-2 rounded-lg border border-slate-200 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    {INVOICE_UPLOAD_LIMITS_HINT}
                  </p>
                  {sendTargetJobs.length === 1 ? (
                    <button
                      type="button"
                      onClick={() => sendFilesInputRef.current?.click()}
                      disabled={uploadingInvoiceDocs}
                      className="inline-flex items-center rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
                    >
                      {uploadingInvoiceDocs ? "Uploading..." : "Upload files"}
                    </button>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Upload/delete files from the list when only one job is open.
                    </p>
                  )}
                </div>
                <input
                  ref={sendFilesInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.xlsx"
                  className="hidden"
                  onChange={(e) => void handleUploadSendDocuments(e.target.files)}
                />
                {sendInvoiceDocsLoading ? (
                  <p className="text-sm text-slate-500">Loading invoice documents...</p>
                ) : sendTargetJobs.length === 1 ? (
                  <div>
                    {sendTargetJobs.map((job) => {
                      const docs = sendInvoiceByJobId[job.jobId]?.documents ?? [];
                      return (
                        <div key={job.jobId}>
                          {docs.length === 0 ? (
                            <p className="text-sm text-slate-500">
                              No invoice documents uploaded.
                            </p>
                          ) : (
                            <ul className="space-y-2">
                              {docs.map((doc) => (
                                <li
                                  key={doc.invoiceDocumentId}
                                  className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-2 py-1.5"
                                >
                                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                                    {doc.fileName}{" "}
                                    <span className="text-slate-400">
                                      (#{doc.invoiceDocumentId})
                                    </span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDeleteSendDocument(
                                        job.jobId,
                                        doc.invoiceDocumentId
                                      )
                                    }
                                    disabled={
                                      deletingInvoiceDocumentId === doc.invoiceDocumentId
                                    }
                                    className="inline-flex shrink-0 items-center rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:pointer-events-none disabled:opacity-60"
                                  >
                                    {deletingInvoiceDocumentId === doc.invoiceDocumentId
                                      ? "Deleting..."
                                      : "Delete"}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sendTargetJobs.map((job) => {
                      const docs = sendInvoiceByJobId[job.jobId]?.documents ?? [];
                      const fileLabel = docs.length === 1 ? "file" : "files";
                      return (
                        <details
                          key={job.jobId}
                          className="group rounded-md border border-slate-200 bg-white"
                        >
                          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium text-slate-800 [&::-webkit-details-marker]:hidden">
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                            <span className="min-w-0 truncate">{job.jobNo}</span>
                            <span className="shrink-0 font-normal text-slate-500">
                              · {docs.length} {fileLabel}
                            </span>
                          </summary>
                          <div className="border-t border-slate-100 px-3 py-2">
                            {docs.length === 0 ? (
                              <p className="text-sm text-slate-500">
                                No invoice documents uploaded.
                              </p>
                            ) : (
                              <ul className="space-y-2">
                                {docs.map((doc) => (
                                  <li
                                    key={doc.invoiceDocumentId}
                                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-2 py-1.5"
                                  >
                                    <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                                      {doc.fileName}{" "}
                                      <span className="text-slate-400">
                                        (#{doc.invoiceDocumentId})
                                      </span>
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  {totalSendInvoiceDocuments} file(s) will be attached in total.
                </p>
              </div>

              <div className="mt-4">
                <p className="text-sm font-medium text-slate-700">Recipient</p>
                <div className="mt-2 flex items-center gap-4 text-sm">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="send-recipient-mode"
                      checked={sendRecipientMode === "user"}
                      onChange={() => setSendRecipientMode("user")}
                    />
                    Client user
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="send-recipient-mode"
                      checked={sendRecipientMode === "email"}
                      onChange={() => setSendRecipientMode("email")}
                    />
                    Direct email
                  </label>
                </div>
                {sendRecipientMode === "user" ? (
                  <select
                    value={sendRecipientUserId}
                    onChange={(e) => setSendRecipientUserId(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                    disabled={sendRecipientLoading}
                  >
                    <option value="">
                      {sendRecipientLoading ? "Loading users..." : "Select recipient user"}
                    </option>
                    {sendRecipientOptions.map((user) => (
                      <option key={user.userId} value={user.userId}>
                        {user.fullName} ({user.email})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="email"
                    value={sendRecipientEmail}
                    onChange={(e) => setSendRecipientEmail(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                    placeholder="recipient@example.com"
                  />
                )}
              </div>

              <label className="mt-4 block text-sm font-medium text-slate-700">
                Subject
              </label>
              <input
                type="text"
                value={sendSubject}
                onChange={(e) => setSendSubject(e.target.value)}
                maxLength={INVOICE_MAIL_SUBJECT_MAX}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                placeholder="Enter subject"
              />
              <p className="mt-1 text-right text-xs text-slate-500">
                {sendSubject.length}/{INVOICE_MAIL_SUBJECT_MAX}
              </p>

              <label className="mt-3 block text-sm font-medium text-slate-700">
                Body HTML
              </label>
              <div className="mt-1 rounded-lg border border-slate-300">
                <EditorProvider>
                  <Editor
                    value={sendBodyHtml}
                    onChange={(e) => setSendBodyHtml(e.target.value)}
                    containerProps={{
                      style: { minHeight: "160px" },
                    }}
                  >
                    <Toolbar>
                      <BtnBold />
                      <BtnItalic />
                      <BtnUnderline />
                      <BtnBulletList />
                      <BtnNumberedList />
                      <BtnLink />
                      <BtnStyles />
                    </Toolbar>
                  </Editor>
                </EditorProvider>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Basic formatting only. HTML is sanitized before sending.
              </p>
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                  Preview
                </p>
                {sanitizedSendBodyPreview ? (
                  <div
                    className="prose prose-sm max-w-none text-slate-800"
                    dangerouslySetInnerHTML={{ __html: sanitizedSendBodyPreview }}
                  />
                ) : (
                  <p className="text-sm text-slate-500">No content to preview yet.</p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={closeSendModal}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                disabled={isSendSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendSubmit}
                disabled={isSendSubmitting}
                className="inline-flex items-center gap-2 rounded-md bg-[#0070ba] px-3 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
              >
                {isSendSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Send invoice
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
