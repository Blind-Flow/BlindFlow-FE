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
  originalFiles: KioskStepOriginalFile[];
}
