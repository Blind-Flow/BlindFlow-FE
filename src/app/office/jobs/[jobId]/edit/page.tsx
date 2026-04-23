/** Job edit: form fields, save, status change */
"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  Loader2,
  ChevronDown,
  X,
  RefreshCw,
} from "lucide-react";
import {
  getJob,
  getJobSteps,
  getJobs,
  updateJob,
  updateJobStatus,
  resumeJob,
  shipFromHoldJob,
  remakeJob,
  createSectionStep,
  updateStepWorkstation,
  deleteStep,
  getJobFiles,
  presignJobFileUpload,
  completeJobFileUpload,
  presignJobFileDownload,
  deleteJobFile,
  holdOfficeSectionStep,
  resumeOfficeSectionStep,
  resetStartOfficeSectionStep,
  rollbackCompleteOfficeSectionStep,
} from "@/lib/api/jobs";
import { OfficeApiError } from "@/lib/api/office";
import { getClient, searchClients } from "@/lib/api/clients";
import { getCategoryList } from "@/lib/api/categories";
import type {
  FieldSchemaItem,
  JobDetailResponse,
  ItemDetailDto,
  JobSummaryResponse,
  JobUpdateItem,
  JobUpdateRequest,
  StepDetailDto,
  JobStepsSectionDto,
  JobFileAttachment,
} from "@/types/job";
import type { ClientResponse } from "@/types/client";
import type { CategoryResponse } from "@/types/category";
import JobHistoryTablePanel from "../../history/_components/JobHistoryTablePanel";
import {
  OrderInfoGroupList,
  OrderInfoSubsection,
} from "@/app/office/_components/OrderInfoSubsection";
import {
  ORDER_INFO_EDIT_CONTROL_CLASS,
  ORDER_INFO_EDIT_TEXTAREA_CLASS,
  ORDER_INFO_CLIENT_TRIGGER_CLASS,
  ORDER_INFO_READONLY_BOX_CLASS,
} from "@/app/office/_components/orderInfoAppearance";
import { useOfficeCategoryModal } from "@/app/office/_components/OfficeCategoryModalContext";
import {
  JobStepsSectionTabBar,
  normalizeFieldSchemaName,
  officeSectionStepStatusStyle,
} from "../_components/jobDetailShared";
import {
  JOB_PRIORITY_NUMBER,
  OFFICE_JOB_STATUS_LABEL,
  PATCH_TARGETS_BY_CURRENT_STATUS,
  normalizeOfficeJobStatus,
  officeJobPrioritySlug,
} from "@/constants/job";
import type { OfficeJobStatusValue } from "@/constants/job";
import {
  canMutateStepsForOffice,
  JOB_SECTION_STEP_STATUS,
  OFFICE_JOB_SECTION_STEP_ERROR_CODE,
  OFFICE_JOB_SECTION_STEP_ERROR_MESSAGE_BY_CODE,
  OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE,
} from "@/constants/jobSectionStepOffice";
import { useWorkstationOptions } from "@/hooks/useWorkstationOptions";

type JobActionModalType = "ship-from-hold" | "remake";

type SectionStepOfficeModalState =
  | null
  | { kind: "hold"; step: StepDetailDto }
  | { kind: "resume"; step: StepDetailDto }
  | { kind: "reset-start"; step: StepDetailDto }
  | { kind: "rollback"; step: StepDetailDto };

function sectionStepOfficeBlockBanner(
  gate: ReturnType<typeof canMutateStepsForOffice>
): string | null {
  if (gate.allowed) return null;
  if (gate.blockReason === "job_on_hold") {
    return OFFICE_JOB_SECTION_STEP_ERROR_MESSAGE_BY_CODE[
      OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE.JOB_ON_HOLD
    ];
  }
  if (gate.blockReason === "job_status_not_allowed") {
    return OFFICE_JOB_SECTION_STEP_ERROR_MESSAGE_BY_CODE[
      OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE.OFFICE_STEP_JOB
    ];
  }
  return "Job status is missing or unknown. Step correction actions are disabled.";
}

function resolveSectionStepOfficeError(err: unknown, fallback: string): string {
  if (err instanceof OfficeApiError) {
    const mapped = OFFICE_JOB_SECTION_STEP_ERROR_MESSAGE_BY_CODE[err.code];
    if (mapped) return mapped;
    const fe = err.fieldErrors;
    if (fe && Object.keys(fe).length) {
      return Object.entries(fe)
        .map(([k, v]) => `${k}: ${v}`)
        .join(" ");
    }
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

const STATUS_ERROR_MESSAGE_BY_CODE: Record<string, string> = {
  JOB409_RESUME:
    "현재 상태에서는 재개할 수 없습니다. 다른 사용자가 변경했을 수 있으니 새로고침 후 다시 시도해 주세요.",
  JOB409_SHIP_FROM_HOLD_STATE:
    "현재 상태에서는 출고 종결을 진행할 수 없습니다. 새로고침 후 상태를 확인해 주세요.",
  JOB409_SHIP_FROM_HOLD_PICKUP:
    "픽업이 진행 중인 작업은 출고 종결할 수 없습니다. 새로고침 후 다시 확인해 주세요.",
  JOB409_REMAKE_STATE:
    "현재 상태에서는 Remake를 시작할 수 없습니다. 새로고침 후 다시 시도해 주세요.",
  JOB409_REMAKE_DUP:
    "이미 Remake가 진행 중입니다. 새로고침 후 최신 상태를 확인해 주세요.",
};

function prioritySlugToNumber(value: string): 1 | 2 | 3 | undefined {
  if (value === "urgent") return JOB_PRIORITY_NUMBER.URGENT;
  if (value === "normal") return JOB_PRIORITY_NUMBER.NORMAL;
  if (value === "low") return JOB_PRIORITY_NUMBER.LOW;
  return undefined;
}

export default function JobEditPage() {
  const params = useParams();
  const router = useRouter();
  const { openManageCategories } = useOfficeCategoryModal();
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
  const clientSearchInputRef = useRef<HTMLInputElement>(null);
  const [categoryList, setCategoryList] = useState<CategoryResponse[]>([]);
  const [categoryIdValue, setCategoryIdValue] = useState("");
  const [bayNumberValue, setBayNumberValue] = useState("");
  const [orderAtValue, setOrderAtValue] = useState("");
  const [estimateDeliveryValue, setEstimateDeliveryValue] = useState("");
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [attachments, setAttachments] = useState<JobFileAttachment[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [uploadingOriginalFile, setUploadingOriginalFile] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<number | null>(null);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<number | null>(null);
  const [filesDropdownOpen, setFilesDropdownOpen] = useState(false);
  const filesDropdownRef = useRef<HTMLDivElement>(null);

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
  const [actionModalType, setActionModalType] = useState<JobActionModalType | null>(null);
  const [actionReasonType, setActionReasonType] = useState("");
  const [actionReasonDetail, setActionReasonDetail] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  /** 참조 Job (표시용 jobNo + PATCH 시 jobId 배열) */
  const [referencedJobs, setReferencedJobs] = useState<
    { jobId: number; jobNo: string }[]
  >([]);
  const [refJobKeyword, setRefJobKeyword] = useState("");
  const [refJobResults, setRefJobResults] = useState<JobSummaryResponse[]>([]);
  const [refJobSearchLoading, setRefJobSearchLoading] = useState(false);
  const loadJobSeqRef = useRef(0);

  /** Job detail content view: Section (items only) vs Section Steps (공정 단계 타임라인) */
  const [detailView, setDetailView] = useState<"section" | "steps" | "history">("section");
  const [jobStepsSections, setJobStepsSections] = useState<JobStepsSectionDto[] | null>(null);
  const [stepsLoading, setStepsLoading] = useState(false);
  const [stepsError, setStepsError] = useState<string | null>(null);
  const [stepsSectionTabId, setStepsSectionTabId] = useState<number | null>(null);
  const [newStepName, setNewStepName] = useState("");
  const [newStepWorkstationId, setNewStepWorkstationId] = useState("");
  const [creatingStep, setCreatingStep] = useState(false);
  const [updatingStepIds, setUpdatingStepIds] = useState<number[]>([]);
  const [deletingStepIds, setDeletingStepIds] = useState<number[]>([]);
  const [sectionStepOfficeModal, setSectionStepOfficeModal] =
    useState<SectionStepOfficeModalState>(null);
  const [sectionStepOfficeReasonDetail, setSectionStepOfficeReasonDetail] =
    useState("");
  const [sectionStepOfficeReasonType, setSectionStepOfficeReasonType] =
    useState("");
  const [savingSectionStepOffice, setSavingSectionStepOffice] = useState(false);
  const [officeSectionStepBusyIds, setOfficeSectionStepBusyIds] = useState<
    number[]
  >([]);
  const originalFileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    options: workstationOptions,
    isLoading: workstationLoading,
    error: workstationError,
  } = useWorkstationOptions();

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

  const isStepDeleteAllowed = (status: string): boolean => {
    const normalized = status.trim().toUpperCase();
    return normalized === "PENDING" || normalized === "HOLD";
  };

  const handleCreateStep = async (sectionId: number) => {
    if (creatingStep) return;
    const stepName = newStepName.trim();
    const workstationId = Number(newStepWorkstationId);
    if (!stepName) {
      setError("Step name is required.");
      return;
    }
    if (!Number.isInteger(workstationId) || workstationId <= 0) {
      setError("Please select a workstation.");
      return;
    }

    setCreatingStep(true);
    setError(null);
    try {
      await createSectionStep(sectionId, { stepName, workstationId });
      setSuccessMessage("Step added.");
      setNewStepName("");
      setNewStepWorkstationId("");
      await loadJobSteps();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add step.");
    } finally {
      setCreatingStep(false);
    }
  };

  const handleUpdateStepWorkstation = async (stepId: number, workstationId: number) => {
    if (updatingStepIds.includes(stepId)) return;
    if (!Number.isInteger(workstationId) || workstationId <= 0) {
      setError("Please select a valid workstation.");
      return;
    }

    setUpdatingStepIds((prev) => [...prev, stepId]);
    setError(null);
    try {
      await updateStepWorkstation(stepId, { workstationId });
      setSuccessMessage("Workstation updated.");
      await loadJobSteps();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update workstation."
      );
    } finally {
      setUpdatingStepIds((prev) => prev.filter((id) => id !== stepId));
    }
  };

  const handleDeleteStep = async (stepId: number, status: string) => {
    if (!isStepDeleteAllowed(status)) return;
    if (deletingStepIds.includes(stepId)) return;

    setDeletingStepIds((prev) => [...prev, stepId]);
    setError(null);
    try {
      await deleteStep(stepId);
      setSuccessMessage("Step deleted.");
      await loadJobSteps();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete step.");
    } finally {
      setDeletingStepIds((prev) => prev.filter((id) => id !== stepId));
    }
  };

  const loadAttachments = useCallback(() => {
    if (Number.isNaN(jobId)) return;
    setLoadingAttachments(true);
    getJobFiles(jobId)
      .then((rows) => setAttachments(rows))
      .catch(() => setAttachments([]))
      .finally(() => setLoadingAttachments(false));
  }, [jobId]);

  const uploadOriginalFile = useCallback(
    async (file: File) => {
      if (Number.isNaN(jobId)) return;
      setError(null);
      setUploadingOriginalFile(true);
      try {
        const presigned = await presignJobFileUpload(jobId, {
          originalFilename: file.name,
          contentType: file.type || undefined,
        });
        const putRes = await fetch(presigned.uploadUrl, {
          method: "PUT",
          headers: file.type ? { "Content-Type": file.type } : undefined,
          body: file,
        });
        if (!putRes.ok) {
          throw new Error(`S3 upload failed (${putRes.status}).`);
        }
        await completeJobFileUpload(jobId, {
          objectKey: presigned.objectKey,
          fileName: file.name,
        });
        setOriginalFile(null);
        if (originalFileInputRef.current) {
          originalFileInputRef.current.value = "";
        }
        await loadAttachments();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to upload original file."
        );
      } finally {
        setUploadingOriginalFile(false);
      }
    },
    [jobId, loadAttachments]
  );

  const handleDownloadAttachment = useCallback(
    async (attachment: JobFileAttachment) => {
      if (Number.isNaN(jobId)) return;
      setError(null);
      setDownloadingAttachmentId(attachment.attachmentId);
      try {
        const res = await presignJobFileDownload(jobId, attachment.attachmentId);
        window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to prepare file download."
        );
      } finally {
        setDownloadingAttachmentId(null);
      }
    },
    [jobId]
  );

  const handleDeleteAttachment = useCallback(
    async (attachment: JobFileAttachment) => {
      if (Number.isNaN(jobId)) return;
      setError(null);
      setDeletingAttachmentId(attachment.attachmentId);
      try {
        await deleteJobFile(jobId, attachment.attachmentId);
        await loadAttachments();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to delete file."
        );
      } finally {
        setDeletingAttachmentId(null);
      }
    },
    [jobId, loadAttachments]
  );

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
    const loadSeq = ++loadJobSeqRef.current;
    getJob(jobId)
      .then((res) => {
        if (loadJobSeqRef.current !== loadSeq) return;
        setJob(res);
        setRemarks(res.remarks ?? "");
        setJobNoValue(res.jobNo ?? "");
        setOrderNoValue(res.orderNo ?? "");
        setPriorityValue(officeJobPrioritySlug(res.priority));
        setPickupType(res.pickupType ?? "");
        setClientIdValue(String(res.clientId));
        setCategoryIdValue(String(res.categoryId));
        getClient(res.clientId)
          .then((c) => {
            if (loadJobSeqRef.current !== loadSeq) return;
            setSelectedClient({
              clientId: c.clientId,
              code: c.code,
              name: c.name,
            });
          })
          .catch(() => {
            if (loadJobSeqRef.current !== loadSeq) return;
            setSelectedClient(null);
          });
        setBayNumberValue(
          res.bayNumber != null ? String(res.bayNumber) : ""
        );
        setOrderAtValue(isoToDatetimeLocal(res.orderAt ?? ""));
        setEstimateDeliveryValue(res.estimateDelivery ?? "");
        const refIds = (res.referencedJobIds ?? []).filter((id) => id !== res.jobId);
        setReferencedJobs(refIds.map((id) => ({ jobId: id, jobNo: `#${id}` })));
        setRefJobKeyword("");
        setRefJobResults([]);
        if (refIds.length > 0) {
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
            if (loadJobSeqRef.current !== loadSeq) return;
            setReferencedJobs(rows);
          });
        }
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
    loadAttachments();
  }, [loadAttachments]);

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
        setClientSearchQuery("");
      }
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

  useEffect(() => {
    if (!clientSearchOpen) return;
    const id = requestAnimationFrame(() => clientSearchInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [clientSearchOpen]);

  useEffect(() => {
    const q = refJobKeyword.trim();
    if (!q) {
      setRefJobResults([]);
      setRefJobSearchLoading(false);
      return;
    }
    setRefJobSearchLoading(true);
    setRefJobResults([]);
    let cancelled = false;
    const t = window.setTimeout(() => {
      getJobs({ keyword: q, page: 0, size: 15 })
        .then((page) => {
          if (!cancelled) setRefJobResults(page.content ?? []);
        })
        .catch(() => {
          if (!cancelled) setRefJobResults([]);
        })
        .finally(() => {
          if (!cancelled) setRefJobSearchLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [refJobKeyword]);

  const handleSubmitContent = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!job || Number.isNaN(jobId)) return;
      setError(null);
      setItemsJsonError(null);

      const trimmedRemarks = remarks.trim();
      if (trimmedRemarks.length > 5000) {
        setError("Remarks must be 5000 characters or fewer.");
        return;
      }

      const trimmedOrderNo = orderNoValue.trim();
      if (trimmedOrderNo.length > 50) {
        setError("Order No must be 50 characters or fewer.");
        return;
      }

      const trimmedPickupType = pickupType.trim();
      if (trimmedPickupType.length > 30) {
        setError("Pickup type must be 30 characters or fewer.");
        return;
      }

      if (bayNumberValue.trim() !== "") {
        const bayNumberParsed = Number(bayNumberValue);
        if (!Number.isInteger(bayNumberParsed)) {
          setError("Bay number must be an integer.");
          return;
        }
        if (bayNumberParsed < 1 || bayNumberParsed > 100) {
          setError("Bay number must be between 1 and 100.");
          return;
        }
      }

      const body: JobUpdateRequest = {};

      if (trimmedRemarks !== (job.remarks ?? "")) {
        body.remarks = trimmedRemarks || undefined;
      }

      if (trimmedOrderNo !== (job.orderNo ?? "")) {
        body.orderNo = trimmedOrderNo;
      }

      if (priorityValue !== officeJobPrioritySlug(job.priority)) {
        body.priority = prioritySlugToNumber(priorityValue);
      }

      if (trimmedPickupType !== (job.pickupType ?? "")) {
        body.pickupType = trimmedPickupType || undefined;
      }

      const bayNum =
        bayNumberValue.trim() === ""
          ? undefined
          : Number.isNaN(Number(bayNumberValue))
          ? undefined
          : Number(bayNumberValue);
      if (bayNum != null && bayNum !== job.bayNumber) {
        body.bayNumber = bayNum;
      }

      const nextRefIds = referencedJobs.map((r) => r.jobId);
      const origRefIds = [...(job.referencedJobIds ?? [])]
        .filter((id) => id !== jobId)
        .sort((a, b) => a - b);
      const sortedNext = [...nextRefIds].sort((a, b) => a - b);
      const refsChanged =
        origRefIds.length !== sortedNext.length ||
        origRefIds.some((id, i) => id !== sortedNext[i]);
      if (refsChanged) {
        body.referencedJobIds = nextRefIds;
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
      orderNoValue,
      priorityValue,
      pickupType,
      bayNumberValue,
      itemsJson,
      newItems,
      removedItemIds,
      referencedJobs,
      loadJob,
    ]
  );

  const currentStatus = normalizeOfficeJobStatus(job?.status);
  const patchTargets = currentStatus
    ? PATCH_TARGETS_BY_CURRENT_STATUS[currentStatus]
    : [];
  const statusOptions = patchTargets.map((value) => ({
    value,
    label: OFFICE_JOB_STATUS_LABEL[value],
  }));
  const canOpenStatusModal = statusOptions.length > 0;
  const isHoldStatus = currentStatus === "hold";
  const isShippedStatus = currentStatus === "shipped";

  const resolveStatusActionErrorMessage = (err: unknown, fallback: string): string => {
    if (err instanceof OfficeApiError) {
      return STATUS_ERROR_MESSAGE_BY_CODE[err.code] ?? err.message;
    }
    if (err instanceof Error) return err.message;
    return fallback;
  };

  const openStatusModal = () => {
    if (!job || !canOpenStatusModal) return;
    setStatusValue(statusOptions[0]?.value ?? "");
    setReasonType("");
    setReasonDetail("");
    setStatusModalOpen(true);
  };

  const handleSubmitStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || Number.isNaN(jobId) || !currentStatus) return;
    if (!statusValue) return;
    const trimmedReasonType = reasonType.trim();
    const trimmedReasonDetail = reasonDetail.trim();
    if (!trimmedReasonType || !trimmedReasonDetail) {
      setError("Reason type and reason detail are required.");
      return;
    }
    if (!patchTargets.includes(statusValue as OfficeJobStatusValue)) {
      setError("The selected status transition is not allowed.");
      return;
    }
    setSavingStatus(true);
    setError(null);
    updateJobStatus(jobId, {
      status: statusValue,
      reasonType: trimmedReasonType,
      reasonDetail: trimmedReasonDetail,
      expectedUpdatedAt: job.updatedAt,
    })
      .then(() => {
        setStatusModalOpen(false);
        setSuccessMessage("Status updated.");
        loadJob();
        setTimeout(() => setSuccessMessage(null), 2500);
      })
      .catch((err) => {
        setError(resolveStatusActionErrorMessage(err, "Failed to update status."));
      })
      .finally(() => setSavingStatus(false));
  };

  const openActionModal = (type: JobActionModalType) => {
    setActionModalType(type);
    setActionReasonType("");
    setActionReasonDetail("");
  };

  const closeActionModal = () => {
    if (savingAction) return;
    setActionModalType(null);
  };

  const handleResume = async () => {
    if (!job || Number.isNaN(jobId)) return;
    setSavingAction(true);
    setError(null);
    try {
      await resumeJob(jobId, { expectedUpdatedAt: job.updatedAt });
      setSuccessMessage("Job resumed.");
      await loadJob();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      setError(resolveStatusActionErrorMessage(err, "Failed to resume job."));
    } finally {
      setSavingAction(false);
    }
  };

  const handleSubmitAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || Number.isNaN(jobId) || !actionModalType) return;
    const trimmedType = actionReasonType.trim();
    const trimmedDetail = actionReasonDetail.trim();
    if (actionModalType === "ship-from-hold" && !trimmedType) {
      setError("Reason type is required.");
      return;
    }
    if (!trimmedDetail) {
      setError("Reason detail is required.");
      return;
    }
    setSavingAction(true);
    setError(null);
    try {
      if (actionModalType === "ship-from-hold") {
        await shipFromHoldJob(jobId, {
          reasonType: trimmedType,
          reasonDetail: trimmedDetail,
          expectedUpdatedAt: job.updatedAt,
        });
      } else {
        await remakeJob(jobId, {
          reasonDetail: trimmedDetail,
          expectedUpdatedAt: job.updatedAt,
        });
      }
      setActionModalType(null);
      setSuccessMessage(actionModalType === "ship-from-hold" ? "Job shipped." : "Remake started.");
      await loadJob();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      const fallback =
        actionModalType === "ship-from-hold"
          ? "Failed to complete ship-from-hold."
          : "Failed to start remake.";
      setError(resolveStatusActionErrorMessage(err, fallback));
    } finally {
      setSavingAction(false);
    }
  };

  const sectionStepOfficeGate = useMemo(
    () => canMutateStepsForOffice(job?.status),
    [job?.status]
  );

  const closeSectionStepOfficeModal = useCallback(() => {
    if (savingSectionStepOffice) return;
    setSectionStepOfficeModal(null);
    setSectionStepOfficeReasonDetail("");
    setSectionStepOfficeReasonType("");
  }, [savingSectionStepOffice]);

  const openSectionStepOfficeModal = useCallback(
    (
      kind: "hold" | "resume" | "reset-start" | "rollback",
      step: StepDetailDto
    ) => {
      setError(null);
      setSectionStepOfficeReasonDetail("");
      setSectionStepOfficeReasonType("");
      if (kind === "hold") setSectionStepOfficeModal({ kind: "hold", step });
      else if (kind === "resume") setSectionStepOfficeModal({ kind: "resume", step });
      else if (kind === "reset-start")
        setSectionStepOfficeModal({ kind: "reset-start", step });
      else setSectionStepOfficeModal({ kind: "rollback", step });
    },
    []
  );

  const handleSubmitSectionStepOfficeModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const modal = sectionStepOfficeModal;
    if (!modal || modal.kind === "resume") return;

    const stepId = modal.step.stepId;
    const expectedUpdatedAt = modal.step.updatedAt;

    if (modal.kind === "hold" || modal.kind === "rollback") {
      const trimmedDetail = sectionStepOfficeReasonDetail.trim();
      if (!trimmedDetail) {
        setError("Reason detail is required.");
        return;
      }
      if (trimmedDetail.length > 2000) {
        setError("Reason detail must be at most 2000 characters.");
        return;
      }
      const trimmedType = sectionStepOfficeReasonType.trim();
      if (trimmedType.length > 20) {
        setError("Reason type must be at most 20 characters.");
        return;
      }
    } else if (modal.kind === "reset-start") {
      const trimmedDetail = sectionStepOfficeReasonDetail.trim();
      if (trimmedDetail.length > 2000) {
        setError("Reason detail must be at most 2000 characters.");
        return;
      }
    }

    setSavingSectionStepOffice(true);
    setOfficeSectionStepBusyIds((p) => [...p, stepId]);
    setError(null);
    try {
      if (modal.kind === "hold") {
        await holdOfficeSectionStep(stepId, {
          reasonDetail: sectionStepOfficeReasonDetail.trim(),
          reasonType: sectionStepOfficeReasonType.trim() || undefined,
          expectedUpdatedAt,
        });
        setSuccessMessage("Step held.");
      } else if (modal.kind === "rollback") {
        await rollbackCompleteOfficeSectionStep(stepId, {
          reasonDetail: sectionStepOfficeReasonDetail.trim(),
          reasonType: sectionStepOfficeReasonType.trim() || undefined,
          expectedUpdatedAt,
        });
        setSuccessMessage("Step rolled back to pending.");
      } else {
        const rd = sectionStepOfficeReasonDetail.trim();
        await resetStartOfficeSectionStep(stepId, {
          ...(rd ? { reasonDetail: rd } : {}),
          expectedUpdatedAt,
        });
        setSuccessMessage("Step start reset.");
      }
      setSectionStepOfficeModal(null);
      setSectionStepOfficeReasonDetail("");
      setSectionStepOfficeReasonType("");
      await loadJobSteps();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      if (
        err instanceof OfficeApiError &&
        err.code === OFFICE_JOB_SECTION_STEP_ERROR_CODE.OPTIMISTIC_LOCK
      ) {
        void loadJobSteps();
      }
      setError(resolveSectionStepOfficeError(err, "Step action failed."));
    } finally {
      setSavingSectionStepOffice(false);
      setOfficeSectionStepBusyIds((p) => p.filter((id) => id !== stepId));
    }
  };

  const confirmSectionStepResume = async () => {
    const modal = sectionStepOfficeModal;
    if (!modal || modal.kind !== "resume") return;
    const stepId = modal.step.stepId;
    setSavingSectionStepOffice(true);
    setOfficeSectionStepBusyIds((p) => [...p, stepId]);
    setError(null);
    try {
      await resumeOfficeSectionStep(stepId, {
        expectedUpdatedAt: modal.step.updatedAt,
      });
      setSectionStepOfficeModal(null);
      setSuccessMessage("Step resumed.");
      await loadJobSteps();
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err) {
      if (
        err instanceof OfficeApiError &&
        err.code === OFFICE_JOB_SECTION_STEP_ERROR_CODE.OPTIMISTIC_LOCK
      ) {
        void loadJobSteps();
      }
      setError(resolveSectionStepOfficeError(err, "Failed to resume step."));
    } finally {
      setSavingSectionStepOffice(false);
      setOfficeSectionStepBusyIds((p) => p.filter((id) => id !== stepId));
    }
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
          href={Number.isNaN(jobId) ? "/office/jobs" : `/office/jobs/${jobId}`}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to detail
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          href={`/office/jobs/${jobId}`}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to detail
        </Link>
        <Link
          href="/office/jobs"
          className="text-sm text-slate-500 hover:text-[#0070ba]"
        >
          All jobs
        </Link>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Edit job{" "}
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
            {isHoldStatus && (
              <>
                <button
                  type="button"
                  onClick={handleResume}
                  disabled={savingAction}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingAction ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => openActionModal("ship-from-hold")}
                  disabled={savingAction}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Ship from hold
                </button>
              </>
            )}
            {isShippedStatus && (
              <button
                type="button"
                onClick={() => openActionModal("remake")}
                disabled={savingAction}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Remake 시작
              </button>
            )}
            {canOpenStatusModal && (
              <button
                type="button"
                onClick={openStatusModal}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" />
                Change status
              </button>
            )}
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
          {/* Order info: four subsections in one row under Job detail */}
          <section className="w-full rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Order info
            </h2>
            <OrderInfoGroupList framed>
              <div className="grid min-h-0 grid-cols-1 items-stretch gap-1.5 md:grid-cols-2 xl:grid-cols-4">
              <OrderInfoSubsection title="Identification">
                <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-ref-jobs-caption"
                      className="text-xs text-slate-600"
                    >
                      Referenced jobs
                    </p>
                    {referencedJobs.length > 0 && (
                      <div className="mb-0.5 flex flex-wrap gap-1">
                        {referencedJobs.map((r) => (
                          <span
                            key={r.jobId}
                            className="inline-flex max-w-full items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 py-0.5 pl-1.5 pr-0.5 text-xs text-slate-800"
                          >
                            <span
                              className="max-w-[min(12rem,100%)] truncate"
                              title={r.jobNo || String(r.jobId)}
                            >
                              {r.jobNo?.trim() ? r.jobNo : `#${r.jobId}`}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove referenced job"
                              className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                              onClick={() =>
                                setReferencedJobs((prev) =>
                                  prev.filter((x) => x.jobId !== r.jobId)
                                )
                              }
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="relative">
                      <input
                        id="job-edit-ref-jobs-search"
                        type="search"
                        autoComplete="off"
                        aria-labelledby="orderinfo-ref-jobs-caption"
                        value={refJobKeyword}
                        onChange={(e) => setRefJobKeyword(e.target.value)}
                        placeholder="Search job no…"
                        className={ORDER_INFO_EDIT_CONTROL_CLASS}
                      />
                      {refJobKeyword.trim().length > 0 && (
                        <ul
                          className="absolute left-0 right-0 top-full z-20 mt-0.5 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white py-0.5 text-sm shadow-md"
                          role="listbox"
                        >
                          {refJobSearchLoading && (
                            <li className="px-2.5 py-2 text-slate-500">Searching…</li>
                          )}
                          {!refJobSearchLoading &&
                            refJobResults.map((row) => {
                              const already = referencedJobs.some(
                                (x) => x.jobId === row.jobId
                              );
                              const isSelf = row.jobId === jobId;
                              const disabled = already || isSelf;
                              return (
                                <li
                                  key={row.jobId}
                                  className="border-b border-slate-50 last:border-0"
                                >
                                  <button
                                    type="button"
                                    role="option"
                                    disabled={disabled}
                                    className="flex w-full flex-col items-start gap-0 px-2.5 py-2 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      if (disabled) return;
                                      setReferencedJobs((prev) => [
                                        ...prev,
                                        {
                                          jobId: row.jobId,
                                          jobNo: row.jobNo?.trim()
                                            ? row.jobNo
                                            : `#${row.jobId}`,
                                        },
                                      ]);
                                      setRefJobKeyword("");
                                      setRefJobResults([]);
                                    }}
                                  >
                                    <span className="font-medium text-slate-900">
                                      {row.jobNo?.trim()
                                        ? row.jobNo
                                        : `Job #${row.jobId}`}
                                    </span>
                                    <span className="text-xs text-slate-500">
                                      {row.clientName}
                                      {row.orderNo?.trim()
                                        ? ` · ${row.orderNo}`
                                        : ""}
                                    </span>
                                    {isSelf && (
                                      <span className="text-xs text-slate-400">
                                        This job
                                      </span>
                                    )}
                                    {already && !isSelf && (
                                      <span className="text-xs text-slate-400">
                                        Already added
                                      </span>
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          {!refJobSearchLoading && refJobResults.length === 0 && (
                            <li className="px-2.5 py-2 text-slate-500">No jobs match</li>
                          )}
                        </ul>
                      )}
                    </div>
                  </div>
                  <div className="relative flex flex-col gap-0.5" ref={clientSelectRef}>
                    <p
                      id="orderinfo-edit-client-caption"
                      className="text-xs text-slate-600"
                    >
                      Client
                    </p>
                    <div className="flex items-stretch gap-2">
                      <button
                        type="button"
                        id="job-edit-client"
                        aria-labelledby="orderinfo-edit-client-caption"
                        aria-expanded={clientSearchOpen}
                        aria-haspopup="listbox"
                        onClick={() => setClientSearchOpen((o) => !o)}
                        className={ORDER_INFO_CLIENT_TRIGGER_CLASS}
                      >
                        <span
                          className={
                            selectedClient || clientIdValue
                              ? "font-medium"
                              : "text-slate-400"
                          }
                        >
                          {selectedClient
                            ? `${selectedClient.code} — ${selectedClient.name}`
                            : clientIdValue.trim() !== ""
                              ? `Client #${clientIdValue}`
                              : "Select client"}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${clientSearchOpen ? "rotate-180" : ""}`}
                          aria-hidden
                        />
                      </button>
                      {selectedClient ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClient(null);
                            setClientIdValue("");
                            setClientSearchQuery("");
                            setClientSearchOpen(true);
                          }}
                          className="inline-flex shrink-0 items-center justify-center rounded-lg border-2 border-slate-200 bg-white px-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                          aria-label="Clear client"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                    {clientSearchOpen && (
                      <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg border-2 border-slate-200 bg-white shadow-lg">
                        <div className="border-b border-slate-100 p-1.5">
                          <input
                            ref={clientSearchInputRef}
                            type="search"
                            value={clientSearchQuery}
                            onChange={(e) => setClientSearchQuery(e.target.value)}
                            placeholder="Search by code or name…"
                            autoComplete="off"
                            aria-controls="job-edit-client-list"
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                          />
                        </div>
                        <ul
                          id="job-edit-client-list"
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
                                    setSelectedClient({
                                      clientId: c.clientId,
                                      code: c.code,
                                      name: c.name,
                                    });
                                    setClientIdValue(String(c.clientId));
                                    setClientSearchQuery("");
                                    setClientSearchOpen(false);
                                  }}
                                  className="flex w-full px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
                                >
                                  <span className="font-medium text-slate-900">
                                    {c.code}
                                  </span>
                                  <span className="ml-2 text-slate-600">{c.name}</span>
                                </button>
                              </li>
                            ))
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                  </div>
                  <div className="mt-auto grid shrink-0 grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-edit-jobno-caption"
                      className="text-xs text-slate-600"
                    >
                      Job number
                    </p>
                    <input
                      type="text"
                      aria-labelledby="orderinfo-edit-jobno-caption"
                      value={jobNoValue}
                      readOnly
                      disabled
                      placeholder="e.g. JOB-2025-001"
                      className={`${ORDER_INFO_EDIT_CONTROL_CLASS} cursor-not-allowed bg-slate-100 text-slate-500`}
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-edit-orderno-caption"
                      className="text-xs text-slate-600"
                    >
                      Order number
                    </p>
                    <input
                      type="text"
                      aria-labelledby="orderinfo-edit-orderno-caption"
                      value={orderNoValue}
                      onChange={(e) => setOrderNoValue(e.target.value)}
                      placeholder="e.g. ORD-12345"
                      className={ORDER_INFO_EDIT_CONTROL_CLASS}
                    />
                  </div>
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Product & handling">
                <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-edit-category-caption"
                      className="text-xs text-slate-600"
                    >
                      Category
                    </p>
                    <select
                      aria-labelledby="orderinfo-edit-category-caption"
                      value={categoryIdValue}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__manage__") {
                          openManageCategories((list) =>
                            setCategoryList(
                              list.sort((a, b) => a.sortOrder - b.sortOrder)
                            )
                          );
                          return;
                        }
                        setCategoryIdValue(v);
                      }}
                      className={ORDER_INFO_EDIT_CONTROL_CLASS}
                    >
                      <option value="">Select category</option>
                      {categoryList.map((cat) => (
                        <option key={cat.categoryId} value={String(cat.categoryId)}>
                          {cat.code} — {cat.name}
                        </option>
                      ))}
                      <option value="__manage__">Manage categories…</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <p
                      id="orderinfo-edit-priority-caption"
                      className="text-xs text-slate-600"
                    >
                      Priority
                    </p>
                    <select
                      aria-labelledby="orderinfo-edit-priority-caption"
                      value={priorityValue}
                      onChange={(e) => setPriorityValue(e.target.value)}
                      className={ORDER_INFO_EDIT_CONTROL_CLASS}
                    >
                      <option value="">Select</option>
                      <option value="urgent">Urgent</option>
                      <option value="normal">Normal</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-0.5 sm:col-span-2">
                    <p
                      id="orderinfo-edit-pickup-caption"
                      className="text-xs text-slate-600"
                    >
                      Pickup type
                    </p>
                    <select
                      id="job-pickupType"
                      aria-labelledby="orderinfo-edit-pickup-caption"
                      value={pickupType}
                      onChange={(e) => setPickupType(e.target.value)}
                      className={ORDER_INFO_EDIT_CONTROL_CLASS}
                    >
                      <option value="">Select</option>
                      <option value="Delivery">Delivery</option>
                      <option value="PickUp">Pick up</option>
                    </select>
                  </div>
                </div>
                <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">Original document (PDF)</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      <div className="relative flex min-w-0 flex-wrap items-center gap-2">
                        <input
                          ref={originalFileInputRef}
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            setOriginalFile(file);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (originalFile) {
                              uploadOriginalFile(originalFile);
                            } else {
                              originalFileInputRef.current?.click();
                            }
                          }}
                          disabled={uploadingOriginalFile}
                          className="inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {uploadingOriginalFile
                            ? "Uploading..."
                            : originalFile
                              ? "Apply upload"
                              : "Upload file"}
                        </button>
                        <p
                          className="min-w-0 flex-1 truncate text-xs text-slate-500 sm:text-sm"
                          title={originalFile?.name}
                        >
                          {originalFile?.name ?? "No file selected"}
                        </p>
                        <div className="relative shrink-0" ref={filesDropdownRef}>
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
                            <div className="absolute right-0 top-full z-20 mt-1 w-72 overflow-hidden rounded-lg border-2 border-slate-200 bg-white shadow-lg">
                              <div className="max-h-56 overflow-y-auto p-1.5">
                                {loadingAttachments ? (
                                  <p className="px-2 py-2 text-xs text-slate-500">
                                    Loading files...
                                  </p>
                                ) : attachments.length === 0 ? (
                                  <p className="px-2 py-2 text-xs text-slate-500">
                                    No files
                                  </p>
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
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteAttachment(attachment)}
                                        disabled={
                                          deletingAttachmentId === attachment.attachmentId
                                        }
                                        className="inline-flex shrink-0 items-center rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                      >
                                        {deletingAttachmentId === attachment.attachmentId
                                          ? "Deleting..."
                                          : "Delete"}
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
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Schedule & bay">
                <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                  <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-0.5 sm:col-span-2">
                      <p
                        id="orderinfo-edit-orderat-caption"
                        className="text-xs text-slate-600"
                      >
                        Order date & time
                      </p>
                      <input
                        type="datetime-local"
                        step="60"
                        aria-labelledby="orderinfo-edit-orderat-caption"
                        value={orderAtValue}
                        onChange={(e) => setOrderAtValue(e.target.value)}
                        className={ORDER_INFO_EDIT_CONTROL_CLASS}
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p
                        id="orderinfo-edit-estdelivery-caption"
                        className="text-xs text-slate-600"
                      >
                        Est. delivery
                      </p>
                      <input
                        type="text"
                        aria-labelledby="orderinfo-edit-estdelivery-caption"
                        value={estimateDeliveryValue}
                        onChange={(e) => setEstimateDeliveryValue(e.target.value)}
                        placeholder="e.g. 2026-03-20"
                        className={ORDER_INFO_EDIT_CONTROL_CLASS}
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <p
                        id="orderinfo-edit-bay-caption"
                        className="text-xs text-slate-600"
                      >
                        Bay
                      </p>
                      <input
                        type="number"
                        aria-labelledby="orderinfo-edit-bay-caption"
                        value={bayNumberValue}
                        onChange={(e) => setBayNumberValue(e.target.value)}
                        className={ORDER_INFO_EDIT_CONTROL_CLASS}
                      />
                    </div>
                  </div>
                  <div className="mt-auto flex w-full shrink-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">Confirmed at</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      {formatDisplayDateTime(job.confirmAt)}
                    </div>
                  </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Remarks">
                <div className="flex min-h-0 flex-1 flex-col gap-0.5">
                  <p
                    id="orderinfo-edit-remarks-caption"
                    className="shrink-0 text-xs text-slate-600"
                  >
                    Remarks
                  </p>
                  <textarea
                    id="job-remarks"
                    aria-labelledby="orderinfo-edit-remarks-caption"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    rows={1}
                    placeholder="Notes for this job (optional)"
                    className={ORDER_INFO_EDIT_TEXTAREA_CLASS}
                  />
                </div>
              </OrderInfoSubsection>
              </div>
            </OrderInfoGroupList>
          </section>

          <div className="min-w-0 space-y-6">
          {/* Section vs Section Steps view toggle — below Order info */}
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
                      .filter((entry): entry is [string, FieldSchemaItem] => entry !== null)
                  );
                  const schemaOrderedKeys = fieldsSchema
                    .map((schema) => ({
                      key: normalizeFieldSchemaName(schema),
                      order: schema.options?.order ?? Number.MAX_SAFE_INTEGER,
                    }))
                    .filter((entry): entry is { key: string; order: number } => entry.key !== null)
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
                                  {fieldsSchemaByKey.get(key)?.label ?? key}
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
              {(() => {
                const b = sectionStepOfficeBlockBanner(sectionStepOfficeGate);
                return b ? (
                  <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {b}
                  </div>
                ) : null;
              })()}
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
                          {jobStepsSections[0].sectionName} (#{jobStepsSections[0].sectionId})
                        </p>
                      )}
                      {activeSection && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                            Add step to {activeSection.sectionName} (#{activeSection.sectionId})
                          </p>
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_220px_auto]">
                            <input
                              type="text"
                              value={newStepName}
                              onChange={(e) => setNewStepName(e.target.value)}
                              placeholder="Step name"
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20"
                            />
                            <select
                              value={newStepWorkstationId}
                              onChange={(e) => setNewStepWorkstationId(e.target.value)}
                              disabled={workstationLoading}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20 disabled:opacity-50"
                            >
                              <option value="">Select workstation</option>
                              {workstationOptions.map((option) => (
                                <option key={option.value} value={String(option.value)}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleCreateStep(activeSection.sectionId)}
                              disabled={creatingStep || workstationLoading}
                              className="inline-flex items-center justify-center rounded-lg bg-[#0070ba] px-3 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {creatingStep ? "Adding..." : "Add step"}
                            </button>
                          </div>
                          {workstationError && (
                            <p className="mt-2 text-xs text-red-700">
                              Failed to load workstations.
                            </p>
                          )}
                        </div>
                      )}
                      {steps.length === 0 ? (
                        <p className="text-xs text-slate-400">No steps.</p>
                      ) : (
                        <ul className="space-y-2">
                          {steps.map((step) => {
                            const st = step.status.trim().toUpperCase();
                            const deletingDisabled = !isStepDeleteAllowed(step.status);
                            const isUpdating = updatingStepIds.includes(step.stepId);
                            const isDeleting = deletingStepIds.includes(step.stepId);
                            const isOfficeBusy =
                              officeSectionStepBusyIds.includes(step.stepId);
                            const stepBusy = isUpdating || isDeleting || isOfficeBusy;
                            const {
                              label: statusLabel,
                              className: statusClass,
                              Icon: StatusIcon,
                            } = officeSectionStepStatusStyle(step.status);
                            const gate = sectionStepOfficeGate;
                            const showHold =
                              gate.allowed &&
                              (st === JOB_SECTION_STEP_STATUS.PENDING ||
                                st === JOB_SECTION_STEP_STATUS.IN_PROGRESS);
                            const showResume =
                              gate.allowed && st === JOB_SECTION_STEP_STATUS.HOLD;
                            const showResetStart =
                              gate.allowed && st === JOB_SECTION_STEP_STATUS.IN_PROGRESS;
                            const showRollback =
                              gate.allowed && st === JOB_SECTION_STEP_STATUS.COMPLETED;
                            const officeBtnClass =
                              "rounded border border-slate-300 bg-white/90 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50";

                            return (
                              <li
                                key={step.stepId}
                                className={`rounded-lg border-2 p-3 ${statusClass}`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="flex min-w-0 flex-1 gap-2">
                                    <span
                                      className="flex h-8 w-8 shrink-0 items-center justify-center"
                                      aria-hidden
                                    >
                                      {st === "IN_PROGRESS" ? (
                                        <Loader2 className="h-5 w-5 animate-spin text-amber-800" />
                                      ) : (
                                        <StatusIcon className="h-5 w-5" />
                                      )}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-sm font-medium text-slate-900">
                                          {step.stepName?.trim() || "—"}
                                        </p>
                                        <span className="rounded-full border border-black/10 bg-white/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                                          {statusLabel}
                                        </span>
                                      </div>
                                      <p className="text-xs text-slate-600">
                                        User: {step.userId ?? "—"}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                                    {gate.allowed &&
                                      (showHold ||
                                        showResume ||
                                        showResetStart ||
                                        showRollback) && (
                                      <>
                                        {showHold && (
                                          <button
                                            type="button"
                                            className={officeBtnClass}
                                            disabled={stepBusy}
                                            onClick={() =>
                                              openSectionStepOfficeModal("hold", step)
                                            }
                                          >
                                            Hold
                                          </button>
                                        )}
                                        {showResume && (
                                          <button
                                            type="button"
                                            className={officeBtnClass}
                                            disabled={stepBusy}
                                            onClick={() =>
                                              openSectionStepOfficeModal("resume", step)
                                            }
                                          >
                                            Resume
                                          </button>
                                        )}
                                        {showResetStart && (
                                          <button
                                            type="button"
                                            className={officeBtnClass}
                                            disabled={stepBusy}
                                            onClick={() =>
                                              openSectionStepOfficeModal("reset-start", step)
                                            }
                                          >
                                            Reset start
                                          </button>
                                        )}
                                        {showRollback && (
                                          <button
                                            type="button"
                                            className={officeBtnClass}
                                            disabled={stepBusy}
                                            onClick={() =>
                                              openSectionStepOfficeModal("rollback", step)
                                            }
                                          >
                                            Rollback complete
                                          </button>
                                        )}
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteStep(step.stepId, step.status)
                                      }
                                      disabled={deletingDisabled || isDeleting || isOfficeBusy}
                                      className="rounded border border-red-300 bg-white/90 px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                      title={
                                        deletingDisabled
                                          ? "Only PENDING/HOLD can be deleted."
                                          : undefined
                                      }
                                    >
                                      {isDeleting ? "Deleting..." : "Delete"}
                                    </button>
                                  </div>
                                </div>
                                <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-[220px_auto] md:items-center">
                                  <select
                                    value={String(step.workstationId)}
                                    onChange={(e) => {
                                      const nextWorkstationId = Number(e.target.value);
                                      if (
                                        Number.isInteger(nextWorkstationId) &&
                                        nextWorkstationId > 0 &&
                                        nextWorkstationId !== step.workstationId
                                      ) {
                                        handleUpdateStepWorkstation(
                                          step.stepId,
                                          nextWorkstationId
                                        );
                                      }
                                    }}
                                    disabled={isUpdating || workstationLoading || isOfficeBusy}
                                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-2 focus:ring-[#0070ba]/20 disabled:opacity-50"
                                  >
                                    <option value="">Select workstation</option>
                                    {workstationOptions.map((option) => (
                                      <option key={option.value} value={String(option.value)}>
                                        {option.label}
                                      </option>
                                    ))}
                                  </select>
                                  <p className="text-xs text-slate-600">
                                    Started: {formatDisplayDateTime(step.startedAt)} ·
                                    Completed: {formatDisplayDateTime(step.completedAt)}
                                  </p>
                                </div>
                                {deletingDisabled && (
                                  <p className="mt-2 text-xs text-amber-800/90">
                                    Only PENDING/HOLD can be deleted.
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })()
              ) : null}
            </section>
          )}

          {/* History view: job-specific changes */}
          {detailView === "history" && job && (
            <section className="rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm">
              <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
                History
              </h2>
              <JobHistoryTablePanel
                jobId={job.jobId}
                showChangedByFilter
                showJobIdFilter={false}
                enableItemNavigation={false}
                pageSize={20}
                showPagination
                showJobNoColumn={false}
              />
            </section>
          )}
          </div>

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
            onClick={() => router.push(`/office/jobs/${jobId}`)}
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
                  {statusOptions.map((opt) => (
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
                  Reason type
                </label>
                <input
                  id="job-reason-type"
                  type="text"
                  value={reasonType}
                  onChange={(e) => setReasonType(e.target.value)}
                  placeholder="e.g. Delay, Cancel, Update"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                  required
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="job-reason-detail"
                  className="text-sm text-slate-700"
                >
                  Reason detail
                </label>
                <textarea
                  id="job-reason-detail"
                  rows={3}
                  value={reasonDetail}
                  onChange={(e) => setReasonDetail(e.target.value)}
                  placeholder="Add more context if needed"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                  required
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
      {actionModalType && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              {actionModalType === "ship-from-hold" ? "Ship from hold" : "Start remake"}
            </h2>
            <form onSubmit={handleSubmitAction} className="space-y-4">
              {actionModalType === "ship-from-hold" && (
                <div className="space-y-1">
                  <label htmlFor="action-reason-type" className="text-sm text-slate-700">
                    Reason type
                  </label>
                  <input
                    id="action-reason-type"
                    type="text"
                    value={actionReasonType}
                    onChange={(e) => setActionReasonType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    required
                  />
                </div>
              )}
              <div className="space-y-1">
                <label htmlFor="action-reason-detail" className="text-sm text-slate-700">
                  Reason detail
                </label>
                <textarea
                  id="action-reason-detail"
                  rows={3}
                  value={actionReasonDetail}
                  onChange={(e) => setActionReasonDetail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                  required
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeActionModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  disabled={savingAction}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAction}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
                >
                  {savingAction ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {sectionStepOfficeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
            {sectionStepOfficeModal.kind === "resume" ? (
              <>
                <h2 className="mb-2 text-base font-semibold text-slate-900">
                  Resume step
                </h2>
                <p className="mb-4 text-sm text-slate-600">
                  Clears hold. If the step had a start time it becomes In progress; otherwise
                  Pending.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeSectionStepOfficeModal}
                    disabled={savingSectionStepOffice}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void confirmSectionStepResume()}
                    disabled={savingSectionStepOffice}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
                  >
                    {savingSectionStepOffice && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    )}
                    Resume
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleSubmitSectionStepOfficeModal} className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  {sectionStepOfficeModal.kind === "hold"
                    ? "Hold step"
                    : sectionStepOfficeModal.kind === "rollback"
                      ? "Rollback completion"
                      : "Reset start"}
                </h2>
                {(sectionStepOfficeModal.kind === "hold" ||
                  sectionStepOfficeModal.kind === "rollback") && (
                  <>
                    <div className="space-y-1">
                      <label
                        htmlFor="office-step-reason-type"
                        className="text-sm text-slate-700"
                      >
                        Reason type{" "}
                        <span className="font-normal text-slate-500">(optional, max 20)</span>
                      </label>
                      <input
                        id="office-step-reason-type"
                        type="text"
                        maxLength={20}
                        value={sectionStepOfficeReasonType}
                        onChange={(e) => setSectionStepOfficeReasonType(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="office-step-reason-detail"
                        className="text-sm text-slate-700"
                      >
                        Reason detail <span className="text-red-600">*</span>
                      </label>
                      <textarea
                        id="office-step-reason-detail"
                        rows={4}
                        maxLength={2000}
                        required
                        value={sectionStepOfficeReasonDetail}
                        onChange={(e) => setSectionStepOfficeReasonDetail(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                      />
                      <p className="text-xs text-slate-500">
                        {sectionStepOfficeReasonDetail.length} / 2000
                      </p>
                    </div>
                  </>
                )}
                {sectionStepOfficeModal.kind === "reset-start" && (
                  <div className="space-y-1">
                    <label
                      htmlFor="office-step-reset-detail"
                      className="text-sm text-slate-700"
                    >
                      Reason detail{" "}
                      <span className="font-normal text-slate-500">(optional, max 2000)</span>
                    </label>
                    <textarea
                      id="office-step-reset-detail"
                      rows={3}
                      maxLength={2000}
                      value={sectionStepOfficeReasonDetail}
                      onChange={(e) => setSectionStepOfficeReasonDetail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                    />
                    <p className="text-xs text-slate-500">
                      {sectionStepOfficeReasonDetail.length} / 2000
                    </p>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeSectionStepOfficeModal}
                    disabled={savingSectionStepOffice}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSectionStepOffice}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
                  >
                    {savingSectionStepOffice && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    )}
                    {sectionStepOfficeModal.kind === "hold"
                      ? "Hold"
                      : sectionStepOfficeModal.kind === "rollback"
                        ? "Rollback"
                        : "Reset start"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

