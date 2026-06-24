// =============================================================================
// Client portal — /client/jobs/{jobId}/pickup-requests
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import { dedupeClientPickupBatchItems } from "@/lib/pickup/pickupBatchError";
import type {
  ClientJobPickupRequestsParams,
  ClientPickupBatchCreateBody,
  ClientPickupBatchCreateResponse,
  ClientPickupRequest,
  ClientPickupRequestCreateBody,
  ClientPickupRequestPatchBody,
} from "@/types/clientPickupRequest";

function pickupRequestsPath(jobId: number): string {
  return `/client/jobs/${encodeURIComponent(String(jobId))}/pickup-requests`;
}

function buildPickupRequestsQuery(params?: ClientJobPickupRequestsParams): string {
  if (params?.includeCancelled !== true) return "";
  const q = new URLSearchParams();
  q.set("includeCancelled", "true");
  return `?${q.toString()}`;
}

/** GET /client/jobs/{jobId}/pickup-requests — 생성 시각 내림차순(서버) */
export function getClientJobPickupRequests(
  jobId: number,
  params?: ClientJobPickupRequestsParams
): Promise<ClientPickupRequest[]> {
  const query = buildPickupRequestsQuery(params);
  return clientFetcher<ClientPickupRequest[]>(
    `${pickupRequestsPath(jobId)}${query}`
  );
}

/** POST /client/jobs/{jobId}/pickup-requests — 201 + JOB200 */
export function postClientJobPickupRequest(
  jobId: number,
  body: ClientPickupRequestCreateBody
): Promise<ClientPickupRequest> {
  return clientFetcher<ClientPickupRequest>(pickupRequestsPath(jobId), {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** PATCH /client/jobs/{jobId}/pickup-requests/{requestId} */
export function patchClientJobPickupRequest(
  jobId: number,
  requestId: number,
  body: ClientPickupRequestPatchBody
): Promise<ClientPickupRequest> {
  const path = `${pickupRequestsPath(jobId)}/${encodeURIComponent(String(requestId))}`;
  return clientFetcher<ClientPickupRequest>(path, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/** DELETE /client/jobs/{jobId}/pickup-requests/{requestId}?expectedVersion= */
export function deleteClientJobPickupRequest(
  jobId: number,
  requestId: number,
  expectedVersion: number
): Promise<ClientPickupRequest> {
  const q = new URLSearchParams();
  q.set("expectedVersion", String(expectedVersion));
  const path = `${pickupRequestsPath(jobId)}/${encodeURIComponent(String(requestId))}?${q.toString()}`;
  return clientFetcher<ClientPickupRequest>(path, { method: "DELETE" });
}

const CLIENT_PICKUP_BATCH_PATH = "/client/jobs/pickup-requests/batch";

function clientPickupBatchJsonBody(body: ClientPickupBatchCreateBody): string {
  const dedupedItems = dedupeClientPickupBatchItems(
    body.items.map((item) => item.jobId)
  );
  return JSON.stringify({
    ...body,
    items: dedupedItems,
  });
}

/** POST /client/jobs/pickup-requests/batch — 201 + JOB200, all-or-nothing */
export function postClientPickupRequestsBatch(
  body: ClientPickupBatchCreateBody
): Promise<ClientPickupBatchCreateResponse> {
  return clientFetcher<ClientPickupBatchCreateResponse>(CLIENT_PICKUP_BATCH_PATH, {
    method: "POST",
    body: clientPickupBatchJsonBody(body),
  });
}
