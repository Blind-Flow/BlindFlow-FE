// =============================================================================
// Kiosk job bay assignments — /kiosk/job-bay-assignments (backend DTO aligned)
// =============================================================================

import type { OffsetPageResponse } from "@/types/api";

/** Stored uppercase values from backend */
export type JobBayAssignmentProductType =
  | "BLINDS"
  | "VERTICAL"
  | "TRACK"
  | "LUXX";

/** POST success, PATCH success, GET .../search/by-bay items[] row */
export interface JobBayAssignmentMutationResponse {
  assignmentId: number;
  jobId: number;
  jobNo: string;
  jobStatus: string;
  ea: number;
  type: JobBayAssignmentProductType;
  bayNumber: number;
  note: string | null;
  createdAt: string;
  createdBy: number;
  updatedAt: string;
  updatedBy: number;
}

/** Job bundle assignments[] row */
export interface JobBayAssignmentSliceResponse {
  assignmentId: number;
  ea: number;
  type: JobBayAssignmentProductType;
  bayNumber: number;
  note: string | null;
  updatedAt: string;
  updatedBy: number;
}

/** GET .../jobs content[], GET .../search/by-job-no result */
export interface JobBayAssignmentJobBundleResponse {
  jobId: number;
  jobNo: string;
  jobStatus: string;
  assignments: JobBayAssignmentSliceResponse[];
}

export type JobBayAssignmentJobsPageResponse =
  OffsetPageResponse<JobBayAssignmentJobBundleResponse>;

/** POST /kiosk/job-bay-assignments */
export interface JobBayAssignmentCreateRequest {
  jobId: number;
  ea: number;
  type: JobBayAssignmentProductType;
  bayNumber: number;
  note?: string;
  workerUserId: number;
}

/** PATCH /kiosk/job-bay-assignments/{assignmentId} — workerUserId required; at least one other field server-side */
export interface JobBayAssignmentPatchRequest {
  workerUserId: number;
  ea?: number;
  type?: JobBayAssignmentProductType;
  bayNumber?: number;
  /** Omit to leave unchanged; send "" to clear note */
  note?: string;
}

/** GET .../search/by-bay success body.result */
export interface JobBayAssignmentByBaySearchResponse {
  bayNumber: number;
  items: JobBayAssignmentMutationResponse[];
}
