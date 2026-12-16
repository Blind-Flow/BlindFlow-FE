/** Job edit: form fields, save, status change */
"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  AlertCircle,
  Pencil,
  Loader2,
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
import { getClient } from "@/lib/api/clients";
import { ClientNotesPin } from "@/app/office/clients/_components/ClientNotesPin";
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
import type { CategoryResponse } from "@/types/category";
import JobHistoryTablePanel from "../../history/_components/JobHistoryTablePanel";
import {
  OrderInfoGroupList,
  OrderInfoSubsection,
} from "@/app/office/_components/OrderInfoSubsection";
import {
  ORDER_INFO_EDIT_CONTROL_CLASS,
  ORDER_INFO_EDIT_TEXTAREA_CLASS,
  ORDER_INFO_READONLY_BOX_CLASS,
} from "@/app/office/_components/orderInfoAppearance";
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
import { applyItemDataFieldKeyUpdate, itemDataValueForFieldKey } from "@/lib/cuttingPlan/itemDataFieldAccess";
import {
  isoToOrderDateInput,
  orderDateInputToApiValue,
} from "@/lib/office/orderAtField";
import {
  jobAmountToInputValue,
  parseJobAmountInput,
} from "@/lib/office/jobAmount";
import {
  JobStepsSectionTabBar,
  formatJobSectionFieldHeaderLabel,
  formatStepUserLabel,
  getJobSectionFieldKeys,
  normalizeFieldSchemaName,
  officeSectionStepStatusStyle,
} from "../_components/jobDetailShared";
import { JobFilesPanel } from "../_components/JobFilesPanel";
import { OfficePickupAdHocModal } from "../_components/OfficePickupAdHocModal";
import { useOfficeMe } from "@/lib/me/useOfficeMe";
import {
  JOB_PICKUP_TYPE,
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
import { useOfficeJobsListHref } from "@/hooks/useOfficeJobsListHref";
import { prepareSectionItemsForSubmit } from "@/lib/cuttingPlan/normalizeItemDataForCutting";
import { useGridRangeSelection } from "@/hooks/useGridRangeSelection";
import { getOfficeCuttingPlan } from "@/lib/api/cuttingPlan";
import { CuttingPlanTabPanel } from "../_components/CuttingPlanTabPanel";
import { OfficeJobSectionItemsTable } from "../_components/OfficeJobSectionItemsTable";
import { JobIssuesPanel } from "@/app/office/issues/_components/JobIssuesPanel";
import { isOfficeTerminalJobStatus } from "@/lib/office/officeTerminalJob";
import { BayNotesPin } from "@/components/bayAssignment/BayNotesPin";
import { JobBaySummaryDisplay } from "@/components/bayAssignment/JobBayAssignmentNotesSection";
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
import { validateInvoiceUploadFiles } from "@/lib/office/invoiceDocumentLimits";
import { handleFieldNavKeyDown } from "@/lib/keyboardNav/fieldNavigation";
import {
  formatDeleteTargetLabel,
  resolveDeleteTargetRows,
} from "@/lib/jobGrid/deleteTargetRows";

type JobEditDetailView = "section" | "steps" | "history" | "cutting-plan" | "issues";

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
  [JOB409_TERMINAL]: JOB409_TERMINAL_MESSAGE,
  JOB409_RESUME:
    "This job cannot be resumed in its current state. Another user may have changed it—refresh and try again.",
  JOB409_SHIP_FROM_HOLD_STATE:
    "Ship-from-hold cannot be completed in the current state. Refresh and check the status.",
  JOB409_SHIP_FROM_HOLD_PICKUP:
    "Jobs with pickup in progress cannot be shipped from hold. Refresh and try again.",
  JOB409_REMAKE_STATE:
    "Remake cannot be started in the current state. Refresh and try again.",
  JOB409_REMAKE_DUP:
    "A remake is already in progress. Refresh to see the latest status.",
};

function prioritySlugToNumber(value: string): 0 | 1 | 2 | 3 | undefined {
  if (value === "super_urgent") return JOB_PRIORITY_NUMBER.SUPER_URGENT;
  if (value === "urgent") return JOB_PRIORITY_NUMBER.URGENT;
  if (value === "normal") return JOB_PRIORITY_NUMBER.NORMAL;
  if (value === "low") return JOB_PRIORITY_NUMBER.LOW;
  return undefined;
}

/** API / form pickupType → JOB_PICKUP_TYPE 값 (select option과 맞춤) */
function normalizePickupTypeForEdit(
  raw: string | null | undefined
): string {
  const u = (raw ?? "").trim().toUpperCase();
  if (!u) return "";
  if (u.includes("DELIVER")) return JOB_PICKUP_TYPE.DELIVER;
  if (u.includes("PICK")) return JOB_PICKUP_TYPE.PICK_UP;
  return (raw ?? "").trim();
}

const TERMINAL_READONLY_FIELD_CLASS = `${ORDER_INFO_EDIT_CONTROL_CLASS} cursor-not-allowed bg-slate-100 text-slate-700`;

export default function JobEditPage() {
  const { canMutatePickupSchedule } = useOfficeMe();
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const navContext = parseOfficeJobNavContext(searchParams);
  const jobsListHref = useOfficeJobsListHref();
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
  /** Client display only — clientId is not editable after create */
  const [jobClient, setJobClient] = useState<{
    clientId: number;
    code: string;
    name: string;
    remarks: string | null;
  } | null>(null);
  const [categoryList, setCategoryList] = useState<CategoryResponse[]>([]);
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
  const [amountInput, setAmountInput] = useState("");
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
  /** 직전 범위 지우기 1회 되돌리기용 스냅샷 (다른 편집이 일어나면 폐기) */
  const rangeClearUndoRef = useRef<{
    sectionId: number;
    prevJson: Record<number, string | undefined>;
  } | null>(null);
  const clearRowSelectionOnRangeStart = useCallback((sectionId: number) => {
    setSectionRowSelections((prev) => {
      if (!(sectionId in prev)) return prev;
      const next = { ...prev };
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete next[sectionId];
      return next;
    });
  }, []);
  const {
    getCellHandlers,
    getCellInputProps,
    getRangeRect,
    isCellInRange,
    isRangeDragging,
    clearRange: clearGridRange,
    containerProps: gridContainerProps,
    rangeKeepProps: gridRangeKeepProps,
    handleGridKeyDown,
    focusContainerOf,
  } = useGridRangeSelection<number>({
    onRangeStart: clearRowSelectionOnRangeStart,
  });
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

  const handleUploadInvoiceDocuments = useCallback(
    async (files: FileList | null) => {
      if (Number.isNaN(jobId) || !job || !files || uploadingInvoiceDocuments) return;
      const rows = Array.from(files);
      const validationError = validateInvoiceUploadFiles(rows);
      if (validationError) {
        setError(validationError);
        return;
      }
      setError(null);
      setUploadingInvoiceDocuments(true);
      try {
        const res = await uploadJobInvoiceDocuments(jobId, rows, job.version);
        setJob((prev) => (prev ? { ...prev, updatedAt: res.updatedAt, version: res.version } : prev));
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
          setJob((prev) => (prev ? { ...prev, updatedAt: payload.updatedAt, version: payload.version } : prev));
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
          version: job.version,
        });
        setJob((prev) => (prev ? { ...prev, updatedAt: res.updatedAt, version: res.version } : prev));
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
          setJob((prev) => (prev ? { ...prev, updatedAt: payload.updatedAt, version: payload.version } : prev));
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

  /** ISO string → local YYYY-MM-DD for date input. */
  const isoToOrderDate = isoToOrderDateInput;
  /** Local YYYY-MM-DD → API LocalDateTime (start of day, no UTC shift). */
  const orderDateToApi = orderDateInputToApiValue;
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
      const value = itemDataValueForFieldKey(obj, key);
      if (value == null || value === "") return "";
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
    rangeClearUndoRef.current = null;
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

    const nextData = applyItemDataFieldKeyUpdate(base, key, nextValue);
    const nextJson = JSON.stringify(nextData, null, 2);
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

        // 셀 범위가 잡혀 있으면 범위의 왼쪽 위 칸이 기준점
        const rangeRect = getRangeRect(section.sectionId);
        rangeClearUndoRef.current = null;
        clearGridRange();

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
        const safeStartIndex = rangeRect
          ? rangeRect.top
          : startIndex >= 0
            ? startIndex
            : 0;
        const startColIndex = rangeRect ? rangeRect.left : start.colIndex;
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
              const colIndex = startColIndex + c;
              if (colIndex < 0 || colIndex >= fieldKeysCount) return;
              const key = fieldKeys[colIndex];
              const nextValue = value.toString().trim();
              base[key] = nextValue === "" ? "" : nextValue;
            });

            next[item.itemId] = JSON.stringify(base, null, 2);
          });

          return next;
        });
      },
    [activeCell, buildSectionAllItems, nextTempId, getRangeRect, clearGridRange]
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

  /** Delete selected 대상 행 index: 행 번호로 고른 행 → 드래그 셀 범위의 행 → 마지막 커서 칸의 행 */
  const getSectionDeleteTargetRows = useCallback(
    (sectionId: number, items: ItemDetailDto[]): number[] => {
      const activeIndex =
        activeCell && activeCell.sectionId === sectionId
          ? items.findIndex((it) => it.itemId === activeCell.itemId)
          : -1;
      return resolveDeleteTargetRows({
        selectedRows: sectionRowSelections[sectionId] ?? [],
        rangeRect: getRangeRect(sectionId),
        activeRow: activeIndex >= 0 ? activeIndex : null,
        rowCount: items.length,
      });
    },
    [activeCell, sectionRowSelections, getRangeRect]
  );

  const handleDeleteSelectedRows = useCallback(
    (sectionId: number, allItems: ItemDetailDto[]) => {
      const selectedIds = new Set(
        getSectionDeleteTargetRows(sectionId, allItems).map(
          (idx) => allItems[idx].itemId
        )
      );
      if (selectedIds.size === 0) return;
      rangeClearUndoRef.current = null;
      clearGridRange();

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
      setActiveCell((prev) =>
        prev && prev.sectionId === sectionId ? null : prev
      );
    },
    [getSectionDeleteTargetRows, clearSectionSelection, clearGridRange]
  );

  /** 지정한 행들의 [left..right] 칸 값을 비움 (행은 유지). 되돌리기 스냅샷 저장 */
  const clearSectionItemCells = useCallback(
    (
      sectionId: number,
      items: ItemDetailDto[],
      fieldKeys: string[],
      rows: number[],
      left: number,
      right: number
    ) => {
      const prevJson: Record<number, string | undefined> = {};
      const nextJson: Record<number, string> = {};
      rows.forEach((rowIndex) => {
        const item = items[rowIndex];
        if (!item) return;
        const currentJson = itemsJson[item.itemId];
        let base: Record<string, unknown>;
        if (currentJson) {
          try {
            base = JSON.parse(currentJson) as Record<string, unknown>;
          } catch {
            base = { ...(item.itemData ?? {}) };
          }
        } else {
          base = { ...(item.itemData ?? {}) };
        }
        for (let c = left; c <= right; c++) {
          const key = fieldKeys[c];
          if (key) base = applyItemDataFieldKeyUpdate(base, key, "");
        }
        prevJson[item.itemId] = currentJson;
        nextJson[item.itemId] = JSON.stringify(base, null, 2);
      });
      if (Object.keys(nextJson).length === 0) return;
      rangeClearUndoRef.current = { sectionId, prevJson };
      setItemsJson((prev) => ({ ...prev, ...nextJson }));
    },
    [itemsJson]
  );

  const undoSectionItemCellsClear = useCallback((sectionId: number): boolean => {
    const snapshot = rangeClearUndoRef.current;
    if (!snapshot || snapshot.sectionId !== sectionId) return false;
    rangeClearUndoRef.current = null;
    setItemsJson((prev) => {
      const next = { ...prev };
      Object.entries(snapshot.prevJson).forEach(([id, json]) => {
        const itemId = Number(id);
        if (json === undefined) {
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete next[itemId];
        } else {
          next[itemId] = json;
        }
      });
      return next;
    });
    return true;
  }, []);

  /** 그리드 키 처리: Delete/Backspace = 범위(또는 선택 행) 값 지우기, Ctrl+Z = 직전 지우기 되돌리기 */
  const handleSectionGridKeyDown = useCallback(
    (
      sectionId: number,
      items: ItemDetailDto[],
      fieldKeys: string[],
      e: KeyboardEvent<HTMLElement>
    ) => {
      handleGridKeyDown(sectionId, e, {
        onClearRange: (rect) => {
          const rows: number[] = [];
          for (let r = rect.top; r <= rect.bottom; r++) rows.push(r);
          clearSectionItemCells(
            sectionId,
            items,
            fieldKeys,
            rows,
            rect.left,
            rect.right
          );
        },
        onClearSelectedRows: () => {
          const rows = sectionRowSelections[sectionId] ?? [];
          if (rows.length === 0 || fieldKeys.length === 0) return false;
          clearSectionItemCells(
            sectionId,
            items,
            fieldKeys,
            rows,
            0,
            fieldKeys.length - 1
          );
          return true;
        },
        onUndo: () => undoSectionItemCellsClear(sectionId),
      });
    },
    [
      handleGridKeyDown,
      clearSectionItemCells,
      undoSectionItemCellsClear,
      sectionRowSelections,
    ]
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
        setAmountInput(jobAmountToInputValue(res.amount));
        setJobNoValue(res.jobNo ?? "");
        setOrderNoValue(res.orderNo ?? "");
        setPriorityValue(officeJobPrioritySlug(res.priority));
        setPickupType(normalizePickupTypeForEdit(res.pickupType));
        getClient(res.clientId)
          .then((c) => {
            if (loadJobSeqRef.current !== loadSeq) return;
            setJobClient({
              clientId: c.clientId,
              code: c.code,
              name: c.name,
              remarks: c.remarks ?? null,
            });
          })
          .catch(() => {
            if (loadJobSeqRef.current !== loadSeq) return;
            setJobClient(null);
          });
        setOrderAtValue(isoToOrderDate(res.orderAt ?? ""));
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
        rangeClearUndoRef.current = null;
        clearGridRange();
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
  }, [jobId, clearGridRange]);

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

  /**
   * Item removal on a section that already has a calculated cutting plan, while a step
   * in that section is actively being worked on, can invalidate the layout an operator
   * is physically cutting from. Warn before saving rather than recalculating silently
   * (recalculation itself is safe for item-level progress, but reshuffles cut groupings
   * mid-shift, which is confusing/unsafe for whoever is standing at the cutting table).
   */
  const confirmCuttingPlanRiskIfNeeded = useCallback(async (): Promise<boolean> => {
    if (!job || removedItemIds.length === 0 || cuttingSections.length === 0) return true;

    const removedSet = new Set(removedItemIds);
    const affectedCuttingSectionIds = cuttingSections
      .filter((section) => section.items.some((item) => removedSet.has(item.itemId)))
      .map((section) => section.sectionId);
    if (affectedCuttingSectionIds.length === 0) return true;

    const [plans, stepsRes] = await Promise.all([
      Promise.all(
        affectedCuttingSectionIds.map((sectionId) =>
          getOfficeCuttingPlan(sectionId).catch(() => null)
        )
      ),
      getJobSteps(jobId).catch(() => null),
    ]);

    const sectionsWithCalculatedPlan = new Set(
      affectedCuttingSectionIds.filter(
        (_, index) => plans[index]?.status === "COMPLETED" && plans[index]?.planData != null
      )
    );
    if (sectionsWithCalculatedPlan.size === 0) return true;

    const sectionsWithActiveStep = new Set(
      (stepsRes?.sections ?? [])
        .filter((section) =>
          section.steps.some((step) => step.status.trim().toUpperCase() === "IN_PROGRESS")
        )
        .map((section) => section.sectionId)
    );
    const isRisky = [...sectionsWithCalculatedPlan].some((id) =>
      sectionsWithActiveStep.has(id)
    );
    if (!isRisky) return true;

    return window.confirm(
      "One or more sections you're removing items from already have a calculated cutting plan, and kiosk work on that section is in progress. Removing these items may invalidate the cutting layout an operator is currently using.\n\nAfter saving, recalculate the cutting plan for the affected section(s).\n\nContinue saving?"
    );
  }, [job, removedItemIds, cuttingSections, jobId]);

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

      const amountParsed = parseJobAmountInput(amountInput);
      if (amountParsed.ok === false) {
        setError(amountParsed.message);
        return;
      }

      const applyAmountDelta = (body: JobUpdateRequest) => {
        // Empty input = omit (keep existing). Clear is not supported.
        if (amountParsed.value == null) return;
        const current =
          job.amount == null || !Number.isFinite(job.amount)
            ? null
            : Math.round(job.amount * 100) / 100;
        if (current !== amountParsed.value) {
          body.amount = amountParsed.value;
        }
      };

      if (isOfficeTerminalJobStatus(job.status)) {
        const body: JobUpdateRequest = {};
        if (trimmedRemarks !== (job.remarks ?? "")) {
          body.remarks = trimmedRemarks || undefined;
        }
        if (trimmedOrderNo !== (job.orderNo ?? "")) {
          body.orderNo = trimmedOrderNo;
        }
        applyAmountDelta(body);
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

      const nextPickupType = normalizePickupTypeForEdit(pickupType);
      if (nextPickupType.length > 30) {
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

      applyAmountDelta(body);

      if (priorityValue !== officeJobPrioritySlug(job.priority)) {
        body.priority = prioritySlugToNumber(priorityValue);
      }

      const currentPickupType = normalizePickupTypeForEdit(job.pickupType);
      if (nextPickupType !== currentPickupType) {
        body.pickupType = nextPickupType || undefined;
      }

      const nextOrderDate = orderAtValue.trim();
      const currentOrderDate = isoToOrderDate(job.orderAt);
      if (nextOrderDate !== currentOrderDate) {
        body.orderAt = nextOrderDate ? orderDateToApi(nextOrderDate) : null;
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
            section.sectionName?.trim() || "Section";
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

      void (async () => {
        const proceed = await confirmCuttingPlanRiskIfNeeded();
        if (!proceed) return;

        setSavingContent(true);
        try {
          await updateJob(jobId, body);
          setSuccessMessage("Job updated.");
          setFabricFieldHighlight(null);
          setJobFabricSaveError(null);
          setUnregisteredFabricDialogOpen(false);
          loadJob();
          setTimeout(() => setSuccessMessage(null), 2500);
        } catch (err) {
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
        } finally {
          setSavingContent(false);
        }
      })();
    },
    [
      job,
      jobId,
      remarks,
      amountInput,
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
      isoToOrderDate,
      orderDateToApi,
      confirmCuttingPlanRiskIfNeeded,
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
  const categoryDisplay = useMemo(() => {
    if (!job) return "—";
    const cat = categoryList.find((c) => c.categoryId === job.categoryId);
    return cat ? `${cat.code} — ${cat.name}` : "—";
  }, [job, categoryList]);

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
        version: job.version,
      });
      router.push(
        appendJobDeletedListQuery(
          resolveOfficeJobBackHref({
            from: navContext.from,
            tab: navContext.tab,
            jobStatus: job.status,
            listHref: jobsListHref,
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
      version: job.version,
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
      await resumeJob(jobId, { version: job.version });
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
          version: job.version,
        });
      } else {
        await remakeJob(jobId, {
          reasonDetail: trimmedDetail,
          version: job.version,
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
    const version = modal.step.version;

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
          version,
        });
        setSuccessMessage("Step held.");
      } else if (modal.kind === "rollback") {
        await rollbackCompleteOfficeSectionStep(stepId, {
          reasonDetail: sectionStepOfficeReasonDetail.trim(),
          reasonType: sectionStepOfficeReasonType.trim() || undefined,
          version,
        });
        setSuccessMessage("Step rolled back to pending.");
      } else {
        const rd = sectionStepOfficeReasonDetail.trim();
        await resetStartOfficeSectionStep(stepId, {
          ...(rd ? { reasonDetail: rd } : {}),
          version,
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
        version: modal.step.version,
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
    listHref: jobsListHref,
  });
  const listBackLabel = resolveOfficeJobBackLabel({
    from: navContext.from,
    tab: navContext.tab,
    jobStatus: job?.status,
    listHref: jobsListHref,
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
                Start remake
              </button>
            )}
            {job &&
            !Number.isNaN(jobId) &&
            !isTerminalJob &&
            !isJobHidden &&
            canMutatePickupSchedule ? (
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
                    ? "Save remarks & amount"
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
              This is a shipped or cancelled order. Only{" "}
              <strong>Remarks</strong>, <strong>Order number</strong>, and{" "}
              <strong>Amount</strong> can be edited. View pickup history and
              receipts on the Pickups tab of the job detail page.
            </div>
          ) : null}
          {/* Order info: four subsections in one row under Job detail */}
          <section className="w-full rounded-xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Order info
            </h2>
            <OrderInfoGroupList framed>
              <div
                className="grid min-h-0 grid-cols-1 items-stretch gap-1.5 md:grid-cols-2 xl:grid-cols-4"
                onKeyDown={handleFieldNavKeyDown}
              >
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
                  <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-slate-600">Client</p>
                      {jobClient?.remarks?.trim() ? (
                        <ClientNotesPin
                          remarks={jobClient.remarks}
                          clientId={jobClient.clientId}
                        />
                      ) : null}
                    </div>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      {jobClient ? (
                        <span
                          className="block truncate"
                          title={jobClient.name}
                        >
                          {jobClient.code}
                        </span>
                      ) : (
                        `#${job.clientId}`
                      )}
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">By</p>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      {job.createdByName?.trim() || "—"}
                    </div>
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
                  <div className="flex min-w-0 flex-col gap-0.5">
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
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">Category</p>
                    <div
                      className={`${ORDER_INFO_READONLY_BOX_CLASS} truncate`}
                      title={categoryDisplay}
                    >
                      {categoryDisplay}
                    </div>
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
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-slate-600">Bay</p>
                      <BayNotesPin
                        assignments={job.assignments ?? []}
                        editable
                        readOnly={isTerminalJob}
                        onSaved={() => loadJob()}
                      />
                    </div>
                    <div className={ORDER_INFO_READONLY_BOX_CLASS}>
                      <JobBaySummaryDisplay
                        assignments={job.assignments ?? []}
                      />
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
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
                      <option value={JOB_PICKUP_TYPE.DELIVER}>Delivery</option>
                      <option value={JOB_PICKUP_TYPE.PICK_UP}>Pick up</option>
                    </select>
                  </div>
                </div>
                <div className="mt-auto grid min-w-0 shrink-0 grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-xs text-slate-600">Files</p>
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
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p
                      id="orderinfo-edit-amount-caption"
                      className="text-xs text-slate-600"
                    >
                      Amount (AUD)
                    </p>
                    <input
                      id="job-amount"
                      type="text"
                      inputMode="decimal"
                      aria-labelledby="orderinfo-edit-amount-caption"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="Optional"
                      className={ORDER_INFO_EDIT_CONTROL_CLASS}
                    />
                    {job?.amount != null && Number.isFinite(job.amount) ? (
                      <p className="text-[11px] text-slate-500">
                        Leave blank to keep the current amount (clear not
                        supported).
                      </p>
                    ) : null}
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
                      Order date
                    </p>
                    <input
                      type="date"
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
                      Section: {section.sectionName?.trim() || "Section"}
                    </p>
                    <OfficeJobSectionItemsTable
                      section={section}
                      onOpenIssueNavigate={() => setDetailView("issues")}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {job.sections.map((section) => {
                  const fieldKeys = getJobSectionFieldKeys(section);
                  const fieldsSchema = section.fieldsSchema ?? [];
                  const fieldsSchemaByKey = new Map(
                    fieldsSchema
                      .map((schema) => {
                        const key = normalizeFieldSchemaName(schema);
                        return key ? [key, schema] : null;
                      })
                      .filter((entry): entry is [string, FieldSchemaItem] => entry !== null)
                  );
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
                  const deleteTargetLabel = formatDeleteTargetLabel(
                    getSectionDeleteTargetRows(section.sectionId, sectionAllItems)
                  );

                  return (
                    <div
                      key={section.sectionId}
                      className="rounded-lg border-2 border-slate-300 bg-slate-50/60 p-3"
                    >
                      <p className="mb-2 text-xs font-medium text-slate-700">
                        Section: {section.sectionName?.trim() || "Section"}
                      </p>

                      {/* 섹션 단위 아이템 테이블 (엑셀 형태) */}
                      <p className="mb-1 text-[11px] text-slate-500">
                        Drag across cells to select · Delete to clear · Ctrl+Z to undo.
                      </p>
                      <div
                        className="overflow-x-auto focus:outline-none"
                        onPaste={handleSectionGridPaste(section, fieldKeys)}
                        onKeyDown={(e) =>
                          handleSectionGridKeyDown(
                            section.sectionId,
                            sectionAllItems,
                            fieldKeys,
                            e
                          )
                        }
                        {...gridContainerProps}
                      >
                        <table
                          className={`w-full min-w-[480px] border-2 border-slate-300 text-left text-xs border-collapse ${
                            isRangeDragging(section.sectionId) ? "select-none" : ""
                          }`}
                        >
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
                                  {formatJobSectionFieldHeaderLabel(fieldsSchemaByKey.get(key), key)}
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
                                rangeClearUndoRef.current = null;
                                clearGridRange();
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
                                    onMouseDown={(e) => {
                                      clearGridRange();
                                      focusContainerOf(e.currentTarget);
                                      handleRowHeaderMouseDown(section.sectionId, index);
                                    }}
                                    onMouseEnter={() =>
                                      handleRowHeaderMouseEnter(section.sectionId, index)
                                    }
                                    title="Click and drag to select rows"
                                    aria-label={`Row ${index + 1} selector`}
                                  >
                                    {index + 1}
                                  </td>
                                  {fieldKeys.map((key, colIndex) => {
                                    const inRange = isCellInRange(
                                      section.sectionId,
                                      index,
                                      colIndex
                                    );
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
                                      {...getCellHandlers(section.sectionId, index, colIndex)}
                                    >
                                      <input
                                        {...getCellInputProps(index, colIndex)}
                                        className={`w-full rounded border px-1 py-0.5 text-[11px] text-slate-900 focus:border-[#0070ba] focus:outline-none focus:ring-1 focus:ring-[#0070ba] ${
                                          highlightField
                                            ? "border-red-500 ring-2 ring-red-400 bg-white"
                                            : inRange
                                              ? "border-[#0070ba]/50 bg-[#0070ba]/15"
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
                                            colIndex,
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
                            rangeClearUndoRef.current = null;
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
                          {...gridRangeKeepProps}
                          className="inline-flex items-center gap-1 rounded border border-red-300 px-3 py-1 text-[11px] text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          onClick={() =>
                            handleDeleteSelectedRows(section.sectionId, sectionAllItems)
                          }
                          disabled={deleteTargetLabel == null}
                          title="Delete selected rows"
                          aria-label="Delete selected rows"
                        >
                          Delete selected
                          {deleteTargetLabel ? ` (${deleteTargetLabel})` : null}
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
                          {jobStepsSections[0].sectionName?.trim() || "Section"}
                        </p>
                      )}
                      {activeSection && !isTerminalJob && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                            Add step to {activeSection.sectionName?.trim() || "Section"}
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

      {canMutatePickupSchedule ? (
        <OfficePickupAdHocModal
          open={adhocPickupModalOpen}
          onClose={() => setAdhocPickupModalOpen(false)}
          jobId={jobId}
          onCreated={() => {
            setSuccessMessage("Ad-hoc pickup round created.");
            setTimeout(() => setSuccessMessage(null), 4000);
          }}
        />
      ) : null}
    </div>
  );
}

