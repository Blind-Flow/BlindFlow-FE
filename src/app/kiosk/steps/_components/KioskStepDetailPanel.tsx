"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Flag,
  Play,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { KioskJobStatusBadge } from "@/app/kiosk/_components/KioskJobStatusBadge";
import { KioskRefreshIconButton } from "@/app/kiosk/_components/KioskRefreshIconButton";
import { getKioskPriorityDisplay } from "@/app/kiosk/_constants/kioskPriority";
import {
  kioskPrimaryButtonClassName,
  kioskPrimaryProgressClassName,
  kioskSelectedChipClassName,
} from "@/app/kiosk/_constants/kioskTheme";
import { KioskStepStatusBadge } from "@/app/kiosk/_components/KioskStepStatusBadge";
import { kioskItemTableSticky } from "@/app/kiosk/steps/_constants/kioskItemTableSticky";
import { KioskOpenIssueBadge } from "@/app/kiosk/_components/KioskOpenIssueBadge";
import { KioskStepIssuesSection } from "./KioskStepIssuesSection";
import { KioskStepJobFilesSection } from "./KioskStepJobFilesSection";
import { KioskCuttingMapEntry } from "./KioskCuttingMapEntry";
import { KioskWorkListModal } from "./KioskWorkListModal";
import { KioskItemSpecWithVersions } from "./KioskItemSpecWithVersions";
import { JOB_SECTION_STEP_STATUS } from "@/constants/jobSectionStepOffice";
import {
  isKioskJobStatusWorkBlocking,
  KIOSK_STEP_PROGRESS_RELOAD_DEBOUNCE_MS,
} from "@/constants/kioskWsUx";
import { getKioskCuttingPlan } from "@/lib/api/cuttingPlan";
import {
  deleteKioskItemProgress,
  getKioskStepDetail,
  getKioskSectionVersionDiff,
  postKioskStepComplete,
  postKioskStepStart,
  putKioskItemProgress,
} from "@/lib/api/kioskSteps";
import {
  KIOSK_CLIENT_CODE_NO_CREDENTIALS,
  KioskApiError,
} from "@/lib/api/kioskFetcher";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import { KioskStepBlockingBanner } from "@/components/notifications/KioskStepBlockingBanner";
import { useKioskBlocking } from "@/lib/notifications/kioskBlockingContext";
import { formatKioskWsNotificationCopy } from "@/lib/notifications/kioskWsNotificationCopy";
import { useKioskStepWork } from "@/lib/notifications/kioskStepWorkContext";
import {
  type KioskWsReloadEventDetail,
} from "@/lib/notifications/kioskWsReloadMatch";
import { useKioskWsReload } from "@/lib/notifications/useKioskWsReload";
import {
  collectCutNonWasteItemIds,
  countCompletedCuts,
  deriveCompletedCutKeys,
  flattenCuttingPlanCuts,
  isCutEntryDone,
  isCuttingPlanWorkable,
} from "@/lib/kiosk/cutWorkList";
import {
  WORK_LIST_EXCLUDED_COLUMNS_STORAGE_KEY,
  pruneKioskStepLocalStorageOnComplete,
  readSpecDiffAcknowledgedVersionId,
  writeSpecDiffAcknowledgedVersionId,
} from "@/lib/kiosk/kioskStepLocalStorage";
import {
  buildFieldSchemaByKey,
  discoverItemFieldKeys,
  getFieldLabelForWorkList,
  getItemCellValueForWorkList,
  type ItemWorkListSectionInput,
} from "@/lib/kiosk/itemWorkList";
import {
  buildSpecDiffByItemId,
  findFirstFocusableSpecDiffChange,
  findSpecDiffFieldChange,
  formatSpecDiffFieldInline,
  isKioskSpecDiffUiPending,
  resolveKioskSpecDiffFromVersionId,
} from "@/lib/kiosk/kioskStepSpecDiff";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";
import type { ItemDetailDto } from "@/types/job";
import type {
  KioskFieldSchemaItem,
  KioskStepDetail,
  KioskStepSection,
  SectionVersionDiffResponse,
} from "@/types/kioskSteps";
import { KioskSpecDiffBanner } from "./KioskSpecDiffBanner";
import { KioskCuttingPlanStaleBanner } from "./KioskCuttingPlanStaleBanner";
import { KioskStepConflictNotice } from "./KioskStepConflictNotice";

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

function isStepNotFoundError(e: KioskApiError): boolean {
  if (e.httpStatus === 404) return true;
  return e.code.toUpperCase().includes("NOT_FOUND");
}

function formatDash(value: string | null | undefined): string {
  if (value == null || String(value).trim() === "") return "—";
  return String(value);
}

function formatDateTime(value: string | null): string {
  if (value == null || value.trim() === "") return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatItemDataValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "—";
  }
}

function normalizeItemData(
  raw: unknown
): Record<string, unknown> {
  if (
    raw != null &&
    typeof raw === "object" &&
    !Array.isArray(raw)
  ) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function kioskSectionLabel(sectionName: string | null | undefined): string {
  return sectionName?.trim() ? sectionName.trim() : "Section";
}

function kioskJobStatusBlockState(
  detail: KioskStepDetail,
  fromStatus?: string | null
) {
  const { title, body } = formatKioskWsNotificationCopy({
    eventType: "JOB_STATUS_CHANGED",
    occurredAt: new Date().toISOString(),
    jobId: detail.jobId,
    jobNo: detail.jobNo,
    fromStatus: fromStatus ?? undefined,
    toStatus: detail.jobStatus,
  });
  return {
    level: "C" as const,
    title,
    body,
    stepId: detail.stepId,
  };
}

function getKioskStepActionErrorMessage(): string {
  return "Something went wrong while processing this step. Please try again.";
}

type KioskStepConflict = { title: string; body: string };

const STEP_CHANGED_ELSEWHERE: KioskStepConflict = {
  title: "This task was updated elsewhere",
  body: "It was changed on another kiosk or by the office. The screen has been refreshed — check the current status before continuing.",
};

/**
 * Safety net (#337): step action rejections that mean "the task changed elsewhere"
 * (missed WS / simultaneous tap). Returns null for ordinary errors.
 * `JOB400` is only JOB_ITEM_NOT_FOUND on the item progress endpoints.
 */
function resolveKioskStepConflict(
  e: unknown,
  source: "step" | "item"
): KioskStepConflict | null {
  if (!isKioskApiError(e)) return null;
  switch (e.code) {
    case "JOBSTEP4091":
      return {
        title: "This task was already started",
        body: "It was started on another kiosk. The screen has been refreshed — tap Continue work to keep going.",
      };
    case "JOBSTEP4092":
    case "JOBSTEP4094":
    case "JOBSTEP4096":
      return {
        title: "This task is no longer in progress",
        body: "It was completed or changed on another kiosk or by the office. The screen has been refreshed.",
      };
    case "JOBSTEP4093":
    case "JOBSTEP409_VERSION":
      return STEP_CHANGED_ELSEWHERE;
    case "JOB409_ON_HOLD":
      return {
        title: "This job is on hold",
        body: "The office put this job on hold. The screen has been refreshed.",
      };
    case "JOBSTEP404":
      return {
        title: "This task was removed",
        body: "It is no longer assigned here. Go back to the task list.",
      };
    case "JOB400":
      return source === "item"
        ? {
            title: "This item was removed",
            body: "The office changed this job's items. The screen has been refreshed.",
          }
        : null;
    default:
      return null;
  }
}

function getAllWorkDoneCompleteNudgeMessage(mode: "item" | "cut"): string {
  return mode === "cut"
    ? "All cuts are done. Complete this task?"
    : "All items are done. Complete this task?";
}

/** sessionStorage JSON: stepId string -> server-assigned worker userId after Start. */
const SESSION_STEP_WORKER_MAP_KEY = "blindflow.kiosk.stepWorkerUserIdByStepId";

function readStepWorkerUserIdMap(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(SESSION_STEP_WORKER_MAP_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([k, v]) => {
      const n =
        typeof v === "number" ? v : Number.parseInt(String(v), 10);
      if (Number.isFinite(n)) out[k] = n;
    });
    return out;
  } catch {
    return {};
  }
}

function readStepWorkerUserId(stepId: number): number | null {
  const v = readStepWorkerUserIdMap()[String(stepId)];
  return v != null && Number.isFinite(v) ? v : null;
}

function writeStepWorkerUserId(stepId: number, userId: number): void {
  if (typeof window === "undefined") return;
  try {
    const map = readStepWorkerUserIdMap();
    map[String(stepId)] = userId;
    sessionStorage.setItem(SESSION_STEP_WORKER_MAP_KEY, JSON.stringify(map));
  } catch {
    /* ignore quota */
  }
}

function clearStepWorkerUserId(stepId: number): void {
  if (typeof window === "undefined") return;
  try {
    const map = readStepWorkerUserIdMap();
    delete map[String(stepId)];
    if (Object.keys(map).length === 0) {
      sessionStorage.removeItem(SESSION_STEP_WORKER_MAP_KEY);
    } else {
      sessionStorage.setItem(SESSION_STEP_WORKER_MAP_KEY, JSON.stringify(map));
    }
  } catch {
    /* ignore */
  }
}

export function KioskStepDetailPanel({
  stepIdParam,
}: {
  stepIdParam: string;
}) {
  const router = useRouter();
  const {
    sessionWorkerUserId,
    sessionWorkerName,
    workersLoading,
  } = useKioskWorker();
  const { setWorkSnapshot, registerCloseWorkModals } = useKioskStepWork();
  const { blocking, isStepBannerActive, isStepActionBlocked, setBlocking } =
    useKioskBlocking();

  const stepId = useMemo(() => {
    const n = Number.parseInt(stepIdParam.trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : NaN;
  }, [stepIdParam]);

  const [detail, setDetail] = useState<KioskStepDetail | null>(null);
  const detailRef = useRef(detail);
  detailRef.current = detail;
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [authSetup, setAuthSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [stepConflict, setStepConflict] = useState<KioskStepConflict | null>(null);
  const [itemSectionTabId, setItemSectionTabId] = useState<number | null>(null);
  /** templateId -> field keys excluded from work list (missing/empty = all selected). */
  const [excludedWorkListColumnsByTemplate, setExcludedWorkListColumnsByTemplate] =
    useState<Record<number, string[]>>({});
  const [hasHydratedWorkListColumns, setHasHydratedWorkListColumns] =
    useState(false);
  const [completedItemIds, setCompletedItemIds] = useState<number[]>([]);
  const [workListOpen, setWorkListOpen] = useState(false);
  const workListOpenRef = useRef(workListOpen);
  workListOpenRef.current = workListOpen;
  const dismissWorkListForSpecChangeRef = useRef<() => void>(() => {});
  const workListOpenSectionVersionRef = useRef<number | null>(null);
  const [cuttingPlan, setCuttingPlan] = useState<CuttingPlanResponse | null>(null);
  const [cuttingPlanFetchSettled, setCuttingPlanFetchSettled] = useState(false);
  /** Bump to refetch the plan for the same section (keeps the current plan on screen meanwhile). */
  const [cuttingPlanReloadToken, setCuttingPlanReloadToken] = useState(0);
  /** Section whose plan is currently on screen — distinguishes a refresh from a first load. */
  const cuttingPlanLoadedSectionRef = useRef<number | null>(null);
  /** Set by CUTTING_PLAN_UPDATED: the next successful refetch is a fresh plan → drop the stale banner. */
  const clearStaleOnPlanRefetchRef = useRef(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [itemSpecificationsOpen, setItemSpecificationsOpen] = useState(false);
  const [specDiff, setSpecDiff] = useState<SectionVersionDiffResponse | null>(
    null
  );
  const [specDiffAckVersionId, setSpecDiffAckVersionId] = useState<
    number | null
  >(null);
  const [specDiffFocusToken, setSpecDiffFocusToken] = useState(0);
  const [specDiffFocusItemId, setSpecDiffFocusItemId] = useState<number | null>(
    null
  );
  /** Set when job items changed (WS) while viewing a Fabric Cutting step — the cutting
   * plan shown may reference removed items until Office recalculates it. Informational
   * only; does not block checking items or completing the step. */
  const [cuttingPlanMaybeStale, setCuttingPlanMaybeStale] = useState(false);

  const pendingAutoOpenWorkListRef = useRef(false);
  const hasAutoOpenedWorkListOnEntryRef = useRef(false);
  const completeInFlightRef = useRef(false);
  const prevJobStatusRef = useRef<string | null>(null);
  const runStepActionRef = useRef<
    (
      phase: "start" | "complete",
      options?: { skipConfirm?: boolean }
    ) => Promise<void>
  >(async () => {});

  /**
   * `silent`: keep the current screen mounted (no Loading… swap) so an open work list
   * and scroll position survive — used for WS-driven refreshes from other kiosks.
   */
  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (!Number.isFinite(stepId) || stepId <= 0) {
      setDetail(null);
      setLoading(false);
      setNotFound(false);
      setAuthSetup(false);
      setError(null);
      return;
    }
    if (!hasKioskCredentials()) {
      setDetail(null);
      setLoading(false);
      setNotFound(false);
      setError(null);
      setAuthSetup(true);
      return;
    }
    if (!options?.silent) {
      setLoading(true);
    }
    setNotFound(false);
    setAuthSetup(false);
    setError(null);
    try {
      const res = await getKioskStepDetail(stepId);
      const isSameSectionReload =
        !options?.silent && detailRef.current?.sectionId === res.sectionId;
      setDetail(res);
      if (isSameSectionReload) {
        setCuttingPlanReloadToken((t) => t + 1);
      }

      const ackVersionId = readSpecDiffAcknowledgedVersionId(stepId);
      setSpecDiffAckVersionId(ackVersionId);

      const fromVersionId = resolveKioskSpecDiffFromVersionId(
        res,
        ackVersionId
      );
      if (fromVersionId == null) {
        setSpecDiff(null);
      } else {
        try {
          const diff = await getKioskSectionVersionDiff({
            sectionId: res.sectionId,
            fromVersionId,
            toVersionId: res.currentSectionVersionId,
          });
          setSpecDiff(diff.hasChanges ? diff : null);
        } catch {
          setSpecDiff(null);
        }
      }
    } catch (e) {
      setDetail(null);
      setSpecDiff(null);
      if (isKioskApiError(e)) {
        if (
          e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
          e.httpStatus === 401
        ) {
          setAuthSetup(true);
          return;
        }
        if (isStepNotFoundError(e)) {
          setNotFound(true);
          return;
        }
        setError(e.message || "Something went wrong.");
        return;
      }
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [stepId]);

  const loadRef = useRef(load);
  loadRef.current = load;

  const onDetailResume = useCallback(() => {
    if (!hasKioskCredentials()) return;
    if (!Number.isFinite(stepId) || stepId <= 0) return;
    void loadRef.current();
  }, [stepId]);

  useKioskResumeRefetch(onDetailResume, true);

  const stepProgressReloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  /** Coalesce START / COMPLETE bursts from other kiosks into one silent reload. */
  const scheduleStepProgressReload = useCallback(() => {
    if (stepProgressReloadTimerRef.current != null) {
      clearTimeout(stepProgressReloadTimerRef.current);
    }
    stepProgressReloadTimerRef.current = setTimeout(() => {
      stepProgressReloadTimerRef.current = null;
      void loadRef.current({ silent: true });
    }, KIOSK_STEP_PROGRESS_RELOAD_DEBOUNCE_MS);
  }, []);

  useEffect(
    () => () => {
      if (stepProgressReloadTimerRef.current != null) {
        clearTimeout(stepProgressReloadTimerRef.current);
      }
    },
    []
  );

  useKioskWsReload(
    useCallback(({ event }: KioskWsReloadEventDetail) => {
      if (event.eventType === "CUTTING_PLAN_UPDATED") {
        const current = detailRef.current;
        if (
          current?.cuttingPlanEnabled === true &&
          event.sectionId != null &&
          event.sectionId === current.sectionId
        ) {
          clearStaleOnPlanRefetchRef.current = true;
          setCuttingPlanReloadToken((t) => t + 1);
        }
        return;
      }
      if (event.eventType === "STEP_PROGRESS_CHANGED") {
        const itemId = event.itemId;
        if (
          (event.action === "ITEM_DONE" || event.action === "ITEM_UNDONE") &&
          itemId != null
        ) {
          // Apply in place — no GET, work list stays open, scroll kept.
          const markDone = event.action === "ITEM_DONE";
          setCompletedItemIds((current) => {
            const has = current.includes(itemId);
            if (markDone) return has ? current : [...current, itemId];
            return has ? current.filter((id) => id !== itemId) : current;
          });
          return;
        }
        // START → button flips to Continue; COMPLETE → Level B banner already shown.
        scheduleStepProgressReload();
        return;
      }
      if (event.eventType === "JOB_CONTENT_CHANGED") {
        if (workListOpenRef.current) {
          dismissWorkListForSpecChangeRef.current();
        }
        if (detailRef.current?.cuttingPlanEnabled === true) {
          setCuttingPlanMaybeStale(true);
        }
      }
      void loadRef.current();
    }, [scheduleStepProgressReload]),
    hasKioskCredentials()
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!Number.isFinite(stepId) || stepId <= 0 || detail == null) {
      setWorkSnapshot(null);
      return;
    }
    setWorkSnapshot({
      stepId: detail.stepId,
      jobId: detail.jobId,
      workListOpen,
    });
    return () => setWorkSnapshot(null);
  }, [stepId, detail, workListOpen, setWorkSnapshot]);

  useEffect(() => {
    pendingAutoOpenWorkListRef.current = false;
    hasAutoOpenedWorkListOnEntryRef.current = false;
    setCuttingPlanMaybeStale(false);
    setStepConflict(null);
    clearStaleOnPlanRefetchRef.current = false;
  }, [stepId]);

  const activeWorkerDisplayName = useMemo(() => {
    if (sessionWorkerUserId == null) return "—";
    return sessionWorkerName ?? `User #${sessionWorkerUserId}`;
  }, [sessionWorkerName, sessionWorkerUserId]);

  const workerUserIdForComplete = sessionWorkerUserId;

  /**
   * Returns true when the error was a "changed elsewhere" conflict: close the work
   * list, reload, and show the big notice instead of the small inline error.
   */
  const handleStepConflict = useCallback(
    (e: unknown, source: "step" | "item"): boolean => {
      const conflict = resolveKioskStepConflict(e, source);
      if (!conflict) return false;
      setWorkListOpen(false);
      setActionError(null);
      setActionSuccess(null);
      setStepConflict(conflict);
      void loadRef.current();
      return true;
    },
    []
  );

  const runStepAction = useCallback(async (
    phase: "start" | "complete",
    options?: { skipConfirm?: boolean }
  ) => {
    if (!detail) return;

    if (phase === "complete") {
      if (
        detail.stepStatus.trim().toUpperCase() !==
        JOB_SECTION_STEP_STATUS.IN_PROGRESS
      ) {
        return;
      }
      if (completeInFlightRef.current) return;

      const workerForComplete = sessionWorkerUserId;
      if (workerForComplete == null) {
        setActionError("Please clock in first.");
        return;
      }

      if (!options?.skipConfirm) {
        const confirmMessage = "Do you want to complete this task?";
        if (!window.confirm(confirmMessage)) return;
      }

      completeInFlightRef.current = true;
      setIsSubmittingAction(true);
      setActionError(null);
      setActionSuccess(null);
      setStepConflict(null);
      try {
        await postKioskStepComplete(detail.stepId, {
          workerUserId: workerForComplete,
          version: detail.version,
        });
        clearStepWorkerUserId(detail.stepId);
        pruneKioskStepLocalStorageOnComplete({ stepId: detail.stepId });
        setCompletedItemIds([]);
        setWorkListOpen(false);
        router.push("/kiosk");
        return;
      } catch (e) {
        if (handleStepConflict(e, "step")) return;
        if (isKioskApiError(e)) {
          setActionError(getKioskStepActionErrorMessage());
        } else {
          setActionError(e instanceof Error ? e.message : "Something went wrong.");
        }
      } finally {
        completeInFlightRef.current = false;
        setIsSubmittingAction(false);
      }
      return;
    }

    if (sessionWorkerUserId == null) {
      setActionError("Please clock in first.");
      return;
    }

    const confirmMessage = "Do you want to start this task?";
    if (!window.confirm(confirmMessage)) return;

    setIsSubmittingAction(true);
    setActionError(null);
    setActionSuccess(null);
    setStepConflict(null);
    try {
      const startResult = await postKioskStepStart(detail.stepId, {
        workerUserId: sessionWorkerUserId,
        version: detail.version,
      });
      writeStepWorkerUserId(detail.stepId, startResult.userId);
      setActionSuccess("Step started successfully.");
      await loadRef.current();
      pendingAutoOpenWorkListRef.current = true;
    } catch (e) {
      if (handleStepConflict(e, "step")) return;
      if (isKioskApiError(e)) {
        setActionError(getKioskStepActionErrorMessage());
      } else {
        setActionError(e instanceof Error ? e.message : "Something went wrong.");
      }
    } finally {
      setIsSubmittingAction(false);
    }
  }, [detail, handleStepConflict, router, sessionWorkerUserId]);

  runStepActionRef.current = runStepAction;

  const scrollToIssues = useCallback(() => {
    document
      .getElementById("kiosk-step-issues")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const invalidId = !Number.isFinite(stepId) || stepId <= 0;
  const stepWsActionBlocked =
    detail != null && isStepActionBlocked(detail.stepId);
  const showWsBlockingBanner =
    detail != null && isStepBannerActive(detail.stepId) && blocking != null;
  const canStartStep =
    detail?.stepStatus.trim().toUpperCase() ===
      JOB_SECTION_STEP_STATUS.PENDING && !stepWsActionBlocked;
  const canCompleteStep =
    detail?.stepStatus.trim().toUpperCase() ===
      JOB_SECTION_STEP_STATUS.IN_PROGRESS && !stepWsActionBlocked;

  const priorityDisplay = detail
    ? getKioskPriorityDisplay(detail.priority)
    : null;
  const itemSections = useMemo<KioskStepSection[]>(() => {
    if (!detail) return [];
    return [
      {
        sectionId: detail.sectionId,
        sectionName: detail.sectionName ?? null,
        fieldsSchema: detail.fieldsSchema ?? null,
        items: (detail.items ?? []).map((item) => ({
          ...item,
          itemData: normalizeItemData(item.itemData),
          itemDisplayData: normalizeItemData(item.itemDisplayData),
        })),
      },
    ];
  }, [detail]);

  useEffect(() => {
    if (itemSections.length === 0) {
      setItemSectionTabId(null);
      return;
    }
    setItemSectionTabId((prev) =>
      prev != null && itemSections.some((s) => s.sectionId === prev)
        ? prev
        : itemSections[0].sectionId
    );
  }, [itemSections]);

  const activeItemSection = useMemo(() => {
    if (itemSections.length === 0) return null;
    if (itemSectionTabId != null) {
      return (
        itemSections.find((section) => section.sectionId === itemSectionTabId) ??
        itemSections[0]
      );
    }
    return itemSections[0];
  }, [itemSectionTabId, itemSections]);

  const activeItemFieldKeys = useMemo(() => {
    if (!activeItemSection) return [];
    return discoverItemFieldKeys({
      fieldsSchema: activeItemSection.fieldsSchema,
      items: activeItemSection.items,
    });
  }, [activeItemSection]);

  const workListFieldKeys = useMemo(() => {
    if (!detail) return [];
    const excluded = new Set(
      excludedWorkListColumnsByTemplate[detail.templateId] ?? []
    );
    return activeItemFieldKeys.filter((key) => !excluded.has(key));
  }, [activeItemFieldKeys, detail, excludedWorkListColumnsByTemplate]);

  const activeFieldSchemaByKey = useMemo(
    () => buildFieldSchemaByKey(activeItemSection?.fieldsSchema),
    [activeItemSection]
  );

  const specDiffByItemId = useMemo(
    () => buildSpecDiffByItemId(specDiff?.changes ?? []),
    [specDiff]
  );

  useEffect(() => {
    setSpecDiffAckVersionId(readSpecDiffAcknowledgedVersionId(stepId));
  }, [stepId]);

  const showSpecDiffUi = useMemo(() => {
    if (specDiff?.hasChanges !== true || detail == null) return false;
    return isKioskSpecDiffUiPending(detail, specDiffAckVersionId);
  }, [detail, specDiff, specDiffAckVersionId]);

  const specDiffIncremental = useMemo(() => {
    if (detail == null || specDiffAckVersionId == null) return false;
    return specDiffAckVersionId !== detail.baselineSectionVersionId;
  }, [detail, specDiffAckVersionId]);

  const handleSpecDiffAcknowledge = useCallback(() => {
    if (detail?.currentSectionVersionId == null) return;
    writeSpecDiffAcknowledgedVersionId(stepId, detail.currentSectionVersionId);
    setSpecDiffAckVersionId(detail.currentSectionVersionId);
  }, [detail?.currentSectionVersionId, stepId]);

  const handleReviewSpecDiffChanges = useCallback(() => {
    if (specDiff == null) return;
    setItemSectionTabId(specDiff.sectionId);
    setItemSpecificationsOpen(true);
    setSpecDiffFocusToken((t) => t + 1);
  }, [specDiff]);

  useEffect(() => {
    if (specDiffFocusToken <= 0 || !itemSpecificationsOpen || specDiff == null) {
      return;
    }
    const liveIds = new Set(
      (activeItemSection?.items ?? []).map((item) => item.itemId)
    );
    const focusChange = findFirstFocusableSpecDiffChange(
      specDiff.changes,
      liveIds
    );
    const targetItemId = focusChange?.itemId ?? null;
    setSpecDiffFocusItemId(targetItemId);

    let cancelled = false;
    let attempts = 0;
    const tryScroll = () => {
      if (cancelled) return;
      attempts += 1;
      const el =
        targetItemId != null
          ? document.getElementById(`kiosk-spec-item-${targetItemId}`)
          : document.getElementById("kiosk-item-specifications");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (attempts < 24) {
        window.setTimeout(tryScroll, 50);
      }
    };
    const startTimer = window.setTimeout(tryScroll, 50);
    const clearFocusTimer = window.setTimeout(() => {
      if (!cancelled) setSpecDiffFocusItemId(null);
    }, 3500);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearTimeout(clearFocusTimer);
    };
  }, [
    specDiffFocusToken,
    itemSpecificationsOpen,
    specDiff,
    activeItemSection,
  ]);

  const showSpecDiffRowHighlight = showSpecDiffUi;

  const currentItemIds = useMemo(() => {
    if (!detail) return [];
    return Array.from(
      new Set(
        (detail.items ?? [])
          .map((item) => item.itemId)
          .filter((id): id is number => Number.isFinite(id))
      )
    );
  }, [detail]);

  const progressDoneCount = useMemo(() => {
    if (!detail) return 0;
    const allowed = new Set(currentItemIds);
    return completedItemIds.filter((id) => allowed.has(id)).length;
  }, [completedItemIds, currentItemIds, detail]);

  const progressTotalCount = currentItemIds.length;

  const completedItemIdSet = useMemo(
    () => new Set(completedItemIds),
    [completedItemIds]
  );

  const hasCuttingPlan =
    detail?.cuttingPlanEnabled === true && isCuttingPlanWorkable(cuttingPlan);

  const allCutEntries = useMemo(() => {
    if (!cuttingPlan?.planData) return [];
    return flattenCuttingPlanCuts(cuttingPlan.planData);
  }, [cuttingPlan]);

  /** No server-side "cut" concept — a cut's done state is derived from its items' done state. */
  const completedCutKeys = useMemo(
    () => deriveCompletedCutKeys(allCutEntries, completedItemIdSet),
    [allCutEntries, completedItemIdSet]
  );

  const cutProgressDoneCount = completedCutKeys.length;

  const cutProgressTotalCount = allCutEntries.length;

  const triggerDoneCount = hasCuttingPlan
    ? cutProgressDoneCount
    : progressDoneCount;
  const triggerTotalCount = hasCuttingPlan
    ? cutProgressTotalCount
    : progressTotalCount;

  const itemWorkListSection = useMemo<ItemWorkListSectionInput | null>(() => {
    if (!activeItemSection) return null;
    return {
      fieldsSchema: activeItemSection.fieldsSchema,
      items: activeItemSection.items,
    };
  }, [activeItemSection]);

  const syncWorkSessionSnapshot = useCallback(
    (nextWorkListOpen: boolean) => {
      if (!detail) return;
      setWorkSnapshot({
        stepId: detail.stepId,
        jobId: detail.jobId,
        workListOpen: nextWorkListOpen,
      });
    },
    [detail, setWorkSnapshot]
  );

  const blockJobStatusDuringWorkSession = useCallback(
    (fromStatus?: string | null) => {
      if (!detail) return;
      setWorkListOpen(false);
      syncWorkSessionSnapshot(false);
      setBlocking(kioskJobStatusBlockState(detail, fromStatus));
    },
    [detail, setBlocking, syncWorkSessionSnapshot]
  );

  const openWorkList = useCallback(() => {
    if (!detail) return;
    if (isKioskJobStatusWorkBlocking(detail.jobStatus)) {
      blockJobStatusDuringWorkSession(null);
      return;
    }
    setWorkListOpen(true);
    syncWorkSessionSnapshot(true);
  }, [blockJobStatusDuringWorkSession, detail, syncWorkSessionSnapshot]);

  const closeWorkList = useCallback(() => {
    setWorkListOpen(false);
    syncWorkSessionSnapshot(false);
  }, [syncWorkSessionSnapshot]);

  dismissWorkListForSpecChangeRef.current = closeWorkList;

  useEffect(() => {
    registerCloseWorkModals(closeWorkList);
    return () => registerCloseWorkModals(null);
  }, [closeWorkList, registerCloseWorkModals]);

  useEffect(() => {
    if (!workListOpen) {
      workListOpenSectionVersionRef.current = null;
      return;
    }
    if (detail != null && workListOpenSectionVersionRef.current == null) {
      workListOpenSectionVersionRef.current = detail.currentSectionVersionNumber;
    }
  }, [workListOpen, detail]);

  useEffect(() => {
    if (!workListOpen || detail == null) return;
    const openedAtVersion = workListOpenSectionVersionRef.current;
    if (openedAtVersion == null) return;
    const baseline = detail.baselineSectionVersionNumber;
    const current = detail.currentSectionVersionNumber;
    if (
      baseline != null &&
      current > baseline &&
      current > openedAtVersion
    ) {
      closeWorkList();
    }
  }, [
    closeWorkList,
    detail,
    workListOpen,
    detail?.baselineSectionVersionNumber,
    detail?.currentSectionVersionNumber,
  ]);

  useEffect(() => {
    if (!detail) return;
    if (!workListOpen) return;
    if (!isKioskJobStatusWorkBlocking(detail.jobStatus)) return;
    blockJobStatusDuringWorkSession(prevJobStatusRef.current);
  }, [
    blockJobStatusDuringWorkSession,
    detail,
    detail?.jobStatus,
    workListOpen,
  ]);

  useEffect(() => {
    if (detail) {
      prevJobStatusRef.current = detail.jobStatus;
    }
  }, [detail?.jobId, detail?.jobStatus]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(
        WORK_LIST_EXCLUDED_COLUMNS_STORAGE_KEY
      );
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const normalized: Record<number, string[]> = {};
        Object.entries(parsed).forEach(([templateKey, keys]) => {
          const id = Number(templateKey);
          if (!Number.isFinite(id) || !Array.isArray(keys)) return;
          const safeKeys = keys.filter(
            (k): k is string => typeof k === "string" && k.trim() !== ""
          );
          normalized[id] = Array.from(new Set(safeKeys));
        });
        setExcludedWorkListColumnsByTemplate(normalized);
      }
    } catch {
      setExcludedWorkListColumnsByTemplate({});
    } finally {
      setHasHydratedWorkListColumns(true);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!hasHydratedWorkListColumns) return;
    try {
      window.localStorage.setItem(
        WORK_LIST_EXCLUDED_COLUMNS_STORAGE_KEY,
        JSON.stringify(excludedWorkListColumnsByTemplate)
      );
    } catch {
      // Ignore storage failures (quota or restricted mode).
    }
  }, [excludedWorkListColumnsByTemplate, hasHydratedWorkListColumns]);

  /** Server is the source of truth: re-sync from `detail.items[].done` on every fresh load. */
  useEffect(() => {
    if (!detail) {
      setCompletedItemIds([]);
      return;
    }
    const doneIds = (detail.items ?? [])
      .filter((item) => item.done === true)
      .map((item) => item.itemId)
      .filter((id): id is number => Number.isFinite(id));
    setCompletedItemIds(doneIds);
  }, [detail]);

  /**
   * Fetches on section change, and again on `cuttingPlanReloadToken`
   * (CUTTING_PLAN_UPDATED or a full reload). A refresh keeps the current plan
   * visible until the new one arrives, and keeps it if the refetch fails.
   */
  useEffect(() => {
    if (!detail?.sectionId) {
      cuttingPlanLoadedSectionRef.current = null;
      setCuttingPlan(null);
      setCuttingPlanFetchSettled(false);
      return;
    }
    if (detail.cuttingPlanEnabled !== true) {
      cuttingPlanLoadedSectionRef.current = null;
      setCuttingPlan(null);
      setCuttingPlanFetchSettled(true);
      return;
    }
    const sectionId = detail.sectionId;
    const isRefresh = cuttingPlanLoadedSectionRef.current === sectionId;
    if (!isRefresh) {
      setCuttingPlanFetchSettled(false);
      setCuttingPlan(null);
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await getKioskCuttingPlan(sectionId);
        if (cancelled) return;
        setCuttingPlan(isCuttingPlanWorkable(res) ? res : null);
        cuttingPlanLoadedSectionRef.current = sectionId;
        if (clearStaleOnPlanRefetchRef.current) {
          clearStaleOnPlanRefetchRef.current = false;
          setCuttingPlanMaybeStale(false);
        }
      } catch {
        if (!cancelled && !isRefresh) setCuttingPlan(null);
      } finally {
        if (!cancelled) setCuttingPlanFetchSettled(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [detail?.sectionId, detail?.cuttingPlanEnabled, cuttingPlanReloadToken]);

  useEffect(() => {
    if (!pendingAutoOpenWorkListRef.current) return;
    if (!detail || !cuttingPlanFetchSettled) return;
    if (
      detail.stepStatus.trim().toUpperCase() !==
      JOB_SECTION_STEP_STATUS.IN_PROGRESS
    ) {
      return;
    }

    pendingAutoOpenWorkListRef.current = false;
    hasAutoOpenedWorkListOnEntryRef.current = true;
    openWorkList();
  }, [cuttingPlan, cuttingPlanFetchSettled, detail, openWorkList]);

  useEffect(() => {
    if (hasAutoOpenedWorkListOnEntryRef.current) return;
    if (pendingAutoOpenWorkListRef.current) return;
    if (!detail || !cuttingPlanFetchSettled || loading || workListOpen) return;
    if (
      detail.stepStatus.trim().toUpperCase() !==
      JOB_SECTION_STEP_STATUS.IN_PROGRESS
    ) {
      return;
    }
    if (stepWsActionBlocked) return;

    hasAutoOpenedWorkListOnEntryRef.current = true;
    openWorkList();
  }, [
    cuttingPlanFetchSettled,
    detail,
    loading,
    openWorkList,
    stepWsActionBlocked,
    workListOpen,
  ]);

  useEffect(() => {
    if (!detail) return;
    const allowed = new Set(activeItemFieldKeys);
    setExcludedWorkListColumnsByTemplate((prev) => {
      const current = prev[detail.templateId] ?? [];
      if (current.length === 0) return prev;
      const filtered = current.filter((key) => allowed.has(key));
      if (filtered.length === current.length) return prev;
      return { ...prev, [detail.templateId]: filtered };
    });
  }, [activeItemFieldKeys, detail]);

  const toggleWorkListColumn = useCallback((templateId: number, key: string) => {
    setExcludedWorkListColumnsByTemplate((prev) => {
      const current = prev[templateId] ?? [];
      if (current.includes(key)) {
        const nextKeys = current.filter((k) => k !== key);
        if (nextKeys.length === 0) {
          if (!(templateId in prev)) return prev;
          const next = { ...prev };
          delete next[templateId];
          return next;
        }
        return { ...prev, [templateId]: nextKeys };
      }
      return { ...prev, [templateId]: [...current, key] };
    });
  }, []);

  const selectAllWorkListColumns = useCallback((templateId: number) => {
    setExcludedWorkListColumnsByTemplate((prev) => {
      if (!(templateId in prev) || prev[templateId].length === 0) return prev;
      const next = { ...prev };
      delete next[templateId];
      return next;
    });
  }, []);

  const maybeNudgeComplete = useCallback(
    (
      mode: "item" | "cut",
      prevDone: number,
      nextDone: number,
      total: number,
      stepInProgress: boolean
    ) => {
      if (!stepInProgress || total === 0) return;
      if (nextDone !== total || prevDone === total) return;

      if (
        window.confirm(getAllWorkDoneCompleteNudgeMessage(mode))
      ) {
        void runStepActionRef.current("complete", { skipConfirm: true });
      }
    },
    []
  );

  const toggleItemDone = useCallback(
    (itemId: number) => {
      if (!detail || !Number.isFinite(itemId)) return;

      const workerUserId = sessionWorkerUserId;
      if (workerUserId == null) {
        setActionError("Please clock in first.");
        return;
      }

      const wasDone = completedItemIds.includes(itemId);
      const allowed = new Set(currentItemIds);
      const prevDone = completedItemIds.filter((id) => allowed.has(id)).length;
      const next = wasDone
        ? completedItemIds.filter((id) => id !== itemId)
        : [...completedItemIds, itemId];
      const nextDone = next.filter((id) => allowed.has(id)).length;
      const total = currentItemIds.length;
      const stepInProgress =
        detail.stepStatus.trim().toUpperCase() ===
        JOB_SECTION_STEP_STATUS.IN_PROGRESS;

      // Optimistic: flip local state first, then sync to server (matches existing UX/design).
      setCompletedItemIds(next);
      setActionError(null);

      const stepId = detail.stepId;
      const request = wasDone
        ? deleteKioskItemProgress(stepId, itemId, { workerUserId })
        : putKioskItemProgress(stepId, itemId, { workerUserId });

      request
        .then(() => {
          // Only nudge toward auto-complete once this item's progress is actually
          // persisted server-side — completing before that races assertAllItemsCheckedDone.
          maybeNudgeComplete("item", prevDone, nextDone, total, stepInProgress);
        })
        .catch((e) => {
          // Roll back the optimistic flip on failure.
          setCompletedItemIds((current) =>
            wasDone
              ? current.includes(itemId)
                ? current
                : [...current, itemId]
              : current.filter((id) => id !== itemId)
          );
          if (handleStepConflict(e, "item")) return;
          if (isKioskApiError(e)) {
            setActionError(getKioskStepActionErrorMessage());
          } else {
            setActionError(e instanceof Error ? e.message : "Something went wrong.");
          }
        });
    },
    [
      completedItemIds,
      currentItemIds,
      detail,
      handleStepConflict,
      maybeNudgeComplete,
      sessionWorkerUserId,
    ]
  );

  const toggleCutDone = useCallback(
    (cutKey: string) => {
      if (!detail || !cutKey) return;

      const workerUserId = sessionWorkerUserId;
      if (workerUserId == null) {
        setActionError("Please clock in first.");
        return;
      }

      const entry = allCutEntries.find((e) => e.cutKey === cutKey);
      if (!entry) return;
      const cutItemIds = collectCutNonWasteItemIds(entry.cut);
      if (cutItemIds.length === 0) return;
      const cutItemIdSet = new Set(cutItemIds);

      const wasDone = isCutEntryDone(entry, completedItemIdSet);
      const prevDone = countCompletedCuts(allCutEntries, new Set(completedCutKeys));

      // Only sync the items that actually change: on undo, all of the cut's items
      // (they were all done); on mark-done, only the ones not already checked.
      const idsToSync = wasDone
        ? cutItemIds
        : cutItemIds.filter((id) => !completedItemIdSet.has(id));

      const next = wasDone
        ? completedItemIds.filter((id) => !cutItemIdSet.has(id))
        : Array.from(new Set([...completedItemIds, ...idsToSync]));

      const nextDone = deriveCompletedCutKeys(allCutEntries, new Set(next)).length;
      const total = allCutEntries.length;
      const stepInProgress =
        detail.stepStatus.trim().toUpperCase() ===
        JOB_SECTION_STEP_STATUS.IN_PROGRESS;

      // Optimistic: flip local state first, then sync each affected item to the server.
      setCompletedItemIds(next);
      setActionError(null);

      const stepId = detail.stepId;
      Promise.allSettled(
        idsToSync.map((itemId) =>
          wasDone
            ? deleteKioskItemProgress(stepId, itemId, { workerUserId })
            : putKioskItemProgress(stepId, itemId, { workerUserId })
        )
      ).then((results) => {
        const failedIds = idsToSync.filter(
          (_, index) => results[index].status === "rejected"
        );
        if (failedIds.length === 0) {
          // Only nudge toward auto-complete once every affected item's progress is
          // actually persisted server-side — completing before that races
          // assertAllItemsCheckedDone.
          maybeNudgeComplete("cut", prevDone, nextDone, total, stepInProgress);
          return;
        }
        // Roll back only the items whose request actually failed.
        setCompletedItemIds((current) => {
          const failedSet = new Set(failedIds);
          if (wasDone) {
            const merged = new Set(current);
            failedIds.forEach((id) => merged.add(id));
            return Array.from(merged);
          }
          return current.filter((id) => !failedSet.has(id));
        });
        const conflictReason = results.find(
          (res): res is PromiseRejectedResult =>
            res.status === "rejected" &&
            resolveKioskStepConflict(res.reason, "item") != null
        );
        if (conflictReason && handleStepConflict(conflictReason.reason, "item")) {
          return;
        }
        setActionError(getKioskStepActionErrorMessage());
      });
    },
    [
      allCutEntries,
      completedCutKeys,
      completedItemIdSet,
      completedItemIds,
      detail,
      handleStepConflict,
      maybeNudgeComplete,
      sessionWorkerUserId,
    ]
  );

  const summaryPreview = useMemo(() => {
    if (!detail) return "";
    const parts: string[] = [];
    const orderNo = detail.orderNo?.trim();
    if (orderNo) parts.push(`Order ${formatDash(detail.orderNo)}`);
    if (detail.remarks?.trim()) {
      parts.push("Remarks");
    }
    parts.push("Job files");
    return parts.join(" · ");
  }, [detail]);

  const itemSpecificationsPreview = useMemo(() => {
    const parts: string[] = [];
    if (progressTotalCount > 0) {
      parts.push(
        `${progressTotalCount} ${progressTotalCount === 1 ? "item" : "items"}`
      );
    }
    if (activeItemFieldKeys.length > 0) {
      parts.push(
        `${workListFieldKeys.length} of ${activeItemFieldKeys.length} columns in work list`
      );
    }
    if (parts.length === 0) return "No extra fields for this task";
    return parts.join(" · ");
  }, [
    activeItemFieldKeys.length,
    progressTotalCount,
    workListFieldKeys.length,
  ]);

  const workProgressPercent =
    triggerTotalCount > 0
      ? Math.round((triggerDoneCount / triggerTotalCount) * 100)
      : 0;

  const workRemainingCount = Math.max(0, triggerTotalCount - triggerDoneCount);

  const workProgressUnitLabel = hasCuttingPlan ? "cuts" : "items";

  const workZoneHelperText = hasCuttingPlan
    ? "Mark each cut as you finish"
    : "Mark each item as you finish";

  const issuesSection =
    detail != null ? (
      <KioskStepIssuesSection
        jobId={detail.jobId}
        stepId={detail.stepId}
        openIssueCount={detail.openIssueCount}
        reporterUserId={sessionWorkerUserId}
        reporterReady={sessionWorkerUserId != null && !workersLoading}
        items={detail.items ?? []}
        fieldsSchema={detail.fieldsSchema}
        onIssuesChanged={() => void loadRef.current()}
      />
    ) : null;

  const hasOpenIssues = (detail?.openIssueCount ?? 0) > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <Link
          href="/kiosk"
          className="inline-flex w-fit min-h-12 items-center gap-2 text-lg font-semibold text-slate-800 hover:text-slate-950 md:min-h-14 md:text-xl"
        >
          <ArrowLeft className="size-6 shrink-0 md:size-7" aria-hidden />
          Back to tasks
        </Link>
      </div>

      {invalidId ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-5 py-8 text-center md:px-8">
          <p className="text-lg text-amber-950 md:text-xl">
            This link is not valid. Open a task from the list.
          </p>
          <Link
            href="/kiosk"
            className={`${kioskPrimaryButtonClassName} mt-6 min-h-14 px-8 text-lg`}
          >
            Back to tasks
          </Link>
        </div>
      ) : null}

      {authSetup && !invalidId ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
          <AlertCircle
            className="size-14 text-amber-600 md:size-16"
            strokeWidth={1.75}
            aria-hidden
          />
          <p className="max-w-md text-lg text-slate-700 md:text-xl">
            Sign-in failed or the kiosk is not set up. Open setup and enter your
            device code and access token again.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/kiosk/setup"
              className={`${kioskPrimaryButtonClassName} min-h-14 px-8 text-lg`}
            >
              Open kiosk setup
            </Link>
            <Link
              href="/kiosk"
              className="inline-flex min-h-14 items-center justify-center rounded-lg border border-slate-300 bg-white px-8 text-lg font-semibold text-slate-800 hover:bg-slate-50"
            >
              Back to tasks
            </Link>
          </div>
        </div>
      ) : null}

      {notFound && !invalidId && !authSetup ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <ClipboardList
            className="size-16 text-slate-400 md:size-20"
            strokeWidth={1.5}
            aria-hidden
          />
          <p className="max-w-lg text-xl font-medium text-slate-800 md:text-2xl">
            Task not available
          </p>
          <p className="max-w-md text-lg text-slate-600 md:text-xl">
            This task may have moved to another station or is already finished.
            Return to the list and pick a task from there.
          </p>
          <Link
            href="/kiosk"
            className={`${kioskPrimaryButtonClassName} min-h-14 min-w-[12rem] px-8 text-lg md:min-h-16 md:text-xl`}
          >
            Back to tasks
          </Link>
        </div>
      ) : null}

      {error && !invalidId && !authSetup && !notFound ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-red-200 bg-red-50/80 px-6 py-10 text-center">
          <AlertCircle
            className="size-12 text-red-700 md:size-14"
            aria-hidden
          />
          <p className="max-w-lg text-lg text-red-900 md:text-xl">{error}</p>
          <KioskRefreshIconButton
            onClick={() => void load()}
            label="Try again"
          />
          <Link
            href="/kiosk"
            className="text-lg font-medium text-slate-700 underline decoration-slate-400 underline-offset-4 hover:text-slate-900"
          >
            Back to tasks
          </Link>
        </div>
      ) : null}

      {loading && !invalidId && !authSetup ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
          <RefreshCw
            className="size-14 animate-spin text-slate-500 md:size-16"
            aria-hidden
          />
          <p className="text-lg text-slate-600 md:text-xl">Loading…</p>
        </div>
      ) : null}

      {detail && !loading && !invalidId && !authSetup && !notFound ? (
        <div className="flex flex-col gap-6">
          {stepConflict ? (
            <KioskStepConflictNotice
              title={stepConflict.title}
              body={stepConflict.body}
              onDismiss={() => setStepConflict(null)}
            />
          ) : null}
          {showWsBlockingBanner ? (
            <KioskStepBlockingBanner
              title={blocking.title}
              body={blocking.body}
            />
          ) : null}
          <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 py-5 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:py-6">
            <div className="flex flex-wrap items-center gap-3 px-2 md:gap-5 md:px-3">
              <span
                className={`inline-flex items-center rounded-md bg-slate-50 px-3.5 py-2 text-sm md:text-base ${priorityDisplay?.className ?? "text-slate-700"}`}
              >
                {priorityDisplay?.label ?? "—"}
              </span>
              <span className="text-xl font-semibold text-slate-900 md:text-2xl">
                {detail.jobNo}
              </span>
              <KioskJobStatusBadge status={detail.jobStatus} />
              <KioskStepStatusBadge status={detail.stepStatus} />
              <KioskOpenIssueBadge
                count={detail.openIssueCount}
                onClick={scrollToIssues}
              />

              <div className="ml-auto flex flex-wrap items-center justify-end gap-3 md:gap-4">
                {canStartStep ? (
                  <p className="max-w-[min(100%,18rem)] truncate text-base text-slate-700 md:max-w-[22rem] md:text-lg">
                    <span className="font-medium text-slate-600">
                      Active worker:
                    </span>{" "}
                    <span className="font-semibold text-slate-900">
                      {workersLoading ? "Loading…" : activeWorkerDisplayName}
                    </span>
                  </p>
                ) : null}
                {canCompleteStep ? (
                  <button
                    type="button"
                    onClick={() => void runStepAction("complete")}
                    disabled={
                      isSubmittingAction || workerUserIdForComplete == null
                    }
                    className="inline-flex min-h-14 min-w-[9.5rem] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 md:min-h-16 md:text-lg"
                  >
                    <Check className="size-5 shrink-0 text-slate-500" aria-hidden />
                    Complete
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <header className="flex flex-col gap-2">
            <p className="text-xl text-slate-800 md:text-2xl">{detail.stepName}</p>
            {detail.sectionName?.trim() ? (
              <p className="text-base text-slate-600 md:text-lg">
                {detail.sectionName.trim()}
              </p>
            ) : null}
            {actionError ? (
              <p className="text-sm text-red-700 md:text-base">{actionError}</p>
            ) : null}
            {actionSuccess ? (
              <p className="text-sm text-emerald-700 md:text-base">{actionSuccess}</p>
            ) : null}
          </header>

          {hasOpenIssues ? issuesSection : null}

          {showSpecDiffUi && specDiff ? (
            <KioskSpecDiffBanner
              specDiff={specDiff}
              incremental={specDiffIncremental}
              onAcknowledge={handleSpecDiffAcknowledge}
              onReviewChanges={handleReviewSpecDiffChanges}
            />
          ) : null}

          {cuttingPlanMaybeStale ? (
            <KioskCuttingPlanStaleBanner
              onDismiss={() => setCuttingPlanMaybeStale(false)}
            />
          ) : null}

          <section
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
            aria-labelledby="kiosk-work-zone-heading"
          >
            <h2
              id="kiosk-work-zone-heading"
              className="text-lg font-semibold text-slate-900 md:text-xl"
            >
              Work
            </h2>

            {triggerTotalCount > 0 ? (
              <div className="mt-4 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-base font-medium text-slate-800 md:text-lg">
                    {workRemainingCount > 0
                      ? `${workRemainingCount} ${workProgressUnitLabel} remaining`
                      : `All ${workProgressUnitLabel} done`}
                  </p>
                  <p className="text-sm font-semibold tabular-nums text-slate-600 md:text-base">
                    {triggerDoneCount}/{triggerTotalCount}
                  </p>
                </div>
                <div
                  className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-valuenow={triggerDoneCount}
                  aria-valuemin={0}
                  aria-valuemax={triggerTotalCount}
                  aria-label={`${triggerDoneCount} of ${triggerTotalCount} ${workProgressUnitLabel} completed`}
                >
                  <div
                    className={kioskPrimaryProgressClassName}
                    style={{ width: `${workProgressPercent}%` }}
                  />
                </div>
              </div>
            ) : null}

            {canStartStep || canCompleteStep ? (
              <div className={triggerTotalCount > 0 ? "mt-5" : "mt-4"}>
                {canStartStep ? (
                  <button
                    type="button"
                    onClick={() => void runStepAction("start")}
                    disabled={
                      isSubmittingAction || sessionWorkerUserId == null
                    }
                    className={`${kioskPrimaryButtonClassName} min-h-14 w-full gap-2 px-6 text-lg shadow-sm md:min-h-16 md:text-xl`}
                  >
                    <Play className="size-5 shrink-0" aria-hidden />
                    Start work
                    <ChevronRight className="size-5 shrink-0" aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openWorkList()}
                    className={`${kioskPrimaryButtonClassName} min-h-14 w-full gap-2 px-6 text-lg shadow-sm md:min-h-16 md:text-xl`}
                  >
                    Continue work
                    <ChevronRight className="size-5 shrink-0" aria-hidden />
                  </button>
                )}
                <p className="mt-2 text-center text-sm text-slate-600 md:text-base">
                  {workZoneHelperText}
                </p>
              </div>
            ) : null}
          </section>

          <section
            id="kiosk-item-specifications"
            className="scroll-mt-28 rounded-lg border border-slate-200 bg-slate-50/80 md:scroll-mt-32"
            aria-labelledby="kiosk-item-specifications-heading"
          >
            <button
              type="button"
              onClick={() => setItemSpecificationsOpen((open) => !open)}
              className="flex w-full min-h-12 items-center justify-between gap-3 px-4 py-3 text-left md:min-h-14 md:px-5"
              aria-expanded={itemSpecificationsOpen}
            >
              <div className="min-w-0">
                <span
                  id="kiosk-item-specifications-heading"
                  className="text-base font-semibold text-slate-800 md:text-lg"
                >
                  Item specifications
                </span>
                {!itemSpecificationsOpen ? (
                  <p className="mt-0.5 truncate text-sm text-slate-600 md:text-base">
                    {itemSpecificationsPreview}
                  </p>
                ) : null}
              </div>
              <ChevronDown
                className={`size-5 shrink-0 text-slate-500 transition-transform md:size-6 ${
                  itemSpecificationsOpen ? "rotate-180" : ""
                }`}
                aria-hidden
              />
            </button>

            {itemSpecificationsOpen ? (
              <div className="border-t border-slate-200 px-4 pb-5 pt-4 md:px-5">
            {itemSections.length === 0 || !activeItemSection ? (
              <p className="text-lg text-slate-600 md:text-xl">
                No extra fields for this task.
              </p>
            ) : (
              <div className="space-y-4">
                {itemSections.length > 1 ? (
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sections">
                    {itemSections.map((section) => {
                      const selected = section.sectionId === activeItemSection.sectionId;
                      const sectionName = kioskSectionLabel(section.sectionName);
                      return (
                        <button
                          key={section.sectionId}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setItemSectionTabId(section.sectionId)}
                          className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                            selected
                              ? kioskSelectedChipClassName
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {sectionName}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <KioskItemSpecWithVersions
                  sectionId={activeItemSection.sectionId}
                  sectionName={activeItemSection.sectionName}
                  resetToCurrentToken={specDiffFocusToken}
                  liveTable={
                <div className="rounded-lg border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-600">
                        {kioskSectionLabel(activeItemSection.sectionName)}
                      </p>
                      {activeItemFieldKeys.length > 0 ? (
                        <p className="mt-0.5 text-xs text-slate-500">
                          Work list columns: {workListFieldKeys.length} of{" "}
                          {activeItemFieldKeys.length} (check headers to include)
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => selectAllWorkListColumns(detail.templateId)}
                      className="shrink-0 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      disabled={
                        (excludedWorkListColumnsByTemplate[detail.templateId] ?? [])
                          .length === 0
                      }
                    >
                      Select all
                    </button>
                  </div>
                  <div className="max-h-[min(65vh,800px)] overflow-auto">
                  <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th
                          className={`border-b border-r border-slate-200 px-3 py-2 font-semibold text-slate-700 ${kioskItemTableSticky.rowIndexHeader}`}
                        >
                          #
                        </th>
                        {activeItemFieldKeys.map((key) => {
                          const includedInWorkList = workListFieldKeys.includes(key);
                          const label = getFieldLabelForWorkList(
                            key,
                            activeFieldSchemaByKey
                          );
                          return (
                            <th
                              key={key}
                              className={`border-b border-r border-slate-200 px-3 py-2 font-semibold text-slate-700 last:border-r-0 ${kioskItemTableSticky.headerCell}`}
                            >
                              <label className="flex cursor-pointer items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={includedInWorkList}
                                  onChange={() =>
                                    toggleWorkListColumn(detail.templateId, key)
                                  }
                                  className="size-4 shrink-0 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                                  aria-label={`Include ${label} in work list`}
                                />
                                <span className="truncate">{label}</span>
                              </label>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {activeItemSection.items.map((item, index) => {
                        const itemChange = specDiffByItemId.get(item.itemId);
                        const highlightRow =
                          showSpecDiffRowHighlight && itemChange != null;
                        const focusPulse =
                          specDiffFocusItemId != null &&
                          specDiffFocusItemId === item.itemId;
                        const rowIndexClass = highlightRow
                          ? "sticky left-0 z-10 bg-orange-100 text-orange-950 shadow-[inset_-1px_0_0_0_rgb(226_232_240)]"
                          : `text-slate-700 ${kioskItemTableSticky.rowIndexCell}`;
                        const dataCellClass = highlightRow
                          ? "bg-orange-100 text-orange-950"
                          : "text-slate-900";
                        return (
                          <tr
                            key={`${item.itemId}-${index}`}
                            id={`kiosk-spec-item-${item.itemId}`}
                            className={`scroll-mt-28 md:scroll-mt-32 ${
                              focusPulse
                                ? "ring-2 ring-inset ring-orange-500"
                                : ""
                            }`}
                          >
                            <td
                              className={`border-b border-r border-slate-200 px-3 py-2 ${rowIndexClass}`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="tabular-nums">{index + 1}</span>
                                {item.hasOpenIssue ? (
                                  <button
                                    type="button"
                                    onClick={scrollToIssues}
                                    className="inline-flex shrink-0 rounded p-0.5 text-red-600 hover:bg-red-50 hover:text-red-700"
                                    title={`Open issue for Item ${index + 1}`}
                                    aria-label={`Open issue for Item ${index + 1}`}
                                  >
                                    <Flag
                                      className="size-4 fill-red-500"
                                      aria-hidden
                                    />
                                  </button>
                                ) : null}
                                {itemChange?.changeType === "ADDED" ? (
                                  <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-orange-800">
                                    Added
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            {activeItemFieldKeys.map((key) => {
                              const fieldChange = findSpecDiffFieldChange(
                                itemChange,
                                key
                              );
                              return (
                                <td
                                  key={key}
                                  className={`border-b border-r border-slate-200 px-3 py-2 last:border-r-0 ${dataCellClass}`}
                                >
                                  {fieldChange ? (
                                    <div className="space-y-0.5">
                                      <span
                                        className={
                                          highlightRow ? "font-medium" : undefined
                                        }
                                      >
                                        {formatItemDataValue(fieldChange.newValue)}
                                      </span>
                                      <span
                                        className={`block text-xs ${
                                          highlightRow
                                            ? "text-orange-800"
                                            : "text-slate-500"
                                        }`}
                                      >
                                        {formatSpecDiffFieldInline(fieldChange)}
                                      </span>
                                    </div>
                                  ) : (
                                    formatItemDataValue(
                                      getItemCellValueForWorkList(item, key)
                                    )
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                      {activeItemSection.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={Math.max(1, 1 + activeItemFieldKeys.length)}
                            className="px-3 py-3 text-slate-500"
                          >
                            No items.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                  </div>
                </div>
                  }
                />
              </div>
            )}
              </div>
            ) : null}
          </section>

          <KioskWorkListModal
            open={workListOpen}
            onClose={closeWorkList}
            stepId={detail.stepId}
            jobId={detail.jobId}
            hasCuttingPlan={hasCuttingPlan}
            cuttingPlan={hasCuttingPlan ? cuttingPlan : null}
            sectionItems={detail.items ?? []}
            completedCutKeys={completedCutKeys}
            cutProgressDoneCount={cutProgressDoneCount}
            cutProgressTotalCount={cutProgressTotalCount}
            onToggleCutDone={toggleCutDone}
            itemSection={itemWorkListSection}
            visibleFieldKeys={workListFieldKeys}
            fieldsSchema={activeItemSection?.fieldsSchema}
            completedItemIds={completedItemIds}
            itemProgressDoneCount={progressDoneCount}
            itemProgressTotalCount={progressTotalCount}
            onToggleItemDone={toggleItemDone}
            actionError={actionError}
          />

          <div className="flex flex-col gap-3">
            {hasCuttingPlan && cuttingPlanFetchSettled ? (
              <KioskCuttingMapEntry
                sectionId={detail.sectionId}
                sectionName={detail.sectionName}
                sectionItems={detail.items ?? []}
              />
            ) : null}

            <section
              className="rounded-lg border border-slate-200 bg-slate-50/80"
              aria-labelledby="kiosk-step-summary-heading"
            >
              <button
                type="button"
                onClick={() => setSummaryOpen((open) => !open)}
                className="flex w-full min-h-12 items-center justify-between gap-3 px-4 py-3 text-left md:min-h-14 md:px-5"
                aria-expanded={summaryOpen}
              >
                <div className="min-w-0">
                  <span
                    id="kiosk-step-summary-heading"
                    className="text-base font-semibold text-slate-800 md:text-lg"
                  >
                    Job details
                  </span>
                  {!summaryOpen ? (
                    <p className="mt-0.5 truncate text-sm text-slate-600 md:text-base">
                      {summaryPreview}
                    </p>
                  ) : null}
                </div>
                <ChevronDown
                  className={`size-5 shrink-0 text-slate-500 transition-transform md:size-6 ${
                    summaryOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden
                />
              </button>

              {summaryOpen ? (
                <div className="border-t border-slate-200 px-4 pb-5 pt-4 md:px-5">
                  <dl className="grid gap-4 text-base md:grid-cols-2 md:gap-x-6 md:text-lg">
                    <div>
                      <dt className="font-medium text-slate-500">Order number</dt>
                      <dd className="mt-1 text-slate-900">
                        {formatDash(detail.orderNo)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Started</dt>
                      <dd className="mt-1 text-slate-900">
                        {formatDateTime(detail.startedAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Completed</dt>
                      <dd className="mt-1 text-slate-900">
                        {formatDateTime(detail.completedAt)}
                      </dd>
                    </div>
                    <div className="md:col-span-2">
                      <dt className="font-medium text-slate-500">Remarks</dt>
                      <dd className="mt-1 whitespace-pre-wrap text-slate-900">
                        {formatDash(detail.remarks)}
                      </dd>
                    </div>
                  </dl>

                  <KioskStepJobFilesSection key={detail.jobId} jobId={detail.jobId} />
                </div>
              ) : null}
            </section>
          </div>

          {!hasOpenIssues ? issuesSection : null}

        </div>
      ) : null}
    </div>
  );
}
