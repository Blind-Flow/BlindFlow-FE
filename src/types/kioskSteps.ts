// =============================================================================
// Kiosk assigned steps — GET /kiosk/steps, GET /kiosk/steps/{stepId}
// =============================================================================

import type { JobSectionStepStatusValue } from "@/constants/jobSectionStepOffice";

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
  estimateDelivery: string | null;
  updatedAt: string | null;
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

export interface KioskSectionItem {
  itemId: number;
  itemData: Record<string, unknown> | null;
}

export interface KioskStepSection {
  sectionId: number;
  sectionName: string | null;
  fieldsSchema?: KioskFieldSchemaItem[] | null;
  items: KioskSectionItem[];
}

/** GET /kiosk/steps/{stepId} result */
export interface KioskStepDetail {
  stepId: number;
  itemId: number | null;
  sectionId: number;
  jobId: number;
  jobNo: string;
  jobStatus: string;
  orderNo: string | null;
  remarks: string | null;
  stepName: string;
  workstationId: number;
  stepStatus: string;
  priority: number | null;
  estimateDelivery: string | null;
  startedAt: string | null;
  completedAt: string | null;
  itemData: Record<string, unknown>;
  sections?: KioskStepSection[] | null;
  originalFiles?: KioskStepOriginalFile[];
}

// =============================================================================
// Kiosk step signature/start/complete — POST /kiosk/steps/{stepId}/*
// =============================================================================

/** POST /kiosk/steps/{stepId}/start request body */
export interface KioskStepStartRequest {
  workerUserId: number;
  signatureObjectKey: string;
}

/** POST /kiosk/steps/{stepId}/complete request body */
export interface KioskStepCompleteRequest {
  workerUserId: number;
  signatureObjectKey: string;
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
  workerStartSig: string | null;
  workerCompleteSig: string | null;
  createdAt: string;
  updatedAt: string;
}

/** POST /kiosk/steps/{stepId}/signatures/{phase}/presign request body */
export interface KioskSignaturePresignRequest {
  originalFilename: string;
  contentType: string;
}

/** POST /kiosk/steps/{stepId}/signatures/{phase}/presign result */
export interface KioskSignaturePresignResult {
  uploadUrl: string;
  objectKey: string;
  expiresAt: string;
}

/** POST /kiosk/steps/{stepId}/signatures/{phase}/presign-download result */
export interface KioskSignatureDownloadPresignResult {
  downloadUrl: string;
  expiresAt: string;
}

// =============================================================================
// Kiosk workers — GET /kiosk/workers
// =============================================================================

export interface KioskWorker {
  userId: number;
  fullName: string;
}
