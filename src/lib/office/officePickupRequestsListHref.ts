import type { ClientPickupRequestStatus } from "@/constants/clientPickupRequest";
import { isClientPickupRequestStatus } from "@/constants/clientPickupRequest";

export type OfficePickupRequestsListHrefParams = {
  jobId?: number;
  status?: ClientPickupRequestStatus | string;
  requestId?: number;
};

/** Build `/office/pickup-requests` href with optional deep-link query params. */
export function buildOfficePickupRequestsListHref(
  params?: OfficePickupRequestsListHrefParams
): string {
  const searchParams = new URLSearchParams();
  if (params?.requestId != null && params.requestId > 0) {
    searchParams.set("requestId", String(params.requestId));
  }
  if (params?.jobId != null && params.jobId > 0) {
    searchParams.set("jobId", String(params.jobId));
  }
  if (params?.status != null) {
    const trimmed = String(params.status).trim();
    if (trimmed !== "" && isClientPickupRequestStatus(trimmed)) {
      searchParams.set("status", trimmed);
    }
  }
  const q = searchParams.toString();
  return q ? `/office/pickup-requests?${q}` : "/office/pickup-requests";
}
