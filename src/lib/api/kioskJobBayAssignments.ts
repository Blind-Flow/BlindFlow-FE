// =============================================================================
// Kiosk job bay assignments — /kiosk/job-bay-assignments
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type {
  JobBayAssignmentByBaySearchResponse,
  JobBayAssignmentCreateRequest,
  JobBayAssignmentJobsPageResponse,
  JobBayAssignmentJobBundleResponse,
  JobBayAssignmentMutationResponse,
  JobBayAssignmentPatchRequest,
} from "@/types/kioskJobBayAssignment";

const BASE = "/kiosk/job-bay-assignments";

/** Omit undefined (keep null / empty string for PATCH note clearing). */
function kioskJsonBody(obj: object): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(obj).filter(([, value]) => value !== undefined)
    )
  );
}

export interface GetKioskJobBayAssignmentJobsParams {
  jobNo?: string;
  statuses?: string[];
  /** default 0 */
  page?: number;
  /** default 50; server clamps 1–200 */
  size?: number;
}

function buildJobsQuery(params?: GetKioskJobBayAssignmentJobsParams): string {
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

export interface SearchKioskJobBayAssignmentsByBayParams {
  bayNumber: number;
  /** default false */
  includeInactive?: boolean;
}

function buildSearchByBayQuery(
  params: SearchKioskJobBayAssignmentsByBayParams
): string {
  const q = new URLSearchParams();
  q.set("bayNumber", String(params.bayNumber));
  if (params.includeInactive === true) {
    q.set("includeInactive", "true");
  }
  return `?${q.toString()}`;
}

export interface SearchKioskJobBayAssignmentsByJobNoParams {
  jobNo: string;
  /** default false */
  includeInactive?: boolean;
}

function buildSearchByJobNoQuery(
  params: SearchKioskJobBayAssignmentsByJobNoParams
): string {
  const q = new URLSearchParams();
  q.set("jobNo", params.jobNo);
  if (params.includeInactive === true) {
    q.set("includeInactive", "true");
  }
  return `?${q.toString()}`;
}

/** POST /kiosk/job-bay-assignments */
export function postKioskJobBayAssignment(
  body: JobBayAssignmentCreateRequest
): Promise<JobBayAssignmentMutationResponse> {
  return kioskFetcher<JobBayAssignmentMutationResponse>(BASE, {
    method: "POST",
    body: kioskJsonBody(body),
  });
}

/** PATCH /kiosk/job-bay-assignments/{assignmentId} */
export function patchKioskJobBayAssignment(
  assignmentId: number,
  body: JobBayAssignmentPatchRequest
): Promise<JobBayAssignmentMutationResponse> {
  return kioskFetcher<JobBayAssignmentMutationResponse>(
    `${BASE}/${assignmentId}`,
    {
      method: "PATCH",
      body: kioskJsonBody(body),
    }
  );
}

/** DELETE /kiosk/job-bay-assignments/{assignmentId} */
export function deleteKioskJobBayAssignment(
  assignmentId: number,
  body: { workerUserId: number }
): Promise<void> {
  return kioskFetcher<void>(`${BASE}/${assignmentId}`, {
    method: "DELETE",
    body: kioskJsonBody(body),
  });
}

/** GET /kiosk/job-bay-assignments/jobs */
export function getKioskJobBayAssignmentJobs(
  params?: GetKioskJobBayAssignmentJobsParams
): Promise<JobBayAssignmentJobsPageResponse> {
  return kioskFetcher<JobBayAssignmentJobsPageResponse>(
    `${BASE}/jobs${buildJobsQuery(params)}`,
    { method: "GET" }
  );
}

/** GET /kiosk/job-bay-assignments/search/by-bay */
export function searchKioskJobBayAssignmentsByBay(
  params: SearchKioskJobBayAssignmentsByBayParams
): Promise<JobBayAssignmentByBaySearchResponse> {
  return kioskFetcher<JobBayAssignmentByBaySearchResponse>(
    `${BASE}/search/by-bay${buildSearchByBayQuery(params)}`,
    { method: "GET" }
  );
}

/** GET /kiosk/job-bay-assignments/search/by-job-no */
export function searchKioskJobBayAssignmentsByJobNo(
  params: SearchKioskJobBayAssignmentsByJobNoParams
): Promise<JobBayAssignmentJobBundleResponse> {
  return kioskFetcher<JobBayAssignmentJobBundleResponse>(
    `${BASE}/search/by-job-no${buildSearchByJobNoQuery(params)}`,
    { method: "GET" }
  );
}
