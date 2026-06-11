/** Job edit: form fields, save, status change */
"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
  type ClipboardEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  Loader2,
  ChevronDown,
  X,
  RefreshCw,
  CalendarClock,
  Trash2,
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
  presignJobInvoiceDocumentDownload,
  deleteJobFile,
  getJobInvoiceDocuments,
  holdOfficeSectionStep,
  resumeOfficeSectionStep,
  resetStartOfficeSectionStep,
  rollbackCompleteOfficeSectionStep,
  uploadJobInvoiceDocuments,
  deleteJobInvoiceDocument,
  softDeleteJob,
} from "@/lib/api/jobs";
import { OfficeApiError } from "@/lib/api/office";
import {
  JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE,
  tryApplyInvoiceVersionConflict,
} from "@/lib/office/jobInvoiceDocumentsVersionConflict";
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
  SectionDetailDto,
  JobStepsSectionDto,
  JobFileAttachment,
  JobInvoiceDocumentItem,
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
import { JobFabricSaveErrorNotice } from "@/app/office/jobs/_components/JobFabricSaveErrorNotice";
import { JobUnregisteredFabricDialog } from "@/app/office/jobs/_components/JobUnregisteredFabricDialog";
import {
  itemDataKeyMatchesJobFabricField,
  jobItemDomId,
  resolveJobSaveError,
  type JobFabricFieldHighlight,
  type JobFabricSaveError,
  type UnknownFabricColour,
} from "@/lib/office/jobFabricErrors";
import {
  JobStepsSectionTabBar,
  formatStepUserLabel,
  normalizeFieldSchemaName,
  officeSectionStepStatusStyle,
} from "../_components/jobDetailShared";
import { JobFilesPanel } from "../_components/JobFilesPanel";
import { OfficePickupAdHocModal } from "../_components/OfficePickupAdHocModal";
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
import { useFabricCuttingSections } from "@/hooks/useFabricCuttingSections";
import { prepareSectionItemsForSubmit } from "@/lib/cuttingPlan/normalizeItemDataForCutting";
import { CuttingPlanTabPanel } from "../_components/CuttingPlanTabPanel";
import { OfficeJobSectionItemsTable } from "../_components/OfficeJobSectionItemsTable";
import { JobIssuesPanel } from "@/app/office/issues/_components/JobIssuesPanel";
import { isOfficeTerminalJobStatus } from "@/lib/office/officeTerminalJob";
import {
  appendJobDeletedListQuery,
  canShowOfficeJobDeleteButton,
  isOfficeJobHidden,
  resolveJobDeleteErrorMessage,
} from "@/lib/office/officeJobDelete";
import { OfficeJobHiddenBanner } from "@/app/office/jobs/_components/OfficeJobHiddenBanner";
import {
  officeJobDetailHref,
  parseOfficeJobNavContext,
  resolveOfficeJobBackHref,
  resolveOfficeJobBackLabel,
} from "@/lib/office/officeJobBackHref";
import {
  JOB409_TERMINAL,
  JOB409_TERMINAL_MESSAGE,
} from "@/constants/officeJobList";

type JobEditDetailView = "section" | "steps" | "history" | "cutting-plan" | "issues";

type JobActionModalType = "ship-from-hold" | "remake";
const INVOICE_ALLOWED_EXTENSIONS = [".pdf", ".xlsx"];
const INVOICE_MAX_FILE_SIZE = 10 * 1024 * 1024;
const INVOICE_MAX_TOTAL_FILE_SIZE = 40 * 1024 * 1024;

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
  [JOB409_TERMINAL]: JOB409_TERMINAL_MESSAGE,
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

function prioritySlugToNumber(value: string): 0 | 1 | 2 | 3 | undefined {
  if (value === "super_urgent") return JOB_PRIORITY_NUMBER.SUPER_URGENT;
  if (value === "urgent") return JOB_PRIORITY_NUMBER.URGENT;
  if (value === "normal") return JOB_PRIORITY_NUMBER.NORMAL;
  if (value === "low") return JOB_PRIORITY_NUMBER.LOW;
  return undefined;
}

const TERMINAL_READONLY_FIELD_CLASS = `${ORDER_INFO_EDIT_CONTROL_CLASS} cursor-not-allowed bg-slate-100 text-slate-700`;

export default function JobEditPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const navContext = parseOfficeJobNavContext(searchParams);
  const { openManageCategories } = useOfficeCategoryModal();
  const jobId =
    typeof params.jobId === "string" ? parseInt(params.jobId, 10) : NaN;

  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jobFabricSaveError, setJobFabricSaveError] =
    useState<JobFabricSaveError | null>(null);
  const [unregisteredFabricDialogOpen, setUnregisteredFabricDialogOpen] =
    useState(false);
  const [unregisteredFabricColours, setUnregisteredFabricColours] = useState<
    UnknownFabricColour[]
  >([]);
  const [fabricFieldHighlight, setFabricFieldHighlight] =
    useState<JobFabricFieldHighlight | null>(null);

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
  const [orderAtValue, setOrderAtValue] = useState("");
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [attachments, setAttachments] = useState<JobFileAttachment[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [uploadingOriginalFile, setUploadingOriginalFile] = useState(false);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<number | null>(null);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<number | null>(null);
  const [invoiceDocuments, setInvoiceDocuments] = useState<JobInvoiceDocumentItem[]>([]);
  const [loadingInvoiceDocuments, setLoadingInvoiceDocuments] = useState(false);
  const [uploadingInvoiceDocuments, setUploadingInvoiceDocuments] = useState(false);
  const [deletingInvoiceDocumentId, setDeletingInvoiceDocumentId] = useState<number | null>(
    null
  );
  const [downloadingInvoiceDocumentId, setDownloadingInvoiceDocumentId] = useState<
    number | null
  >(null);
  const invoiceFilesInputRef = useRef<HTMLInputElement | null>(null);

  const [remarks, setRemarks] = useState("");
  const [priorityValue, setPriorityValue] = useState("");
  const [pickupType, setPickupType] = useState("");
  const [itemsJson, setItemsJson] = useState<Record<number, string>>({});
  const [newItems, setNewItems] = useState<{ tempId: number; sectionId: number }[]>(
    []
  );
  const [nextTempId, setNextTempId] = useState(-1);
  const [removedItemIds, setRemovedItemIds] = useState<number[]>([]);
  const [activeCell, setActiveCell] = useState<{
    sectionId: number;
    itemId: number;
    colIndex: number;
  } | null>(null);
  const [sectionRowSelections, setSectionRowSelections] = useState<
    Record<number, number[]>
  >({});
  const [rowDragState, setRowDragState] = useState<{
    sectionId: number;
    startIndex: number;
    currentIndex: number;
    dragging: boolean;
  } | null>(null);
  const [itemsJsonError, setItemsJsonError] = useState<string | null>(null);
  const [savingContent, setSavingContent] = useState(false);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [adhocPickupModalOpen, setAdhocPickupModalOpen] = useState(false);
  const [statusValue, setStatusValue] = useState<string>("");
  const [reasonDetail, setReasonDetail] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [actionModalType, setActionModalType] = useState<JobActionModalType | null>(null);
  const [actionReasonDetail, setActionReasonDetail] = useState("");
  const [savingAction, setSavingAction] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteReasonDetail, setDeleteReasonDetail] = useState("");
  const [deletingJob, setDeletingJob] = useState(false);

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
  const [detailView, setDetailView] = useState<JobEditDetailView>("section");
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
  const {
    cuttingSections,
    hasCuttingSections,
    templatesLoading: cuttingTemplatesLoading,
  } = useFabricCuttingSections(job?.sections);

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

  const loadInvoiceDocuments = useCallback(() => {
    if (Number.isNaN(jobId)) return;
    setLoadingInvoiceDocuments(true);
    getJobInvoiceDocuments(jobId)
      .then((res) => setInvoiceDocuments(res.documents ?? []))
      .catch(() => setInvoiceDocuments([]))
      .finally(() => setLoadingInvoiceDocuments(false));
  }, [jobId]);

  /** mutation 응답에 documents가 없을 때만 GET 보완(직후 GET은 캐시·레플리카로 예전 목록일 수 있음) */
  const refreshInvoiceDocumentsFromServer = useCallback(async () => {
    if (Number.isNaN(jobId)) return [];
    const listed = await getJobInvoiceDocuments(jobId);
    return listed.documents ?? [];
  }, [jobId]);

  const validateInvoiceFiles = (files: File[]): string | null => {
    if (files.length === 0) return "Select at least one invoice file.";
    for (const file of files) {
      if (!file || file.size <= 0) return "Empty files are not allowed.";
      if (file.size > INVOICE_MAX_FILE_SIZE) {
        return `Each invoice file must be at most ${INVOICE_MAX_FILE_SIZE / (1024 * 1024)}MB.`;
      }
      const lowerName = file.name.toLowerCase();
      const isAllowed = INVOICE_ALLOWED_EXTENSIONS.some((ext) =>
        lowerName.endsWith(ext)
      );
      if (!isAllowed) return "Only .pdf and .xlsx files are allowed.";
    }
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > INVOICE_MAX_TOTAL_FILE_SIZE) {
      return `Total invoice upload size must be at most ${INVOICE_MAX_TOTAL_FILE_SIZE / (1024 * 1024)}MB.`;
    }
    return null;
  };

  const handleUploadInvoiceDocuments = useCallback(
    async (files: FileList | null) => {
      if (Number.isNaN(jobId) || !job || !files || uploadingInvoiceDocuments) return;
      const rows = Array.from(files);
      const validationError = validateInvoiceFiles(rows);
      if (validationError) {
        setError(validationError);
        return;
      }
      setError(null);
      setUploadingInvoiceDocuments(true);
      try {
        const res = await uploadJobInvoiceDocuments(jobId, rows, job.updatedAt);
        setJob((prev) => (prev ? { ...prev, updatedAt: res.updatedAt } : prev));
        const fromMutation = res.documents ?? [];
        if (fromMutation.length > 0) {
          setInvoiceDocuments(fromMutation);
        } else {
          try {
            setInvoiceDocuments(await refreshInvoiceDocumentsFromServer());
          } catch {
            setInvoiceDocuments([]);
          }
        }
      } catch (err) {
        const synced = tryApplyInvoiceVersionConflict(err, jobId, (payload) => {
          if (payload.documents != null) setInvoiceDocuments(payload.documents);
          setJob((prev) => (prev ? { ...prev, updatedAt: payload.updatedAt } : prev));
        });
        if (synced) {
          setError(JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE);
        } else {
          setError(
            err instanceof Error ? err.message : "Failed to upload invoice documents."
          );
        }
      } finally {
        setUploadingInvoiceDocuments(false);
        if (invoiceFilesInputRef.current) invoiceFilesInputRef.current.value = "";
      }
    },
    [job, jobId, uploadingInvoiceDocuments, refreshInvoiceDocumentsFromServer]
  );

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

  const handleDownloadInvoiceDocument = useCallback(
    async (doc: JobInvoiceDocumentItem) => {
      if (Number.isNaN(jobId)) return;
      setError(null);
      setDownloadingInvoiceDocumentId(doc.invoiceDocumentId);
      try {
        const res = await presignJobInvoiceDocumentDownload(jobId, doc.invoiceDocumentId);
        window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to prepare invoice file download."
        );
      } finally {
        setDownloadingInvoiceDocumentId(null);
      }
    },
    [jobId]
  );

  const handleDeleteInvoiceDocument = useCallback(
    async (invoiceDocumentId: number) => {
      if (Number.isNaN(jobId) || !job) return;
      setError(null);
      setDeletingInvoiceDocumentId(invoiceDocumentId);
      try {
        const res = await deleteJobInvoiceDocument(jobId, invoiceDocumentId, {
          expectedUpdatedAt: job.updatedAt,
        });
        setJob((prev) => (prev ? { ...prev, updatedAt: res.updatedAt } : prev));
        const fromMutation = res.documents ?? [];
        if (fromMutation.length > 0) {
          setInvoiceDocuments(fromMutation);
        } else {
          try {
            setInvoiceDocuments(await refreshInvoiceDocumentsFromServer());
          } catch {
            setInvoiceDocuments([]);
          }
        }
      } catch (err) {
        const synced = tryApplyInvoiceVersionConflict(err, jobId, (payload) => {
          if (payload.documents != null) setInvoiceDocuments(payload.documents);
          setJob((prev) => (prev ? { ...prev, updatedAt: payload.updatedAt } : prev));
        });
        if (synced) {
          setError(JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE);
        } else {
          setError(
            err instanceof Error ? err.message : "Failed to delete invoice document."
          );
        }
      } finally {
        setDeletingInvoiceDocumentId(null);
      }
    },
    [job, jobId, refreshInvoiceDocumentsFromServer]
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

  const buildSectionAllItems = useCallback(
    (section: SectionDetailDto): ItemDetailDto[] => {
      const sectionNewItems = newItems.filter(
        (n) => n.sectionId === section.sectionId
      );
      const existingItems = section.items.filter(
        (item) => !removedItemIds.includes(item.itemId)
      );
      return [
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
    },
    [newItems, removedItemIds]
  );

  /** Excel-style paste: anchor at active cell; add temp rows when needed (matches jobs/new). */
  const handleSectionGridPaste = useCallback(
    (section: SectionDetailDto, fieldKeys: string[]) =>
      (e: ClipboardEvent<HTMLDivElement>) => {
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        if (!text.trim()) return;

        const pastedRows = text
          .split(/\r?\n/)
          .filter((line) => line.trim() !== "")
          .map((line) => line.split("\t"));
        if (pastedRows.length === 0) return;

        const fieldKeysCount = fieldKeys.length;
        const sectionAllItems = buildSectionAllItems(section);

        const start =
          activeCell && activeCell.sectionId === section.sectionId
            ? activeCell
            : {
                sectionId: section.sectionId,
                itemId: sectionAllItems[0]?.itemId ?? 0,
                colIndex: 0,
              };

        const startIndex = sectionAllItems.findIndex(
          (it) => it.itemId === start.itemId
        );
        const safeStartIndex = startIndex >= 0 ? startIndex : 0;
        const requiredRows = safeStartIndex + pastedRows.length;
        const toAdd = Math.max(0, requiredRows - sectionAllItems.length);

        const additions: { tempId: number; sectionId: number }[] = [];
        let nextId = nextTempId;
        for (let i = 0; i < toAdd; i++) {
          additions.push({ tempId: nextId, sectionId: section.sectionId });
          nextId -= 1;
        }

        const extendedItems: ItemDetailDto[] = [
          ...sectionAllItems,
          ...additions.map((n) => ({
            itemId: n.tempId,
            sectionId: section.sectionId,
            itemData: {},
            status: "",
            createdAt: "",
            updatedAt: "",
            steps: [],
          })),
        ];

        if (additions.length > 0) {
          setNewItems((prev) => [...prev, ...additions]);
          setNextTempId(nextId);
        }

        setItemsJson((prev) => {
          const next = { ...prev };

          pastedRows.forEach((cols, r) => {
            const rowIndex = safeStartIndex + r;
            const item = extendedItems[rowIndex];
            if (!item) return;

            let base: Record<string, unknown>;
            const currentJson = prev[item.itemId];
            if (currentJson) {
              try {
                base = JSON.parse(currentJson) as Record<string, unknown>;
              } catch {
                base = { ...(item.itemData ?? {}) };
              }
            } else {
              base = { ...(item.itemData ?? {}) };
            }

            cols.forEach((value, c) => {
              const colIndex = start.colIndex + c;
              if (colIndex < 0 || colIndex >= fieldKeysCount) return;
              const key = fieldKeys[colIndex];
              const nextValue = value.toString().trim();
              if (nextValue === "") {
                // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
                delete base[key];
              } else {
                base[key] = nextValue;
              }
            });

            next[item.itemId] = JSON.stringify(base, null, 2);
          });

          return next;
        });
      },
    [activeCell, buildSectionAllItems, nextTempId]
  );

  const clearSectionSelection = useCallback((sectionId: number) => {
    setSectionRowSelections((prev) => {
      const next = { ...prev };
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete next[sectionId];
      return next;
    });
  }, []);

  const handleRowHeaderMouseDown = useCallback(
    (sectionId: number, rowIndex: number) => {
      const current = sectionRowSelections[sectionId] ?? [];
      // 이미 선택된 행을 다시 클릭하면 해당 섹션 선택 해제
      if (current.length > 0 && current.includes(rowIndex)) {
        clearSectionSelection(sectionId);
        setRowDragState(null);
        return;
      }
      setRowDragState({
        sectionId,
        startIndex: rowIndex,
        currentIndex: rowIndex,
        dragging: true,
      });
      setSectionRowSelections((prev) => ({
        ...prev,
        [sectionId]: [rowIndex],
      }));
    },
    [sectionRowSelections, clearSectionSelection]
  );

  const handleRowHeaderMouseEnter = useCallback(
    (sectionId: number, rowIndex: number) => {
      setRowDragState((prev) => {
        if (!prev || !prev.dragging) return prev;
        if (prev.sectionId !== sectionId) return prev;
        const start = prev.startIndex;
        const end = rowIndex;
        const from = Math.min(start, end);
        const to = Math.max(start, end);
        const range: number[] = [];
        for (let i = from; i <= to; i++) range.push(i);
        setSectionRowSelections((selPrev) => ({
          ...selPrev,
          [sectionId]: range,
        }));
        return { ...prev, currentIndex: rowIndex };
      });
    },
    []
  );

  const handleRowDragEnd = useCallback(() => {
    setRowDragState((prev) =>
      prev && prev.dragging ? { ...prev, dragging: false } : prev
    );
  }, []);

  useEffect(() => {
    if (!rowDragState?.dragging) return;
    const handleUp = () => {
      handleRowDragEnd();
    };
    window.addEventListener("mouseup", handleUp);
    return () => window.removeEventListener("mouseup", handleUp);
  }, [rowDragState, handleRowDragEnd]);

  const getSectionSelectedRowItemIds = useCallback(
    (sectionId: number, items: ItemDetailDto[]): number[] => {
      const selectedIndexes = sectionRowSelections[sectionId] ?? [];
      if (selectedIndexes.length === 0) return [];
      const ids: number[] = [];
      selectedIndexes.forEach((idx) => {
        const item = items[idx];
        if (!item) return;
        ids.push(item.itemId);
      });
      return ids;
    },
    [sectionRowSelections]
  );

  const handleDeleteSelectedRows = useCallback(
    (sectionId: number, allItems: ItemDetailDto[]) => {
      const selectedIds = new Set(
        getSectionSelectedRowItemIds(sectionId, allItems)
      );
      if (selectedIds.size === 0) return;

      setRemovedItemIds((prev) => {
        const next = [...prev];
        allItems.forEach((item) => {
          if (item.itemId > 0 && selectedIds.has(item.itemId)) {
            if (!next.includes(item.itemId)) {
              next.push(item.itemId);
            }
          }
        });
        return next;
      });

      setNewItems((prev) =>
        prev.filter(
          (n) => !(n.sectionId === sectionId && selectedIds.has(n.tempId))
        )
      );

      setItemsJson((prev) => {
        const next = { ...prev };
        allItems.forEach((item) => {
          if (selectedIds.has(item.itemId)) {
            // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
            delete next[item.itemId];
          }
        });
        return next;
      });

      clearSectionSelection(sectionId);
    },
    [getSectionSelectedRowItemIds, clearSectionSelection]
  );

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
        setOrderAtValue(isoToDatetimeLocal(res.orderAt ?? ""));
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
    loadInvoiceDocuments();
  }, [loadInvoiceDocuments]);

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

  useEffect(() => {
    if (!fabricFieldHighlight) return;
    const el = document.getElementById(
      jobItemDomId(
        fabricFieldHighlight.sectionId,
        fabricFieldHighlight.itemId
      )
    );
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [fabricFieldHighlight, detailView]);

  const handleSubmitContent = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!job || Number.isNaN(jobId)) return;
      if (isOfficeJobHidden(job)) {
        setError("This job has been removed from the list.");
        return;
      }
      setError(null);
      setJobFabricSaveError(null);
      setUnregisteredFabricDialogOpen(false);
      setFabricFieldHighlight(null);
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

      if (isOfficeTerminalJobStatus(job.status)) {
        const body: JobUpdateRequest = {};
        if (trimmedRemarks !== (job.remarks ?? "")) {
          body.remarks = trimmedRemarks || undefined;
        }
        if (trimmedOrderNo !== (job.orderNo ?? "")) {
          body.orderNo = trimmedOrderNo;
        }
        if (Object.keys(body).length === 0) {
          setError("No changes to save.");
          return;
        }
        setSavingContent(true);
        updateJob(jobId, body)
          .then(() => {
            setSuccessMessage("Job updated.");
            loadJob();
            setTimeout(() => setSuccessMessage(null), 2500);
          })
          .catch((err) => {
            if (err instanceof OfficeApiError && err.code === JOB409_TERMINAL) {
              setError(JOB409_TERMINAL_MESSAGE);
              return;
            }
            setError(
              err instanceof Error ? err.message : "Failed to update job."
            );
          })
          .finally(() => setSavingContent(false));
        return;
      }

      const trimmedPickupType = pickupType.trim();
      if (trimmedPickupType.length > 30) {
        setError("Pickup type must be 30 characters or fewer.");
        return;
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

      const nextOrderAtLocal = orderAtValue.trim();
      const currentOrderAtLocal = isoToDatetimeLocal(job.orderAt);
      if (nextOrderAtLocal !== currentOrderAtLocal) {
        body.orderAt = nextOrderAtLocal
          ? datetimeLocalToIso(nextOrderAtLocal)
          : null;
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
      let cuttingItemsError: string | null = null;
      try {
        job.sections.forEach((section) => {
          if (cuttingItemsError) return;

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

          const parsedRows: Record<string, unknown>[] = [];
          const rowMeta: { item: ItemDetailDto }[] = [];

          allItems.forEach((item) => {
            const currentJson = itemsJson[item.itemId];
            const baseData =
              item.itemId > 0 ? item.itemData ?? {} : ({} as Record<string, unknown>);
            const sourceJson =
              currentJson ?? JSON.stringify(baseData, null, 2);
            const parsed = sourceJson.trim()
              ? (JSON.parse(sourceJson) as Record<string, unknown>)
              : {};

            parsedRows.push(parsed);
            rowMeta.push({ item });
          });

          const isFabricCuttingSection = cuttingSections.some(
            (cs) => cs.sectionId === section.sectionId
          );
          const sectionLabel =
            section.sectionName?.trim() || `Section #${section.sectionId}`;
          const prepared = prepareSectionItemsForSubmit(
            parsedRows,
            isFabricCuttingSection,
            sectionLabel
          );
          if (prepared.error) {
            cuttingItemsError = prepared.error;
            return;
          }

          prepared.items.forEach((itemData, index) => {
            const item = rowMeta[index]!.item;
            itemsPayload.push({
              itemId: item.itemId > 0 ? item.itemId : undefined,
              sectionId: section.sectionId,
              itemData,
            });
          });
        });
      } catch (err) {
        setItemsJsonError(
          err instanceof Error ? err.message : "Invalid JSON in items."
        );
        return;
      }

      if (cuttingItemsError) {
        setError(cuttingItemsError);
        return;
      }

      body.items = itemsPayload;

      setSavingContent(true);
      updateJob(jobId, body)
        .then(() => {
          setSuccessMessage("Job updated.");
          setFabricFieldHighlight(null);
          setJobFabricSaveError(null);
          setUnregisteredFabricDialogOpen(false);
          loadJob();
          setTimeout(() => setSuccessMessage(null), 2500);
        })
        .catch((err) => {
          if (err instanceof OfficeApiError && err.code === JOB409_TERMINAL) {
            setError(JOB409_TERMINAL_MESSAGE);
            return;
          }
          const resolved = resolveJobSaveError(err, "Failed to update job.");
          if (resolved.fabricError?.kind === "unknown") {
            setUnregisteredFabricColours(
              resolved.fabricError.unknownFabricColours
            );
            setUnregisteredFabricDialogOpen(true);
            setError(null);
            setJobFabricSaveError(null);
            setFabricFieldHighlight(null);
          } else {
            setError(resolved.message);
            setJobFabricSaveError(resolved.fabricError);
            if (resolved.fabricError?.kind === "field") {
              const { itemId, sectionId, field } = resolved.fabricError;
              if (itemId != null && sectionId != null) {
                setFabricFieldHighlight({ itemId, sectionId, field });
                setDetailView("section");
              } else {
                setFabricFieldHighlight(null);
              }
            } else {
              setFabricFieldHighlight(null);
            }
          }
        })
        .finally(() => setSavingContent(false));
    },
    [
      job,
      jobId,
      remarks,
      orderNoValue,
      orderAtValue,
      priorityValue,
      pickupType,
      itemsJson,
      newItems,
      removedItemIds,
      referencedJobs,
      cuttingSections,
      loadJob,
      isoToDatetimeLocal,
      datetimeLocalToIso,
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
  const isTerminalJob = isOfficeTerminalJobStatus(job?.status);
  const isJobHidden = isOfficeJobHidden(job ?? {});
  const canShowDeleteButton =
    Boolean(job) &&
    !isJobHidden &&
    canShowOfficeJobDeleteButton(job?.status ?? "", navContext.from);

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
    setReasonDetail("");
    setStatusModalOpen(true);
  };

  const handleSubmitDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || Number.isNaN(jobId) || isJobHidden) return;
    const trimmedDetail = deleteReasonDetail.trim();
    if (trimmedDetail.length > 2000) {
      setError("Reason detail must be at most 2000 characters.");
      return;
    }
    setDeletingJob(true);
    setError(null);
    try {
      await softDeleteJob(jobId, {
        reasonDetail: trimmedDetail || undefined,
        expectedUpdatedAt: job.updatedAt,
      });
      router.push(
        appendJobDeletedListQuery(
          resolveOfficeJobBackHref({
            from: navContext.from,
            tab: navContext.tab,
            jobStatus: job.status,
          })
        )
      );
    } catch (err) {
      setError(resolveJobDeleteErrorMessage(err, "Failed to delete job."));
    } finally {
      setDeletingJob(false);
    }
  };

  const handleSubmitStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || Number.isNaN(jobId) || !currentStatus || isJobHidden) return;
    if (!statusValue) return;
    const trimmedReasonDetail = reasonDetail.trim();
    if (!trimmedReasonDetail) {
      setError("Reason detail is required.");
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
    const trimmedDetail = actionReasonDetail.trim();
    if (!trimmedDetail) {
      setError("Reason detail is required.");
      return;
    }
    setSavingAction(true);
    setError(null);
    try {
      if (actionModalType === "ship-from-hold") {
        await shipFromHoldJob(jobId, {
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

  const jobDetailHref = Number.isNaN(jobId)
    ? "/office/jobs"
    : officeJobDetailHref(jobId, navContext);
  const listBackHref = resolveOfficeJobBackHref({
    from: navContext.from,
    tab: navContext.tab,
    jobStatus: job?.status,
  });
  const listBackLabel = resolveOfficeJobBackLabel({
    from: navContext.from,
    tab: navContext.tab,
    jobStatus: job?.status,
  });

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
          href={jobDetailHref}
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
          href={jobDetailHref}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0070ba]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to detail
        </Link>
        <Link
          href={listBackHref}
          className="text-sm text-slate-500 hover:text-[#0070ba]"
        >
          {listBackLabel}
        </Link>
      </div>

      <div className="space-y-6">
        <div className="sticky top-0 z-30 -mx-4 border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:-mx-6 md:px-6">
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
              {isTerminalJob ? (
                <span className="ml-2 text-xs text-slate-500">(archived)</span>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isHoldStatus && !isJobHidden && (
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
            {isShippedStatus && !isJobHidden && (
              <button
                type="button"
                onClick={() => openActionModal("remake")}
                disabled={savingAction}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Remake 시작
              </button>
            )}
            {job && !Number.isNaN(jobId) && !isTerminalJob && !isJobHidden ? (
              <button
                type="button"
                onClick={() => setAdhocPickupModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                title="Create ad-hoc pickup round"
              >
                <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
                <span className="hidden sm:inline">Ad-hoc pickup</span>
              </button>
            ) : null}
            {canOpenStatusModal && !isTerminalJob && !isJobHidden && (
              <button
                type="button"
                onClick={openStatusModal}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" />
                Change status
              </button>
            )}
            {canShowDeleteButton ? (
              <button
                type="button"
                onClick={() => {
                  setDeleteReasonDetail("");
                  setDeleteModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            ) : null}
            {!isJobHidden ? (
              <button
                type="submit"
                form="job-edit-content-form"
                disabled={savingContent}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0070ba] px-4 py-2 text-sm font-medium text-white hover:bg-[#005ea6] disabled:opacity-50"
              >
                {savingContent && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                )}
                {savingContent
                  ? "Saving…"
                  : isTerminalJob
                    ? "Save remarks"
                    : "Save changes"}
              </button>
            ) : null}
          </div>
        </div>
        </div>

        {isJobHidden ? <OfficeJobHiddenBanner /> : null}

        {successMessage && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {successMessage}
          </div>
        )}

        {error && (
          <JobFabricSaveErrorNotice
            message={error}
            fabricError={jobFabricSaveError}
          />
        )}

        <JobUnregisteredFabricDialog
          open={unregisteredFabricDialogOpen}
          onClose={() => setUnregisteredFabricDialogOpen(false)}
          unknownFabricColours={unregisteredFabricColours}
        />

        <form
          id="job-edit-content-form"
          onSubmit={handleSubmitContent}
          className="space-y-6"
        >
          {isTerminalJob ? (
            <div
              className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
              role="status"
            >
              출고·취소된 주문입니다. <strong>Remarks</strong>와{" "}
              <strong>Order number</strong>만 수정할 수 있습니다. 픽업 기록·영수증은
              job detail의 Pickups 탭에서 확인하세요.
            </div>
          ) : null}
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
                            className="inline-flex max-w-full items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 py-0.5 pl-1.5 pr-1.5 text-xs text-slate-800"
                          >
                            <span
                              className="max-w-[min(12rem,100%)] truncate"
                              title={r.jobNo || String(r.jobId)}
                            >
                              {r.jobNo?.trim() ? r.jobNo : `#${r.jobId}`}
                            </span>
                            {!isTerminalJob ? (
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
                            ) : null}
                          </span>
                        ))}
                      </div>
                    )}
                    {!isTerminalJob ? (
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
                    ) : referencedJobs.length === 0 ? (
                      <div className={ORDER_INFO_READONLY_BOX_CLASS}>—</div>
                    ) : null}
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
                        disabled={isTerminalJob}
                        onClick={() => setClientSearchOpen((o) => !o)}
                        className={
                          isTerminalJob
                            ? TERMINAL_READONLY_FIELD_CLASS
                            : ORDER_INFO_CLIENT_TRIGGER_CLASS
                        }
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
                      {selectedClient && !isTerminalJob ? (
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
                    {clientSearchOpen && !isTerminalJob && (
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
                  <div className="flex flex-col gap-0.5">
                    <p className="text-xs text-slate-600">By</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      {job.createdByName?.trim() || "—"}
                    </div>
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
                      disabled={isTerminalJob}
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
                      className={
                        isTerminalJob
                          ? TERMINAL_READONLY_FIELD_CLASS
                          : ORDER_INFO_EDIT_CONTROL_CLASS
                      }
                    >
                      <option value="">Select category</option>
                      {categoryList.map((cat) => (
                        <option key={cat.categoryId} value={String(cat.categoryId)}>
                          {cat.code} — {cat.name}
                        </option>
                      ))}
                      {!isTerminalJob ? (
                        <option value="__manage__">Manage categories…</option>
                      ) : null}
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
                      disabled={isTerminalJob}
                      onChange={(e) => setPriorityValue(e.target.value)}
                      className={
                        isTerminalJob
                          ? TERMINAL_READONLY_FIELD_CLASS
                          : ORDER_INFO_EDIT_CONTROL_CLASS
                      }
                    >
                      <option value="">Select</option>
                      <option value="super_urgent">Super Urgent</option>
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
                      disabled={isTerminalJob}
                      onChange={(e) => setPickupType(e.target.value)}
                      className={
                        isTerminalJob
                          ? TERMINAL_READONLY_FIELD_CLASS
                          : ORDER_INFO_EDIT_CONTROL_CLASS
                      }
                    >
                      <option value="">Select</option>
                      <option value="Delivery">Delivery</option>
                      <option value="PickUp">Pick up</option>
                    </select>
                  </div>
                </div>
                <div className="mt-auto flex min-w-0 shrink-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">Files</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      {isTerminalJob ? (
                        <JobFilesPanel
                          variant="detail"
                          align="right"
                          attachments={attachments}
                          invoiceDocuments={invoiceDocuments}
                          loadingAttachments={loadingAttachments}
                          loadingInvoiceDocuments={loadingInvoiceDocuments}
                          downloadingAttachmentId={downloadingAttachmentId}
                          downloadingInvoiceDocumentId={downloadingInvoiceDocumentId}
                          onDownloadAttachment={handleDownloadAttachment}
                          onDownloadInvoiceDocument={handleDownloadInvoiceDocument}
                        />
                      ) : (
                      <JobFilesPanel
                        variant="edit"
                        align="right"
                        attachments={attachments}
                        invoiceDocuments={invoiceDocuments}
                        loadingAttachments={loadingAttachments}
                        loadingInvoiceDocuments={loadingInvoiceDocuments}
                        downloadingAttachmentId={downloadingAttachmentId}
                        downloadingInvoiceDocumentId={downloadingInvoiceDocumentId}
                        onDownloadAttachment={handleDownloadAttachment}
                        onDownloadInvoiceDocument={handleDownloadInvoiceDocument}
                        originalFileInputRef={originalFileInputRef}
                        onOriginalFileSelected={(file) => setOriginalFile(file)}
                        onOriginalPrimaryButtonClick={() => {
                          if (originalFile) {
                            void uploadOriginalFile(originalFile);
                          } else {
                            originalFileInputRef.current?.click();
                          }
                        }}
                        originalFile={originalFile}
                        uploadingOriginalFile={uploadingOriginalFile}
                        onDeleteAttachment={handleDeleteAttachment}
                        deletingAttachmentId={deletingAttachmentId}
                        invoiceFilesInputRef={invoiceFilesInputRef}
                        onInvoiceFilesSelected={(files) =>
                          void handleUploadInvoiceDocuments(files)
                        }
                        onInvoiceUploadButtonClick={() =>
                          invoiceFilesInputRef.current?.click()
                        }
                        uploadingInvoiceDocuments={uploadingInvoiceDocuments}
                        onDeleteInvoiceDocument={handleDeleteInvoiceDocument}
                        deletingInvoiceDocumentId={deletingInvoiceDocumentId}
                      />
                      )}
                    </div>
                </div>
                </div>
              </OrderInfoSubsection>

              <OrderInfoSubsection title="Schedule">
                <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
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
                      disabled={isTerminalJob}
                      onChange={(e) => setOrderAtValue(e.target.value)}
                      className={
                        isTerminalJob
                          ? TERMINAL_READONLY_FIELD_CLASS
                          : ORDER_INFO_EDIT_CONTROL_CLASS
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-0.5 sm:col-span-2">
                    <p className="text-xs text-slate-600">Created</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      {formatDisplayDateTime(job.createdAt)}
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
            ) : isTerminalJob ? (
              <div className="space-y-4">
                {job.sections.map((section) => (
                  <div
                    key={section.sectionId}
                    className="rounded-lg border-2 border-slate-300 bg-slate-50/60 p-3"
                  >
                    <p className="mb-2 text-xs font-medium text-slate-700">
                      Section: {section.sectionName} (#{section.sectionId})
                    </p>
                    <OfficeJobSectionItemsTable section={section} />
                  </div>
                ))}
              </div>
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
                  const sectionNewItems = newItems.filter(
                    (n) => n.sectionId === section.sectionId
                  );
                  const existingItems = section.items.filter(
                    (item) => !removedItemIds.includes(item.itemId)
                  );
                  const sectionAllItems: ItemDetailDto[] = [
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
                  const selectedItemIds = getSectionSelectedRowItemIds(
                    section.sectionId,
                    sectionAllItems
                  );

                  return (
                    <div
                      key={section.sectionId}
                      className="rounded-lg border-2 border-slate-300 bg-slate-50/60 p-3"
                    >
                      <p className="mb-2 text-xs font-medium text-slate-700">
                        Section: {section.sectionName} (#{section.sectionId})
                      </p>

                      {/* 섹션 단위 아이템 테이블 (엑셀 형태) */}
                      <div
                        className="overflow-x-auto"
                        onPaste={handleSectionGridPaste(section, fieldKeys)}
                      >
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

                              return sectionAllItems.map((item, index) => {
                                const highlightRow =
                                  fabricFieldHighlight != null &&
                                  fabricFieldHighlight.itemId === item.itemId &&
                                  fabricFieldHighlight.sectionId ===
                                    section.sectionId;
                                const isSelected = selectedItemIds.includes(item.itemId);

                                return (
                                <tr
                                  key={item.itemId}
                                  id={
                                    item.itemId > 0
                                      ? jobItemDomId(
                                          section.sectionId,
                                          item.itemId
                                        )
                                      : undefined
                                  }
                                  className={
                                    highlightRow ? "bg-red-50/60" : undefined
                                  }
                                >
                                  <td
                                    className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-700 cursor-default select-none"
                                    onMouseDown={() =>
                                      handleRowHeaderMouseDown(section.sectionId, index)
                                    }
                                    onMouseEnter={() =>
                                      handleRowHeaderMouseEnter(section.sectionId, index)
                                    }
                                    title="Click and drag to select rows"
                                    aria-label={`Row ${index + 1} selector`}
                                  >
                                    {index + 1}
                                  </td>
                                  {fieldKeys.map((key) => {
                                    const highlightField =
                                      highlightRow &&
                                      itemDataKeyMatchesJobFabricField(
                                        key,
                                        fabricFieldHighlight!.field
                                      );
                                    return (
                                    <td
                                      key={key}
                                      className="border-b border-r-2 border-slate-300 px-2 py-1 text-[11px] text-slate-900"
                                    >
                                      <input
                                        className={`w-full rounded border px-1 py-0.5 text-[11px] text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] ${
                                          highlightField
                                            ? "border-red-500 ring-2 ring-red-400 bg-white"
                                            : isSelected
                                              ? "border-slate-300 bg-slate-200"
                                              : "border-slate-300 bg-white"
                                        }`}
                                        value={getItemFieldValue(item.itemId, key)}
                                        onChange={(e) => {
                                          if (highlightField) {
                                            setFabricFieldHighlight(null);
                                          }
                                          updateItemFieldValue(
                                            item,
                                            key,
                                            e.target.value
                                          );
                                        }}
                                        onFocus={() =>
                                          setActiveCell({
                                            sectionId: section.sectionId,
                                            itemId: item.itemId,
                                            colIndex: fieldKeys.indexOf(key),
                                          })
                                        }
                                      />
                                    </td>
                                    );
                                  })}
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
                              );
                              });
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

                      <div className="mt-2 flex flex-wrap items-center gap-2">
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
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded border border-red-300 px-3 py-1 text-[11px] text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          onClick={() =>
                            handleDeleteSelectedRows(section.sectionId, sectionAllItems)
                          }
                          disabled={
                            selectedItemIds.length === 0
                          }
                          title="Delete selected rows"
                          aria-label="Delete selected rows"
                        >
                          Delete selected
                          {selectedItemIds.length > 0
                            ? ` (${selectedItemIds.length})`
                            : null}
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
                      {activeSection && !isTerminalJob && (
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
                                        User: {formatStepUserLabel(step)}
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

          {detailView === "cutting-plan" && job && hasCuttingSections && (
            cuttingTemplatesLoading ? (
              <p className="text-sm text-slate-500">Loading cutting sections…</p>
            ) : (
              <CuttingPlanTabPanel
                mode={isTerminalJob ? "read" : "edit"}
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

      {deleteModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="mb-3 text-base font-semibold text-slate-900">Delete</h2>
            <p className="mb-4 text-sm text-slate-600">
              This job will be removed from the list. This action cannot be undone.
            </p>
            <form onSubmit={(e) => void handleSubmitDelete(e)} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="job-delete-reason" className="text-sm text-slate-700">
                  Reason detail (optional)
                </label>
                <textarea
                  id="job-delete-reason"
                  rows={3}
                  value={deleteReasonDetail}
                  onChange={(e) => setDeleteReasonDetail(e.target.value)}
                  maxLength={2000}
                  placeholder="e.g. Duplicate registration"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0070ba] focus:ring-2 focus:ring-[#0070ba]/20"
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  disabled={deletingJob}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingJob}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {deletingJob ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : null}
                  {deletingJob ? "Deleting…" : "Delete"}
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

      <OfficePickupAdHocModal
        open={adhocPickupModalOpen}
        onClose={() => setAdhocPickupModalOpen(false)}
        jobId={jobId}
        onCreated={() => {
          setSuccessMessage("Ad-hoc pickup round created.");
          setTimeout(() => setSuccessMessage(null), 4000);
        }}
      />
    </div>
  );
}

