// =============================================================================
// Office job bay assignments (read-only) — /office/job-bay-assignments
// =============================================================================

import { officeFetcher } from "./office";
import type {
  JobBayAssignmentByBaySearchResponse,
  JobBayAssignmentJobBundleResponse,
  JobBayAssignmentJobsPageResponse,
} from "@/types/kioskJobBayAssignment";

const BASE = "/office/job-bay-assignments";

export interface GetOfficeJobBayAssignmentJobsParams {
  jobNoPrefix?: string;
  jobNo?: string;
  statuses?: string[];
  /** default 0 */
  page?: number;
  /** default 50; server clamps 1–200 */
  size?: number;
}

function buildJobsQuery(params?: GetOfficeJobBayAssignmentJobsParams): string {
  const q = new URLSearchParams();
  if (params?.jobNoPrefix != null && params.jobNoPrefix !== "") {
    q.set("jobNoPrefix", params.jobNoPrefix);
  }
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
): Promise<JobBayAssignmentJobsPageResponse> {
  return officeFetcher<JobBayAssignmentJobsPageResponse>(
    `${BASE}/jobs${buildJobsQuery(params)}`,
    { method: "GET" }
  );
}

/** GET /office/job-bay-assignments/search/by-bay */
export function searchOfficeJobBayAssignmentsByBay(
  params: SearchOfficeJobBayAssignmentsByBayParams
): Promise<JobBayAssignmentByBaySearchResponse> {
  return officeFetcher<JobBayAssignmentByBaySearchResponse>(
    `${BASE}/search/by-bay${buildSearchByBayQuery(params)}`,
    { method: "GET" }
  );
}

export type {
  JobBayAssignmentJobBundleResponse,
  JobBayAssignmentJobsPageResponse,
  JobBayAssignmentByBaySearchResponse,
};
