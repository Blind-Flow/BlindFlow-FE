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
  Mail,
  SlidersHorizontal,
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
  type InvoiceMailJobDraft,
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
  formatOfficeJobStatusLabel,
  getJobListPriorityAccentBarClass,
  getJobListPriorityCellClass,
  getJobListPriorityRowClass,
  getOfficeJobListStatusBadgeClass,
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
import { formatAud } from "@/lib/office/jobAmount";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";
import { OfficeJobListProductionCell } from "@/app/office/jobs/_components/OfficeJobListProductionCell";
import { OfficeJobListItemsBadge } from "@/app/office/jobs/_components/OfficeJobListItemsBadge";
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
import { rememberOfficeJobsListHref } from "@/lib/office/officeJobBackHref";
import {
  applyOfficeJobsListQueryPatch,
  parseOfficeJobsListQuery,
  type OfficeJobsListQuery,
} from "@/lib/office/officeJobsListQuery";
import { OpenIssueBadge } from "@/components/issues/OpenIssueBadge";
import { OfficePickupBulkReviewModal } from "@/app/office/pickup-requests/_components/OfficePickupBulkReviewModal";
import { useOfficeMe } from "@/lib/me/useOfficeMe";
import {
  officePickupBulkSnapshotFromJobSummary,
  type OfficePickupBulkReviewItemSnapshot,
} from "@/app/office/pickup-requests/_components/officePickupBulkReviewTypes";
import {
  PICKUP_BATCH_MAX_ITEMS,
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
const INVOICE_MAIL_NO_DOCUMENTS_MESSAGE =
  "Upload at least one invoice document before sending email.";

type PendingInvoiceMailGroup = {
  clientId: number;
  clientName: string;
  jobs: JobSummaryResponse[];
  versionByJobId: Record<number, number>;
};

function invoiceMailOrderNo(job: JobSummaryResponse): string {
  return (job.orderNo ?? "").trim();
}

function buildPendingInvoiceMailGroups(
  jobs: JobSummaryResponse[],
  versionByJobId: Record<number, number>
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
    const overrides: Record<number, number> = {};
    for (const job of clientJobs) {
      const version = versionByJobId[job.jobId];
      if (Number.isFinite(version)) {
        overrides[job.jobId] = version;
      }
    }
    const first = clientJobs[0];
    return {
      clientId,
      clientName: first.clientName?.trim() || `#${clientId}`,
      jobs: clientJobs,
      versionByJobId: overrides,
    };
  });
}

const PRIORITY_OPTIONS = JOB_LIST_PRIORITY_FILTER_OPTIONS;
const ALL_ACTIVE_STATUS_OPTIONS = OFFICE_JOBS_ACTIVE_STATUSES.map((status) => ({
  value: status,
  label: OFFICE_JOB_STATUS_LABEL[status],
}));

function activeCategoriesSorted(list: CategoryResponse[]) {
  return list
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function isOfficeJobRowInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("a, button, input, label, select, textarea, [role='dialog']")
  );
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
        "img",
      ],
      ALLOWED_ATTR: ["href", "target", "rel", "src", "alt", "width", "style"],
    })
    .trim();
}

function OfficeJobsListPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openManageCategories } = useOfficeCategoryModal();
  const { canMutatePickupSchedule } = useOfficeMe();
  // page·정렬·필터·검색어는 URL이 source of truth (Back to list 시 복원)
  const listQuery = useMemo(
    () => parseOfficeJobsListQuery(searchParams),
    [searchParams]
  );
  const {
    page,
    manualSort,
    statusFilter,
    priorityFilter,
    categoryFilter,
    clientFilter: listClientFilter,
    keyword: appliedKeyword,
  } = listQuery;
  const [clientSearchOpen, setClientSearchOpen] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [clientSearchResults, setClientSearchResults] = useState<ClientResponse[]>(
    []
  );
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const clientFilterRef = useRef<HTMLDivElement>(null);
  const clientSearchInputRef = useRef<HTMLInputElement>(null);
  const filtersPanelRef = useRef<HTMLDivElement>(null);
  const [filtersPanelOpen, setFiltersPanelOpen] = useState(false);
  /** 검색 input 초안 — debounce 후 URL `q`로 반영 */
  const [keyword, setKeyword] = useState(appliedKeyword);
  /** 마지막으로 이 화면이 URL에 쓴 keyword (자기 반영 vs 외부 URL 변경 구분) */
  const lastWrittenKeywordRef = useRef(appliedKeyword);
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
  const [sendTargetJobs, setSendTargetJobs] = useState<JobSummaryResponse[]>([]);
  const [sendModalError, setSendModalError] = useState<string | null>(null);
  const [rejectModalError, setRejectModalError] = useState<string | null>(null);
  const [invoiceUploadModalError, setInvoiceUploadModalError] = useState<
    string | null
  >(null);
  const [sendInvoiceByJobId, setSendInvoiceByJobId] = useState<
    Record<number, { documents: JobInvoiceDocumentItem[]; version: number }>
  >({});
  /** mark-batch 직후 등 send-mail의 version을 문서 API보다 우선할 때 */
  const [sendMailVersionOverrideByJobId, setSendMailVersionOverrideByJobId] =
    useState<Record<number, number> | null>(null);
  /** mark-batch 성공 후 고객사별로 메일 compose 배너를 표시 */
  const [pendingInvoiceMailGroups, setPendingInvoiceMailGroups] = useState<
    PendingInvoiceMailGroup[]
  >([]);
  /** pending 배너에서 Compose로 연 send 모달 — 닫을 때 해당 고객사 그룹만 제거 */
  const [pendingMailComposeClientId, setPendingMailComposeClientId] = useState<
    number | null
  >(null);
  const [sendRecipientUserId, setSendRecipientUserId] = useState("");
  const [sendSubject, setSendSubject] = useState("");
  const [sendBodyHtml, setSendBodyHtml] = useState("");
  const [sendRecipientOptions, setSendRecipientOptions] = useState<UserListResponse[]>([]);
  const [sendRecipientLoading, setSendRecipientLoading] = useState(false);
  const [isSendSubmitting, setIsSendSubmitting] = useState(false);
  const [isSendModalOpening, setIsSendModalOpening] = useState(false);
  const [invoiceUploadModalJob, setInvoiceUploadModalJob] =
    useState<JobSummaryResponse | null>(null);
  const [invoiceUploadDocuments, setInvoiceUploadDocuments] = useState<
    JobInvoiceDocumentItem[]
  >([]);
  const [invoiceUploadDocsLoading, setInvoiceUploadDocsLoading] = useState(false);
  const [invoiceUploadVersion, setInvoiceUploadVersion] = useState<
    number | null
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

  const updateListQuery = useCallback(
    (patch: Partial<OfficeJobsListQuery>) => {
      // 비동기 콜백에서도 최신 URL 기준으로 병합
      const next = new URLSearchParams(window.location.search);
      applyOfficeJobsListQueryPatch(next, patch);
      if (patch.keyword !== undefined) {
        lastWrittenKeywordRef.current = patch.keyword;
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router]
  );

  useEffect(() => {
    rememberOfficeJobsListHref(searchParams.toString());
  }, [searchParams]);

  const queueParam = searchParams.get("queue");
  const activeQueue = parseOfficeJobsQueueKey(queueParam);
  const isPickupQueue = activeQueue === "pickup";
  const isReviewQueue = activeQueue === "review";
  const isInvoiceQueue = activeQueue === "invoice";
  const isInvoiceMailSelectableQueue = isPickupQueue;
  const isSelectableQueue =
    isReviewQueue || isInvoiceQueue || isInvoiceMailSelectableQueue;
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

  const activeSortField = manualSort?.sortBy ?? null;
  const activeSortDir = manualSort?.sortDir ?? null;

  const listSortParams = useMemo(() => {
    if (activeSortField && activeSortDir) {
      return {
        sortBy: activeSortField,
        sortDir: activeSortDir === "asc" ? "ASC" : "DESC",
      };
    }
    return { ...OFFICE_JOB_LIST_ACTIVE_DEFAULT_SORT };
  }, [activeSortField, activeSortDir]);

  const handoffQueueFilters = useMemo(
    () => ({
      priority: priorityFilter || undefined,
      category: categoryFilter !== "" ? categoryFilter : undefined,
      keyword: appliedKeyword.trim() || undefined,
      clientId: listClientFilter?.clientId,
    }),
    [
      priorityFilter,
      categoryFilter,
      appliedKeyword,
      listClientFilter?.clientId,
    ]
  );

  useEffect(() => {
    if (queueParam === activeQueue) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("queue", activeQueue);
    router.replace(`${pathname}?${next.toString()}`);
  }, [activeQueue, pathname, queueParam, router, searchParams]);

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
        if (Number.isFinite(res.version)) {
          setInvoiceUploadVersion(res.version);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setInvoiceUploadDocuments([]);
        setInvoiceUploadVersion(null);
      })
      .finally(() => {
        if (!cancelled) setInvoiceUploadDocsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [invoiceUploadModalJob]);

  useEffect(() => {
    getCategoryList({ active: true })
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
    if (!filtersPanelOpen) return;
    const handle = (e: MouseEvent) => {
      if (
        filtersPanelRef.current &&
        !filtersPanelRef.current.contains(e.target as Node)
      ) {
        setFiltersPanelOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFiltersPanelOpen(false);
    };
    document.addEventListener("mousedown", handle);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handle);
      document.removeEventListener("keydown", handleKey);
    };
  }, [filtersPanelOpen]);

  useEffect(() => {
    if (!filtersPanelOpen) {
      setClientSearchOpen(false);
      setClientSearchQuery("");
    }
  }, [filtersPanelOpen]);

  // 브라우저 뒤로가기 등 외부 URL 변경 시 input 초안 동기화
  useEffect(() => {
    if (appliedKeyword === lastWrittenKeywordRef.current) return;
    lastWrittenKeywordRef.current = appliedKeyword;
    setKeyword(appliedKeyword);
  }, [appliedKeyword]);

  useEffect(() => {
    if (keyword === appliedKeyword) return;
    const t = window.setTimeout(() => {
      updateListQuery({ keyword, page: 0 });
    }, 320);
    return () => window.clearTimeout(t);
  }, [keyword, appliedKeyword, updateListQuery]);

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
        // 돌아왔을 때 Job이 queue를 빠져나가 페이지 수가 줄었으면 마지막 페이지로
        if (page > 0 && page >= res.totalPages) {
          updateListQuery({ page: Math.max(0, res.totalPages - 1) });
        }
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
    updateListQuery,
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
      : isInvoiceMailSelectableQueue
        ? isSendModalOpening || isSendSubmitting
        : false;

  const selectedBulkPickupList = useMemo(() => {
    if (!isPickupQueue) return [];
    const items: OfficePickupBulkReviewItemSnapshot[] = [];
    for (const job of selectedJobsOnPage) {
      const snapshot = officePickupBulkSnapshotFromJobSummary(job);
      if (snapshot) items.push(snapshot);
    }
    return items;
  }, [isPickupQueue, selectedJobsOnPage]);
  const selectedBulkPickupCount = selectedBulkPickupList.length;
  const pickupBulkReviewOverLimit =
    selectedBulkPickupCount > PICKUP_BATCH_MAX_ITEMS;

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
      if (
        typeof r.jobId !== "number" ||
        typeof r.updatedAt !== "string" ||
        typeof r.version !== "number"
      )
        continue;
      parsed.push({
        jobId: r.jobId,
        status: typeof r.status === "string" ? r.status : "",
        updatedAt: r.updatedAt,
        version: r.version,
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
    const versionByJobId: Record<number, number> = {};
    for (const r of resultJobs) {
      if (Number.isFinite(r.version)) {
        versionByJobId[r.jobId] = r.version;
      }
    }
    if (jobsForMail.length > 0) {
      setPendingInvoiceMailGroups(
        buildPendingInvoiceMailGroups(jobsForMail, versionByJobId)
      );
    } else {
      setPendingInvoiceMailGroups([]);
    }
  };

  const resolveVersion = async (job: JobSummaryResponse) => {
    if (Number.isFinite(job.version)) return job.version as number;
    const latest = await getJob(job.jobId);
    if (!Number.isFinite(latest.version)) {
      throw new Error("Unable to resolve version.");
    }
    return latest.version;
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
          version: await resolveVersion(job),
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
          version: await resolveVersion(job),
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
    setRejectModalError(null);
    setFeedback(null);
  };

  const openSendModalForJobs = async (
    jobs: JobSummaryResponse[],
    options?: { versionByJobId?: Record<number, number> }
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

    const overrides = options?.versionByJobId;
    const overrideMap =
      overrides && Object.keys(overrides).length > 0 ? { ...overrides } : null;

    setIsSendModalOpening(true);
    setFeedback(null);
    try {
      const rows = await Promise.all(
        unique.map((job) =>
          getJobInvoiceDocuments(job.jobId).then((res) => ({
            jobId: job.jobId,
            orderNo: invoiceMailOrderNo(job),
            documents: res.documents ?? [],
            version: overrideMap?.[job.jobId] ?? res.version,
          }))
        )
      );
      const missingDocs = rows.filter((row) => row.documents.length === 0);
      if (missingDocs.length > 0) {
        setFeedback({
          tone: "error",
          message: `${INVOICE_MAIL_NO_DOCUMENTS_MESSAGE} (${missingDocs.map((r) => r.orderNo).join(", ")})`,
        });
        return;
      }

      const byJob: Record<
        number,
        { documents: JobInvoiceDocumentItem[]; version: number }
      > = {};
      for (const row of rows) {
        byJob[row.jobId] = {
          documents: row.documents,
          version: row.version,
        };
      }

      const mailJobs: InvoiceMailJobDraft[] = unique.map((job) => ({
        jobId: job.jobId,
        orderNo: invoiceMailOrderNo(job),
        documents: byJob[job.jobId]?.documents ?? [],
      }));

      setSendMailVersionOverrideByJobId(overrideMap);
      setSendInvoiceByJobId(byJob);
      setSendTargetJobs(unique);
      setSendModalError(null);
      setSendRecipientUserId("");
      setSendRecipientOptions([]);
      setSendSubject(buildInvoiceMailSubject(unique.map((j) => invoiceMailOrderNo(j))));
      setSendBodyHtml(buildInvoiceMailBodyHtml(mailJobs));
    } catch (err) {
      setFeedback({
        tone: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to load invoice documents for email.",
      });
    } finally {
      setIsSendModalOpening(false);
    }
  };

  const dismissPendingInvoiceMailGroup = (clientId: number) => {
    setPendingInvoiceMailGroups((prev) =>
      prev.filter((group) => group.clientId !== clientId)
    );
  };

  const openPendingInvoiceMailModal = (group: PendingInvoiceMailGroup) => {
    setPendingMailComposeClientId(group.clientId);
    void openSendModalForJobs(group.jobs, {
      versionByJobId: group.versionByJobId,
    });
  };

  const handleSendInvoiceEmailSelected = () => {
    if (
      !isInvoiceMailSelectableQueue ||
      selectedJobsOnPage.length === 0 ||
      isSendModalOpening ||
      isSendSubmitting
    ) {
      return;
    }
    const uniqueJobs = Array.from(
      new Map(selectedJobsOnPage.map((job) => [job.jobId, job])).values()
    );
    const clientIds = new Set(uniqueJobs.map((j) => j.clientId));
    if (clientIds.size > 1) {
      setFeedback({
        tone: "error",
        message: INVOICE_MAIL_CLIENT_MISMATCH_MESSAGE,
      });
      return;
    }
    void openSendModalForJobs(uniqueJobs);
  };

  const closeSendModal = () => {
    if (isSendSubmitting) return;
    const composedClientId = pendingMailComposeClientId;
    setSendTargetJobs([]);
    setSendModalError(null);
    setSendInvoiceByJobId({});
    setSendMailVersionOverrideByJobId(null);
    setSendRecipientUserId("");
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
    setRejectModalError(null);
    try {
      const version = await resolveVersion(target);
      await rejectJobReview(target.jobId, {
        reasonType: REVIEW_REJECT_REASON_TYPE,
        reasonDetail,
        version,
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
      setRejectModalError(
        err instanceof Error ? err.message : "Failed to reject review."
      );
      triggerReload();
    } finally {
      setIsRejectSubmitting(false);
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
        if (users.length > 0) {
          setSendRecipientUserId(String(users[0].userId));
        }
      })
      .catch(() => {
        setSendRecipientOptions([]);
        setSendRecipientUserId("");
      })
      .finally(() => setSendRecipientLoading(false));
  }, [sendTargetJobs]);

  const clearSendMailVersionOverrideForJob = (jobId: number) => {
    setSendMailVersionOverrideByJobId((prev) => {
      if (!prev || !(jobId in prev)) return prev;
      const next = { ...prev };
      delete next[jobId];
      return Object.keys(next).length > 0 ? next : null;
    });
  };

  const ensureSendVersionForJob = async (jobId: number): Promise<number> => {
    const override = sendMailVersionOverrideByJobId?.[jobId];
    if (Number.isFinite(override)) return override as number;
    const cached = sendInvoiceByJobId[jobId]?.version;
    if (Number.isFinite(cached)) return cached as number;
    const job = sendTargetJobs.find((j) => j.jobId === jobId);
    if (!job) throw new Error("No target job selected.");
    const resolved = await resolveVersion(job);
    setSendInvoiceByJobId((prev) => ({
      ...prev,
      [jobId]: {
        documents: prev[jobId]?.documents ?? [],
        version: resolved,
      },
    }));
    return resolved;
  };

  const openInvoiceUploadModal = (job: JobSummaryResponse) => {
    setInvoiceUploadModalJob(job);
    setInvoiceUploadDocuments([]);
    setInvoiceUploadVersion(null);
    setInvoiceUploadModalError(null);
    setFeedback(null);
  };

  const closeInvoiceUploadModal = () => {
    if (invoiceUploadUploading || invoiceUploadDeletingId != null) return;
    setInvoiceUploadModalJob(null);
    setInvoiceUploadDocuments([]);
    setInvoiceUploadVersion(null);
    if (invoiceListUploadInputRef.current) invoiceListUploadInputRef.current.value = "";
  };

  const ensureInvoiceUploadVersion = async (): Promise<number> => {
    if (!invoiceUploadModalJob) throw new Error("No job selected.");
    if (Number.isFinite(invoiceUploadVersion)) return invoiceUploadVersion as number;
    const resolved = await resolveVersion(invoiceUploadModalJob);
    setInvoiceUploadVersion(resolved);
    return resolved;
  };

  const handleInvoiceListModalUpload = async (files: FileList | null) => {
    if (!invoiceUploadModalJob || !files || invoiceUploadUploading) return;
    const fileRows = Array.from(files);
    const validationError = validateInvoiceUploadFiles(fileRows);
    if (validationError) {
      setInvoiceUploadModalError(validationError);
      return;
    }
    const jobId = invoiceUploadModalJob.jobId;
    setInvoiceUploadUploading(true);
    setInvoiceUploadModalError(null);
    try {
      const version = await ensureInvoiceUploadVersion();
      const result = await uploadJobInvoiceDocuments(jobId, fileRows, version);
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
      setInvoiceUploadVersion(result.version);
      triggerReload();
    } catch (err) {
      const synced = tryApplyInvoiceVersionConflict(err, jobId, (p) => {
        if (p.documents != null) setInvoiceUploadDocuments(p.documents);
        setInvoiceUploadVersion(p.version);
      });
      if (synced) {
        setInvoiceUploadModalError(JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE);
      } else {
        setInvoiceUploadModalError(
          err instanceof Error
            ? err.message
            : "Failed to upload invoice documents."
        );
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
    setInvoiceUploadModalError(null);
    try {
      const version = await ensureInvoiceUploadVersion();
      const result = await deleteJobInvoiceDocument(jobId, invoiceDocumentId, {
        version,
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
      setInvoiceUploadVersion(result.version);
      triggerReload();
    } catch (err) {
      const synced = tryApplyInvoiceVersionConflict(err, jobId, (p) => {
        if (p.documents != null) setInvoiceUploadDocuments(p.documents);
        setInvoiceUploadVersion(p.version);
      });
      if (synced) {
        setInvoiceUploadModalError(JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE);
      } else {
        setInvoiceUploadModalError(
          err instanceof Error
            ? err.message
            : "Failed to delete invoice document."
        );
      }
      triggerReload();
    } finally {
      setInvoiceUploadDeletingId(null);
    }
  };

  const handleSendSubmit = async () => {
    if (sendTargetJobs.length === 0 || isSendSubmitting) return;
    const subject = sendSubject.trim();
    const sanitizedBodyHtml = sanitizeInvoiceBodyHtml(sendBodyHtml);
    const recipientUserId = Number(sendRecipientUserId);

    for (const job of sendTargetJobs) {
      const ids = (sendInvoiceByJobId[job.jobId]?.documents ?? []).map(
        (d) => d.invoiceDocumentId
      );
      if (ids.length === 0) {
        setSendModalError(
          `${INVOICE_MAIL_NO_DOCUMENTS_MESSAGE} (${invoiceMailOrderNo(job)})`
        );
        return;
      }
    }
    const subjectErr = validateInvoiceMailSubject(sendSubject);
    if (subjectErr) {
      setSendModalError(subjectErr);
      return;
    }
    const bodyErr = validateInvoiceMailBodyHtml(
      sanitizedBodyHtml,
      sendTargetJobs.map((j) => invoiceMailOrderNo(j))
    );
    if (bodyErr) {
      setSendModalError(bodyErr);
      return;
    }
    if (!Number.isInteger(recipientUserId) || recipientUserId <= 0) {
      setSendModalError("Select one recipient user.");
      return;
    }

    setIsSendSubmitting(true);
    setSendModalError(null);
    try {
      const buildSendMailItems = async (): Promise<JobInvoiceSendMailItem[]> =>
        Promise.all(
          sendTargetJobs.map(async (job) => {
            const override = sendMailVersionOverrideByJobId?.[job.jobId];
            let version = Number.isFinite(override)
              ? (override as number)
              : sendInvoiceByJobId[job.jobId]?.version;
            if (!Number.isFinite(version)) {
              version = await ensureSendVersionForJob(job.jobId);
            }
            return {
              jobId: job.jobId,
              version: version as number,
              invoiceDocumentIds: (
                sendInvoiceByJobId[job.jobId]?.documents ?? []
              ).map((d) => d.invoiceDocumentId),
            };
          })
        );

      const mailRequestBase = {
        subject,
        bodyHtml: sanitizedBodyHtml,
        recipientUserId,
      };

      const items = await buildSendMailItems();
      let sendResult;
      try {
        sendResult = await sendJobInvoicesMail({ items, ...mailRequestBase });
      } catch (firstErr) {
        let conflictJobId: number | null = null;
        let conflictVersion: number | null = null;
        for (const job of sendTargetJobs) {
          if (
            tryApplyInvoiceVersionConflict(firstErr, job.jobId, (p) => {
              clearSendMailVersionOverrideForJob(job.jobId);
              setSendInvoiceByJobId((prev) => ({
                ...prev,
                [job.jobId]: {
                  documents: p.documents ?? prev[job.jobId]?.documents ?? [],
                  version: p.version,
                },
              }));
              conflictJobId = job.jobId;
              conflictVersion = p.version;
            })
          ) {
            break;
          }
        }
        if (conflictJobId == null || conflictVersion == null) throw firstErr;
        const retryItems = items.map((item) =>
          item.jobId === conflictJobId
            ? { ...item, version: conflictVersion! }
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
            ? `Invoice email queued for order ${invoiceMailOrderNo(sendTargetJobs[0])} to ${sendResult.recipientEmail}. If delivery fails, you'll see a notification.`
            : `Invoice email queued for ${sentCount} orders to ${sendResult.recipientEmail}. If delivery fails, you'll see a notification.`,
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
            clearSendMailVersionOverrideForJob(job.jobId);
            setSendInvoiceByJobId((prev) => ({
              ...prev,
              [job.jobId]: {
                documents: p.documents ?? prev[job.jobId]?.documents ?? [],
                version: p.version,
              },
            }));
          })
        ) {
          synced = true;
          break;
        }
      }
      if (synced) {
        setSendModalError(JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE);
      } else {
        const message =
          err instanceof OfficeApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Failed to send invoice email.";
        setSendModalError(message);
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
    // Status 필터는 All 탭 전용 — 탭 전환 시 해제, 페이지는 처음으로
    applyOfficeJobsListQueryPatch(next, { page: 0, statusFilter: "" });
    setPickupPanelJob(null);
    setPickupPanelInitialRequestId(null);
    router.push(`${pathname}?${next.toString()}`);
  };

  const handleSort = (field: OfficeJobListSortBy) => {
    const nextSort: { sortBy: OfficeJobListSortBy; sortDir: SortDir } =
      manualSort?.sortBy === field
        ? {
            sortBy: field,
            sortDir: manualSort.sortDir === "asc" ? "desc" : "asc",
          }
        : {
            sortBy: field,
            sortDir: field === "priority" ? "asc" : "desc",
          };
    updateListQuery({ manualSort: nextSort, page: 0 });
  };

  const activePanelFilterCount = useMemo(() => {
    let count = 0;
    if (priorityFilter) count += 1;
    if (isAllActiveQueue && statusFilter) count += 1;
    if (listClientFilter) count += 1;
    if (categoryFilter) count += 1;
    return count;
  }, [
    priorityFilter,
    isAllActiveQueue,
    statusFilter,
    listClientFilter,
    categoryFilter,
  ]);

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (priorityFilter) {
      const label =
        PRIORITY_OPTIONS.find((o) => o.value === priorityFilter)?.label ??
        priorityFilter;
      chips.push({
        key: "priority",
        label: `Priority: ${label}`,
        onRemove: () => {
          updateListQuery({ priorityFilter: "", page: 0 });
        },
      });
    }
    if (isAllActiveQueue && statusFilter) {
      const statusKey = normalizeOfficeJobStatus(statusFilter);
      chips.push({
        key: "status",
        label: `Status: ${
          statusKey ? OFFICE_JOB_STATUS_LABEL[statusKey] : statusFilter
        }`,
        onRemove: () => {
          updateListQuery({ statusFilter: "", page: 0 });
        },
      });
    }
    if (listClientFilter) {
      chips.push({
        key: "client",
        label: `Client: ${listClientFilter.code} — ${listClientFilter.name}`,
        onRemove: () => {
          updateListQuery({ clientFilter: null, page: 0 });
          setClientSearchQuery("");
          setClientSearchOpen(false);
        },
      });
    }
    if (categoryFilter) {
      const categoryName =
        categoryOptions.find((c) => c.code === categoryFilter)?.name ??
        categoryFilter;
      chips.push({
        key: "category",
        label: `Category: ${categoryName}`,
        onRemove: () => {
          updateListQuery({ categoryFilter: "", page: 0 });
        },
      });
    }
    const trimmedKeyword = appliedKeyword.trim();
    if (trimmedKeyword) {
      chips.push({
        key: "keyword",
        label: `Keyword: "${trimmedKeyword}"`,
        onRemove: () => {
          setKeyword("");
          updateListQuery({ keyword: "", page: 0 });
        },
      });
    }
    return chips;
  }, [
    priorityFilter,
    isAllActiveQueue,
    statusFilter,
    listClientFilter,
    categoryFilter,
    categoryOptions,
    appliedKeyword,
    updateListQuery,
  ]);

  const clearAllListFilters = () => {
    setKeyword("");
    updateListQuery({
      priorityFilter: "",
      statusFilter: "",
      clientFilter: null,
      categoryFilter: "",
      keyword: "",
      page: 0,
    });
    setClientSearchQuery("");
    setClientSearchOpen(false);
  };

  const applyKeywordImmediately = () => {
    updateListQuery({ keyword, page: 0 });
  };

  const handleJobRowClick = (
    event: React.MouseEvent<HTMLTableRowElement>,
    jobId: number
  ) => {
    if (isOfficeJobRowInteractiveTarget(event.target)) return;
    router.push(`/office/jobs/${jobId}`);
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

      <div className="relative z-20 mb-4 flex justify-end">
        <div className="w-fit max-w-full">
          <div className="overflow-x-auto">
            <div
              role="tablist"
              aria-label="Jobs queue tabs"
              className="inline-flex w-max flex-nowrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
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
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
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

          <div className="mt-1 w-full">
              <div className="flex items-stretch gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden
                  />
                  <input
                    id="filter-keyword"
                    type="search"
                    placeholder="JobNo or remarks"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && applyKeywordImmediately()}
                    className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                    aria-label="Search by job number or remarks"
                  />
                </div>
                <div ref={filtersPanelRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setFiltersPanelOpen((open) => !open)}
                    aria-expanded={filtersPanelOpen}
                    aria-haspopup="dialog"
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#0070ba] focus:ring-offset-1 ${
                      filtersPanelOpen || activePanelFilterCount > 0
                        ? "border-[#0070ba]/40 bg-sky-50 text-[#0070ba]"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden />
                    Filters
                    {activePanelFilterCount > 0 ? (
                      <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[#0070ba] px-1.5 text-xs font-semibold text-white">
                        {activePanelFilterCount}
                      </span>
                    ) : null}
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${filtersPanelOpen ? "rotate-180" : ""}`}
                      aria-hidden
                    />
                  </button>
                  {filtersPanelOpen ? (
                    <div
                      role="dialog"
                      aria-label="Job list filters"
                      className="absolute right-0 top-full z-[100] mt-1 w-72 rounded-lg border border-slate-200 bg-white p-4 shadow-lg"
                    >
                      <div className="space-y-3">
                        <div>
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
                              updateListQuery({
                                priorityFilter: e.target.value,
                                page: 0,
                              });
                            }}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
                          >
                            <option value="">All priorities</option>
                            {PRIORITY_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        {isAllActiveQueue ? (
                          <div>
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
                                updateListQuery({
                                  statusFilter: e.target.value,
                                  page: 0,
                                });
                              }}
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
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
                        <div>
                          <span className="mb-1 block text-xs font-medium text-slate-600">
                            Client
                          </span>
                          <div ref={clientFilterRef} className="relative">
                            <div className="flex w-full items-center rounded-md border border-slate-300 bg-white focus-within:border-[#0070ba] focus-within:ring-1 focus-within:ring-[#0070ba]">
                              <button
                                type="button"
                                id="filter-client"
                                aria-expanded={clientSearchOpen}
                                aria-haspopup="listbox"
                                aria-label="Client filter"
                                onClick={() => setClientSearchOpen((o) => !o)}
                                className={`min-w-0 flex-1 truncate px-2.5 py-2 text-left text-sm ${
                                  listClientFilter
                                    ? "font-medium text-slate-900"
                                    : "text-slate-400"
                                }`}
                              >
                                {listClientFilter
                                  ? `${listClientFilter.code} — ${listClientFilter.name}`
                                  : "All clients"}
                              </button>
                              {listClientFilter ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateListQuery({
                                      clientFilter: null,
                                      page: 0,
                                    });
                                    setClientSearchQuery("");
                                    setClientSearchOpen(false);
                                  }}
                                  className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                  aria-label="Clear client filter"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => setClientSearchOpen((o) => !o)}
                                className="shrink-0 px-2 py-2 text-slate-500"
                                aria-label="Toggle client search"
                              >
                                <ChevronDown
                                  className={`h-4 w-4 transition-transform ${clientSearchOpen ? "rotate-180" : ""}`}
                                  aria-hidden
                                />
                              </button>
                            </div>
                            {clientSearchOpen ? (
                              <div className="absolute left-0 right-0 top-full z-[110] mt-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
                                <div className="border-b border-slate-100 p-1.5">
                                  <input
                                    ref={clientSearchInputRef}
                                    type="search"
                                    value={clientSearchQuery}
                                    onChange={(e) =>
                                      setClientSearchQuery(e.target.value)
                                    }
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
                                      <Loader2
                                        className="h-4 w-4 animate-spin"
                                        aria-hidden
                                      />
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
                                            updateListQuery({
                                              clientFilter: {
                                                clientId: c.clientId,
                                                code: c.code,
                                                name: c.name,
                                              },
                                              page: 0,
                                            });
                                            setClientSearchQuery("");
                                            setClientSearchOpen(false);
                                          }}
                                          className="flex w-full px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                                        >
                                          <span className="font-medium text-slate-900">
                                            {c.code}
                                          </span>
                                          <span className="ml-2 truncate text-slate-600">
                                            {c.name}
                                          </span>
                                        </button>
                                      </li>
                                    ))
                                  )}
                                </ul>
                              </div>
                            ) : null}
                          </div>
                        </div>
                        <div>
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
                                  // 콜백 시점의 최신 URL 기준 (클로저의 categoryFilter는 stale 가능)
                                  const current = parseOfficeJobsListQuery(
                                    new URLSearchParams(window.location.search)
                                  ).categoryFilter;
                                  if (
                                    current &&
                                    !active.some((c) => c.code === current)
                                  ) {
                                    updateListQuery({
                                      categoryFilter: "",
                                      page: 0,
                                    });
                                  }
                                });
                                return;
                              }
                              updateListQuery({ categoryFilter: v, page: 0 });
                            }}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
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
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
              {activeFilterChips.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1.5">
                  {activeFilterChips.map((chip) => (
                    <span
                      key={chip.key}
                      className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-2.5 pr-1 text-xs text-slate-700"
                    >
                      <span className="truncate">{chip.label}</span>
                      <button
                        type="button"
                        onClick={chip.onRemove}
                        className="shrink-0 rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                        aria-label={`Remove ${chip.label}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={clearAllListFilters}
                    className="text-xs font-medium text-[#0070ba] hover:underline"
                  >
                    Clear all
                  </button>
                </div>
              ) : null}
            </div>
        </div>
      </div>

      {isHandoffQueue ? (
        <OfficePickupSignatureQueueList
          embedded
          onQueueMutation={triggerReload}
          filters={handoffQueueFilters}
        />
      ) : (
        <>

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
                    {group.jobs.map((j) => invoiceMailOrderNo(j)).join(", ")}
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

      {isPickupQueue && !loading && content.length > 0 ? (
        <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isAllSelectedOnPage}
                onChange={toggleSelectAllOnPage}
                className="h-4 w-4 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
                disabled={isSelectionBusy}
                aria-label="Select all jobs on page"
              />
              Select all on page
            </label>
            <span className="text-sm tabular-nums text-slate-500">
              {selectedJobsOnPage.length} selected
              {selectedBulkPickupCount > 0
                ? ` · ${selectedBulkPickupCount} with pickup proposals`
                : null}
            </span>
            {canMutatePickupSchedule ? (
              <button
                type="button"
                onClick={() => setPickupBulkReviewOpen(true)}
                disabled={
                  selectedBulkPickupCount === 0 || pickupBulkReviewOverLimit
                }
                title={
                  pickupBulkReviewOverLimit
                    ? `Select at most ${PICKUP_BATCH_MAX_ITEMS} jobs with pickup proposals`
                    : undefined
                }
                className="inline-flex items-center gap-2 rounded-md border border-[#0070ba] bg-white px-3 py-1.5 text-sm font-medium text-[#0070ba] hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-60"
              >
                Bulk pickup review ({selectedBulkPickupCount})
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleSendInvoiceEmailSelected}
              disabled={
                selectedJobsOnPage.length === 0 ||
                isSendModalOpening ||
                isSendSubmitting
              }
              className="inline-flex items-center gap-2 rounded-md bg-[#0070ba] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#005ea6] disabled:pointer-events-none disabled:opacity-60"
            >
              {isSendModalOpening ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              Send invoice email ({selectedJobsOnPage.length})
            </button>
          </div>
          <Link
            href="/office/pickup-requests"
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#0070ba] bg-white px-3 py-2 text-sm font-medium text-[#0070ba] transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <ClipboardList className="h-4 w-4" aria-hidden />
            All pickup requests
          </Link>
        </div>
      ) : null}

      {isSelectableQueue && !isPickupQueue ? (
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
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-200">
                  {isSelectableQueue ? (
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
                  {isInvoiceQueue ? (
                    <th className="px-4 py-3 font-medium text-slate-700">
                      Amount
                    </th>
                  ) : null}
                  <th className="px-4 py-3 font-medium text-slate-700">By</th>
                  <th className="w-24 px-3 py-3 font-medium text-slate-700">
                    Progress
                  </th>
                  {isReviewQueue ? (
                    <th className="px-4 py-3 font-medium text-slate-700">
                      Items
                    </th>
                  ) : null}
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
                    onClick={(event) => handleJobRowClick(event, job.jobId)}
                    className={`group cursor-pointer border-b border-l-[3px] border-b-slate-200 last:border-b-0 hover:bg-slate-50/80 ${
                      i % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                    } ${selectedIdSet.has(job.jobId) ? "!bg-blue-50/60" : ""} ${
                      isPickupPanelOpen ? "!bg-sky-50/70" : ""
                    } ${getJobListPriorityRowClass(job.priority)} ${getJobListPriorityAccentBarClass(job.priority)}`}
                  >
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
                    <td className="px-4 py-3">
                      <span className={getJobListPriorityCellClass(job.priority)}>
                        {formatJobListPriority(job.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${getOfficeJobListStatusBadgeClass(job.status)}`}
                        >
                          {formatOfficeJobStatusLabel(job.status)}
                        </span>
                        {normalizeOfficeJobStatus(job.status) ===
                        "remake_in_progress" ? (
                          <span className="inline-flex rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-800">
                            Remake
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/office/jobs/${job.jobId}`}
                        className="font-semibold text-[#0070ba] hover:underline"
                      >
                        {job.jobNo}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {job.orderNo ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {job.clientName ?? `#${job.clientId}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatOrderAtDate(job.orderAt)}
                    </td>
                    {isInvoiceQueue ? (
                      <td className="px-4 py-3 text-sm tabular-nums text-slate-700">
                        {formatAud(job.amount)}
                      </td>
                    ) : null}
                    <td className="px-4 py-3 text-xs text-slate-500">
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
                    {isReviewQueue ? (
                      <td className="px-4 py-3">
                        <OfficeJobListItemsBadge
                          itemsPlaced={job.itemsPlaced}
                          itemsTotal={job.itemsTotal}
                        />
                      </td>
                    ) : null}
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
                        {!isPickupQueue ? (
                          <Link
                            href={`/office/jobs/${job.jobId}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-600 opacity-0 transition-opacity hover:bg-slate-100 hover:text-[#0070ba] focus-visible:opacity-100 group-hover:opacity-100"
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
                  onClick={() =>
                    updateListQuery({ page: Math.max(0, page - 1) })
                  }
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
                  onClick={() =>
                    updateListQuery({
                      page: Math.min(totalPages - 1, page + 1),
                    })
                  }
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
            canMutatePickupSchedule={canMutatePickupSchedule}
          />
        ) : null}
      </div>

        </>
      )}

      {canMutatePickupSchedule ? (
        <OfficePickupBulkReviewModal
          open={pickupBulkReviewOpen}
          items={selectedBulkPickupList}
          onClose={() => setPickupBulkReviewOpen(false)}
          onSuccess={(message) => {
            setFeedback({ tone: "success", message });
            const bulkJobIds = new Set(
              selectedBulkPickupList.map((item) => item.jobId)
            );
            setSelectedJobIds((prev) =>
              prev.filter((id) => !bulkJobIds.has(id))
            );
            setPickupBulkReviewOpen(false);
            triggerReload();
          }}
          onListRefresh={triggerReload}
        />
      ) : null}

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
            {invoiceUploadModalError ? (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {invoiceUploadModalError}
              </div>
            ) : null}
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
            {rejectModalError ? (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {rejectModalError}
              </div>
            ) : null}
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
      {sendTargetJobs.length > 0 ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="shrink-0 border-b border-slate-100 px-5 pt-5 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">Send invoice email</h2>
              <p className="mt-1 text-sm text-slate-600">
                {sendTargetJobs.length === 1 ? (
                  <>
                    Order{" "}
                    <span className="font-medium">
                      {invoiceMailOrderNo(sendTargetJobs[0])}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-medium">{sendTargetJobs.length} orders</span>
                    <span className="text-slate-500">
                      {" "}
                      ({sendTargetJobs.map((j) => invoiceMailOrderNo(j)).join(", ")})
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
                These files will be listed in the email. Clients can view and download them in the
                client portal.
              </p>
              <div className="mt-2 rounded-lg border border-slate-200 p-3">
                {sendTargetJobs.length === 1 ? (
                  <div>
                    {sendTargetJobs.map((job) => {
                      const docs = sendInvoiceByJobId[job.jobId]?.documents ?? [];
                      return (
                        <div key={job.jobId}>
                          <ul className="space-y-2">
                            {docs.map((doc) => (
                              <li
                                key={doc.invoiceDocumentId}
                                className="rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-700"
                              >
                                <span className="min-w-0 truncate">{doc.fileName}</span>
                              </li>
                            ))}
                          </ul>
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
                          open
                        >
                          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium text-slate-800 [&::-webkit-details-marker]:hidden">
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                            <span className="min-w-0 truncate">{invoiceMailOrderNo(job)}</span>
                            <span className="shrink-0 font-normal text-slate-500">
                              · {docs.length} {fileLabel}
                            </span>
                          </summary>
                          <div className="border-t border-slate-100 px-3 py-2">
                            <ul className="space-y-2">
                              {docs.map((doc) => (
                                <li
                                  key={doc.invoiceDocumentId}
                                  className="rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-700"
                                >
                                  <span className="min-w-0 truncate">{doc.fileName}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </details>
                      );
                    })}
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  {totalSendInvoiceDocuments} file(s) included in this notification.
                </p>
              </div>

              <label className="mt-4 block text-sm font-medium text-slate-700">
                Recipient
              </label>
              <select
                value={sendRecipientUserId}
                onChange={(e) => setSendRecipientUserId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba]"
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

            {sendModalError ? (
              <div className="shrink-0 border-t border-slate-100 px-5 pt-3">
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {sendModalError}
                </div>
              </div>
            ) : null}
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
