// =============================================================================
// Office — /office/pickup-requests, /office/jobs/{jobId}/pickup-schedule/phone-confirm
// =============================================================================

import { officeFetcher } from "./office";
import type {
  GetOfficePickupRequestsParams,
  OfficeJobPickupPhoneConfirmBody,
  OfficePickupBatchReviewBody,
  OfficePickupBatchReviewResponse,
  OfficePickupRequestsPageResponse,
  OfficePickupScheduleRequestConfirmedScheduleBody,
  OfficePickupScheduleRequestPatchResponse,
  OfficePickupScheduleRequestReviewBody,
} from "@/types/officePickupRequest";

const BASE = "/office/pickup-requests";

function buildListQuery(params?: GetOfficePickupRequestsParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  if (params?.status != null && params.status !== "") {
    searchParams.set("status", String(params.status).trim());
  }
  if (params?.jobId != null) searchParams.set("jobId", String(params.jobId));
  params?.excludeJobStatuses
    ?.map((status) => status.trim())
    .filter((status) => status !== "")
    .forEach((status) => {
      searchParams.append("excludeJobStatus", status);
    });
  if (params?.sortBy != null) searchParams.set("sortBy", params.sortBy);
  if (params?.sortDir != null) searchParams.set("sortDir", params.sortDir);
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

/** GET /office/pickup-requests — 픽업 요청 페이지 (필터·정렬 쿼리는 선택) */
export function getOfficePickupRequests(
  params?: GetOfficePickupRequestsParams
): Promise<OfficePickupRequestsPageResponse> {
  return officeFetcher<OfficePickupRequestsPageResponse>(
    `${BASE}${buildListQuery(params)}`
  );
}

/** PATCH /office/pickup-requests/{requestId} — 검토(CONFIRM | REJECT) */
export function patchOfficePickupRequest(
  requestId: number,
  body: OfficePickupScheduleRequestReviewBody
): Promise<OfficePickupScheduleRequestPatchResponse> {
  return officeFetcher<OfficePickupScheduleRequestPatchResponse>(
    `${BASE}/${encodeURIComponent(String(requestId))}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    }
  );
}

/** PATCH /office/pickup-requests/{requestId}/confirmed-schedule — 확정 일정·메모 수정 */
export function patchOfficePickupRequestConfirmedSchedule(
  requestId: number,
  body: OfficePickupScheduleRequestConfirmedScheduleBody
): Promise<OfficePickupScheduleRequestPatchResponse> {
  return officeFetcher<OfficePickupScheduleRequestPatchResponse>(
    `${BASE}/${encodeURIComponent(String(requestId))}/confirmed-schedule`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    }
  );
}

/** POST /office/jobs/{jobId}/pickup-schedule/phone-confirm — 전화 확정 */
export function postOfficeJobPickupSchedulePhoneConfirm(
  jobId: number,
  body: OfficeJobPickupPhoneConfirmBody
): Promise<OfficePickupScheduleRequestPatchResponse> {
  const path = `/office/jobs/${encodeURIComponent(String(jobId))}/pickup-schedule/phone-confirm`;
  return officeFetcher<OfficePickupScheduleRequestPatchResponse>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** POST /office/pickup-requests/review-batch — 200 + JOB200, all-or-nothing */
export function postOfficePickupRequestsReviewBatch(
  body: OfficePickupBatchReviewBody
): Promise<OfficePickupBatchReviewResponse> {
  return officeFetcher<OfficePickupBatchReviewResponse>(`${BASE}/review-batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
