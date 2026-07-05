// =============================================================================
// Kiosk job bay assignments — re-exports shared bay assignment types
// =============================================================================

import type { OffsetPageResponse } from "@/types/api";
import type {
  BayAssignment,
  BayAssignmentByBaySearchResponse,
  BayAssignmentCreateRequest,
  BayAssignmentJobBundle,
  BayAssignmentKioskPatchRequest,
  BayAssignmentMutationResponse,
  BayAssignmentType,
} from "@/types/bayAssignment";

export type {
  BayAssignment,
  BayAssignmentByBaySearchResponse,
  BayAssignmentCreateRequest,
  BayAssignmentJobBundle,
  BayAssignmentKioskPatchRequest,
  BayAssignmentMutationResponse,
  BayAssignmentType,
};

/** @deprecated Use BayAssignmentType */
export type JobBayAssignmentProductType = BayAssignmentType;

/** @deprecated Use BayAssignmentMutationResponse */
export type JobBayAssignmentMutationResponse = BayAssignmentMutationResponse;

/** @deprecated Use BayAssignment */
export type JobBayAssignmentSliceResponse = BayAssignment;

/** @deprecated Use BayAssignmentJobBundle */
export type JobBayAssignmentJobBundleResponse = BayAssignmentJobBundle;

export type JobBayAssignmentJobsPageResponse =
  OffsetPageResponse<BayAssignmentJobBundle>;

/** @deprecated Use BayAssignmentCreateRequest */
export type JobBayAssignmentCreateRequest = BayAssignmentCreateRequest;

/** @deprecated Use BayAssignmentKioskPatchRequest */
export type JobBayAssignmentPatchRequest = BayAssignmentKioskPatchRequest;

/** @deprecated Use BayAssignmentByBaySearchResponse */
export type JobBayAssignmentByBaySearchResponse =
  BayAssignmentByBaySearchResponse;
