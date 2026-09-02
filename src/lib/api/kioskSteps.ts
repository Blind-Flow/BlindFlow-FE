// =============================================================================
// Kiosk assigned steps — GET /kiosk/steps, GET /kiosk/steps/{stepId}
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type {
  KioskItemProgressRequest,
  KioskStepActionResult,
  KioskStepCompleteRequest,
  KioskQueueFilteredStepsResult,
  KioskQueueSearchResult,
  KioskStepDetail,
  KioskStepStartRequest,
  KioskStepsPageResult,
  SectionVersionDiffResponse,
} from "@/types/kioskSteps";
import type {
  SectionVersionListResponse,
  SectionVersionSnapshotResponse,
} from "@/types/sectionVersion";

export { getKioskWorkers } from "./kioskWorkers";

const BASE = "/kiosk/steps";
const KIOSK_WORKSTATIONS_BASE = "/kiosk/workstations";

export interface GetKioskStepsParams {
  /** 0-based; default 0 */
  page?: number;
  /** default 20; server clamps to 1–100 */
  size?: number;
}

export interface SearchKioskQueueCandidatesParams {
  workstationId: number;
  q?: string;
  limit?: number;
}

export interface FilterKioskQueueJobsParams {
  workstationId: number;
  jobIds: number[];
}

function buildQuery(params: GetKioskStepsParams): string {
  const page = params.page ?? 0;
  const size = params.size ?? 20;
  const q = new URLSearchParams();
  q.set("page", String(page));
  q.set("size", String(size));
  return `?${q.toString()}`;
}

/** GET /kiosk/steps */
export function getKioskSteps(
  params: GetKioskStepsParams = {}
): Promise<KioskStepsPageResult> {
  return kioskFetcher<KioskStepsPageResult>(`${BASE}${buildQuery(params)}`, {
    method: "GET",
  });
}

/** GET /kiosk/steps/{stepId}/spec-diff */
export function getKioskStepSpecDiff(
  stepId: number
): Promise<SectionVersionDiffResponse> {
  return kioskFetcher<SectionVersionDiffResponse>(
    `${BASE}/${stepId}/spec-diff`,
    { method: "GET" }
  );
}

export interface GetKioskSectionVersionDiffParams {
  sectionId: number;
  fromVersionId: number;
  toVersionId?: number;
  itemIds?: number[];
}

const kioskSectionVersionsBase = (sectionId: number) =>
  `/kiosk/sections/${sectionId}/versions`;

/** GET /kiosk/sections/{sectionId}/versions */
export function getKioskSectionVersions(
  sectionId: number
): Promise<SectionVersionListResponse> {
  return kioskFetcher<SectionVersionListResponse>(
    kioskSectionVersionsBase(sectionId),
    { method: "GET" }
  );
}

/**
 * GET /kiosk/sections/{sectionId}/versions/{versionId}
 * Path `{versionId}` = `sectionVersionId`.
 */
export function getKioskSectionVersionSnapshot(
  sectionId: number,
  versionId: number
): Promise<SectionVersionSnapshotResponse> {
  return kioskFetcher<SectionVersionSnapshotResponse>(
    `${kioskSectionVersionsBase(sectionId)}/${versionId}`,
    { method: "GET" }
  );
}

/** GET /kiosk/sections/{sectionId}/versions/diff */
export function getKioskSectionVersionDiff({
  sectionId,
  fromVersionId,
  toVersionId,
  itemIds,
}: GetKioskSectionVersionDiffParams): Promise<SectionVersionDiffResponse> {
  const query = new URLSearchParams();
  query.set("fromVersionId", String(fromVersionId));
  if (toVersionId != null) {
    query.set("toVersionId", String(toVersionId));
  }
  if (itemIds != null && itemIds.length > 0) {
    query.set("itemIds", itemIds.join(","));
  }
  return kioskFetcher<SectionVersionDiffResponse>(
    `${kioskSectionVersionsBase(sectionId)}/diff?${query.toString()}`,
    { method: "GET" }
  );
}

/** GET /kiosk/steps/{stepId} */
export function getKioskStepDetail(stepId: number): Promise<KioskStepDetail> {
  return kioskFetcher<KioskStepDetail>(`${BASE}/${stepId}`, {
    method: "GET",
  });
}

/** GET /kiosk/workstations/{workstationId}/queue/search */
export function searchKioskQueueCandidates({
  workstationId,
  q,
  limit,
}: SearchKioskQueueCandidatesParams): Promise<KioskQueueSearchResult> {
  const query = new URLSearchParams();
  if (q != null) query.set("q", q);
  if (limit != null) query.set("limit", String(limit));
  const suffix = query.size > 0 ? `?${query.toString()}` : "";

  return kioskFetcher<KioskQueueSearchResult>(
    `${KIOSK_WORKSTATIONS_BASE}/${workstationId}/queue/search${suffix}`,
    {
      method: "GET",
    }
  );
}

/** POST /kiosk/workstations/{workstationId}/queue/jobs/filter */
export function filterKioskQueueJobs({
  workstationId,
  jobIds,
}: FilterKioskQueueJobsParams): Promise<KioskQueueFilteredStepsResult> {
  return kioskFetcher<KioskQueueFilteredStepsResult>(
    `${KIOSK_WORKSTATIONS_BASE}/${workstationId}/queue/jobs/filter`,
    {
      method: "POST",
      body: JSON.stringify({ jobIds }),
    }
  );
}

/** POST /kiosk/steps/{stepId}/start — body: `{ workerUserId }` only */
export function postKioskStepStart(
  stepId: number,
  body: KioskStepStartRequest
): Promise<KioskStepActionResult> {
  return kioskFetcher<KioskStepActionResult>(`${BASE}/${stepId}/start`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** POST /kiosk/steps/{stepId}/complete — body: `{ workerUserId }` only */
export function postKioskStepComplete(
  stepId: number,
  body: KioskStepCompleteRequest
): Promise<KioskStepActionResult> {
  return kioskFetcher<KioskStepActionResult>(`${BASE}/${stepId}/complete`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const itemProgressPath = (stepId: number, itemId: number) =>
  `${BASE}/${stepId}/items/${itemId}/progress`;

/** PUT /kiosk/steps/{stepId}/items/{itemId}/progress — mark item done. body: `{ workerUserId }` only */
export function putKioskItemProgress(
  stepId: number,
  itemId: number,
  body: KioskItemProgressRequest
): Promise<void> {
  return kioskFetcher<void>(itemProgressPath(stepId, itemId), {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

/** DELETE /kiosk/steps/{stepId}/items/{itemId}/progress — undo item done. body: `{ workerUserId }` only */
export function deleteKioskItemProgress(
  stepId: number,
  itemId: number,
  body: KioskItemProgressRequest
): Promise<void> {
  return kioskFetcher<void>(itemProgressPath(stepId, itemId), {
    method: "DELETE",
    body: JSON.stringify(body),
  });
}
