// =============================================================================
// Bay assignment — shared slice (Kiosk / Office / Job detail / Docket)
// =============================================================================

/** Stored uppercase values from backend */
export type BayAssignmentType = "ROLLER" | "CURTAIN" | "VERTICAL" | "LUXX";

/** assignments[] row — GET job detail, bay job bundles, docket, etc. */
export interface BayAssignment {
  assignmentId: number;
  ea: number;
  type: BayAssignmentType;
  bayNumber: number;
  note: string | null;
  updatedAt: string;
  updatedBy: number;
}

/** POST/PATCH success body */
export interface BayAssignmentMutationResponse {
  assignmentId: number;
  jobId: number;
  jobNo: string;
  jobStatus: string;
  ea: number;
  type: BayAssignmentType;
  bayNumber: number;
  note: string | null;
  createdAt: string;
  createdBy: number;
  updatedAt: string;
  updatedBy: number;
}

/** Job bundle assignments[] row (alias of BayAssignment) */
export type BayAssignmentSlice = BayAssignment;

/** GET .../jobs content[], GET .../search/by-job-no result */
export interface BayAssignmentJobBundle {
  jobId: number;
  jobNo: string;
  jobStatus: string;
  assignments: BayAssignment[];
}

/** POST /kiosk/job-bay-assignments */
export interface BayAssignmentCreateRequest {
  jobId: number;
  ea: number;
  type: BayAssignmentType;
  bayNumber: number;
  note?: string;
  workerUserId: number;
}

/** PATCH /kiosk/job-bay-assignments/{id} — workerUserId required */
export interface BayAssignmentKioskPatchRequest {
  workerUserId: number;
  ea?: number;
  type?: BayAssignmentType;
  bayNumber?: number;
  /** Omit to leave unchanged; send "" to clear note */
  note?: string;
}

/** PATCH /office/job-bay-assignments/{id} — at least one field */
export interface BayAssignmentOfficePatchRequest {
  ea?: number;
  type?: BayAssignmentType;
  bayNumber?: number;
  /** Omit to leave unchanged; send "" to clear note */
  note?: string;
}

/** GET .../search/by-bay success body.result */
export interface BayAssignmentByBaySearchResponse {
  bayNumber: number;
  items: BayAssignmentMutationResponse[];
}
