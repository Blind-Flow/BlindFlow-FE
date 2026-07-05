// =============================================================================
// Office job bay assignments — /office/job-bay-assignments
// =============================================================================

import { officeFetcher } from "./office";
import type {
  BayAssignmentByBaySearchResponse,
  BayAssignmentJobBundle,
  BayAssignmentMutationResponse,
  BayAssignmentOfficePatchRequest,
} from "@/types/bayAssignment";
import type { OffsetPageResponse } from "@/types/api";

const BASE = "/office/job-bay-assignments";

export interface GetOfficeJobBayAssignmentJobsParams {
  jobNo?: string;
  statuses?: string[];
  /** default 0 */
  page?: number;
  /** default 50; server clamps 1–200 */
  size?: number;
}

function buildJobsQuery(params?: GetOfficeJobBayAssignmentJobsParams): string {
  const q = new URLSearchParams();
  if (params?.jobNo != null && params.jobNo !== "") {
    q.set("jobNo", params.jobNo);
  }
  if (params?.statuses?.length) {
    params.statuses.forEach((s) => q.append("statuses", s));
  }
  const page = params?.page ?? 0;
  const size = params?.size ?? 50;
  q.set("page", String(page));
  q.set("size", String(size));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export interface SearchOfficeJobBayAssignmentsByBayParams {
  bayNumber: number;
}

function buildSearchByBayQuery(
  params: SearchOfficeJobBayAssignmentsByBayParams
): string {
  const q = new URLSearchParams();
  q.set("bayNumber", String(params.bayNumber));
  return `?${q.toString()}`;
}

/** GET /office/job-bay-assignments/jobs */
export function getOfficeJobBayAssignmentJobs(
  params?: GetOfficeJobBayAssignmentJobsParams
): Promise<OffsetPageResponse<BayAssignmentJobBundle>> {
  return officeFetcher<OffsetPageResponse<BayAssignmentJobBundle>>(
    `${BASE}/jobs${buildJobsQuery(params)}`,
    { method: "GET" }
  );
}

/** GET /office/job-bay-assignments/search/by-bay */
export function searchOfficeJobBayAssignmentsByBay(
  params: SearchOfficeJobBayAssignmentsByBayParams
): Promise<BayAssignmentByBaySearchResponse> {
  return officeFetcher<BayAssignmentByBaySearchResponse>(
    `${BASE}/search/by-bay${buildSearchByBayQuery(params)}`,
    { method: "GET" }
  );
}

/** PATCH /office/job-bay-assignments/{assignmentId} */
export function patchOfficeJobBayAssignment(
  assignmentId: number,
  body: BayAssignmentOfficePatchRequest
): Promise<BayAssignmentMutationResponse> {
  return officeFetcher<BayAssignmentMutationResponse>(
    `${BASE}/${assignmentId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export type {
  BayAssignmentJobBundle,
  BayAssignmentByBaySearchResponse,
};

/** @deprecated Use OffsetPageResponse<BayAssignmentJobBundle> */
export type JobBayAssignmentJobsPageResponse =
  OffsetPageResponse<BayAssignmentJobBundle>;

/** @deprecated Use BayAssignmentJobBundle */
export type JobBayAssignmentJobBundleResponse = BayAssignmentJobBundle;
