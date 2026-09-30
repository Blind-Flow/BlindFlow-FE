// =============================================================================
// Kiosk assigned steps — GET /kiosk/steps, GET /kiosk/steps/{stepId}
// =============================================================================

import type { JobSectionStepStatusValue } from "@/constants/jobSectionStepOffice";
import type { ItemDetailDto } from "@/types/job";

/** Same strings as server `StepDetailDto.status` / `JOB_SECTION_STEP_STATUS`. */
export type KioskStepStatusCode = JobSectionStepStatusValue;

/** Row in GET /kiosk/steps result.content */
export interface KioskStepListItem {
  stepId: number;
  jobId: number;
  jobNo: string;
  /** Job.status (ex: HOLD, IN_PROGRESS, ...). */
  jobStatus: string;
  stepName: string;
  stepStatus: string;
  priority: number | null;
  /** Job client display name; optional until kiosk list API includes it. */
  clientName?: string | null;
  updatedAt: string | null;
  /** OPEN + IN_PROGRESS issues for this step + job-wide (device WS). */
  openIssueCount: number;
  /** Optimistic lock version — pass back in start/complete requests. */
  version: number;
}

/**
 * GET /kiosk/steps result — custom page shape (no totalPages; page field name).
 */
export interface KioskStepsPageResult {
  content: KioskStepListItem[];
  page: number;
  size: number;
  totalElements: number;
}

/** GET /kiosk/workstations/{workstationId}/queue/search result item */
export interface KioskQueueSearchMatch {
  jobId: number;
  jobNo: string;
  priority: number | null;
  hit: string | null;
}

/** GET /kiosk/workstations/{workstationId}/queue/search result */
export interface KioskQueueSearchResult {
  matches: KioskQueueSearchMatch[];
}

/** POST /kiosk/workstations/{workstationId}/queue/jobs/filter result */
export type KioskQueueFilteredStepsResult = KioskStepListItem[];

export interface KioskStepOriginalFile {
  fileId: number;
  name: string;
  contentType: string;
  url: string;
}

export interface KioskFieldSchemaItem {
  name?: string | null;
  field_id?: string | null;
  label?: string | null;
  options?: {
    order?: number | null;
  } | null;
}

export interface KioskStepSection {
  sectionId: number;
  sectionName: string | null;
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  items: ItemDetailDto[];
}

/** GET /kiosk/steps/{stepId} result */
export interface KioskStepDetail {
  stepId: number;
  sectionId: number;
  /** JobSection.templateId — same template shares work-list column prefs on device */
  templateId: number;
  /** Template.isFabricCuttingTarget — raw template flag. Do not use for Kiosk cutting plan UI; use `cuttingPlanEnabled`. */
  isFabricCuttingTarget: boolean;
  /**
   * Server-decided: workstation.usesCuttingPlan && template.isFabricCuttingTarget.
   * true means fetch the cutting plan and show the Cut work mode instead of a plain item checklist.
   */
  cuttingPlanEnabled: boolean;
  /** Section display name when provided by kiosk step detail API */
  sectionName?: string | null;
  jobId: number;
  jobNo: string;
  orderNo: string | null;
  remarks: string | null;
  stepName: string;
  workstationId: number;
  stepStatus: string;
  jobStatus: string;
  priority: number | null;
  startedAt: string | null;
  completedAt: string | null;
  fieldsSchema: KioskFieldSchemaItem[] | null;
  /** Section items (itemId ascending); same shape as office job detail items */
  items: ItemDetailDto[];
  /** OPEN + IN_PROGRESS issues for this step + job-wide (device WS). */
  openIssueCount: number;
  /** Frozen at first IN_PROGRESS; null before start. */
  baselineSectionVersionId: number | null;
  currentSectionVersionId: number;
  baselineSectionVersionNumber: number | null;
  currentSectionVersionNumber: number;
  /** Optimistic lock version (JobSectionStep) — pass back in start/complete requests. */
  version: number;
}

// =============================================================================
// Kiosk step spec diff — GET /kiosk/steps/{stepId}/spec-diff
// =============================================================================

export type SectionVersionDiffChangeType = "MODIFIED" | "ADDED" | "REMOVED";

export interface SectionVersionDiffField {
  key: string;
  label: string;
  oldValue: string;
  newValue: string;
}

export interface SectionVersionDiffChange {
  changeType: SectionVersionDiffChangeType;
  itemId: number;
  itemOrdinal: number;
  fields: SectionVersionDiffField[];
}

export interface SectionVersionRef {
  sectionVersionId: number;
  versionNumber: number;
}

export interface SectionVersionDiffResponse {
  sectionId: number;
  fromVersion: SectionVersionRef | null;
  toVersion: SectionVersionRef;
  hasChanges: boolean;
  changes: SectionVersionDiffChange[];
}

// =============================================================================
// Kiosk step start/complete — POST /kiosk/steps/{stepId}/start|complete
// =============================================================================

/** POST /kiosk/steps/{stepId}/start request body */
export interface KioskStepStartRequest {
  workerUserId: number;
  /** Optimistic lock version — from KioskStepListItem/KioskStepDetail.version. Required. */
  version: number;
}

/** POST /kiosk/steps/{stepId}/complete request body */
export interface KioskStepCompleteRequest {
  workerUserId: number;
  /** Optimistic lock version — from KioskStepDetail.version. Required. */
  version: number;
}

// =============================================================================
// Kiosk item progress toggle — PUT|DELETE /kiosk/steps/{stepId}/items/{itemId}/progress
// =============================================================================

/** PUT|DELETE .../items/{itemId}/progress request body (same shape both methods) */
export interface KioskItemProgressRequest {
  workerUserId: number;
}

/** Common result shape returned by start/complete APIs. */
export interface KioskStepActionResult {
  stepId: number;
  sectionId: number;
  stepName: string;
  userId: number;
  workstationId: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  /** Legacy DTO fields; not rendered in kiosk UI */
  workerStartSig?: string | null;
  workerCompleteSig?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Optimistic lock version — updated snapshot after this action. */
  version: number;
}

// =============================================================================
// Kiosk workers — GET /kiosk/workers
// =============================================================================

export interface KioskWorker {
  userId: number;
  fullName: string;
  /** null = not clocked in; same ID space as GET /kiosk/me workstationId */
  clockedInWorkstationId: number | null;
}

export interface KioskWorkerClockResult {
  workerUserId: number;
  clockedInWorkstationId: number | null;
}
