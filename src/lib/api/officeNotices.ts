// =============================================================================
// Office — /office/notices
// =============================================================================

import { officeFetcher } from "./office";
import type {
  GetOfficeNoticesParams,
  OfficeNoticeCreateRequest,
  OfficeNoticeCreateResponse,
  OfficeNoticeDetailResponse,
  OfficeNoticePinRequest,
  OfficeNoticeUpdateRequest,
  OfficeNoticesPageResponse,
} from "@/types/officeNotice";

const BASE = "/office/notices";

function buildListQuery(params?: GetOfficeNoticesParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

export function getOfficeNotices(
  params?: GetOfficeNoticesParams
): Promise<OfficeNoticesPageResponse> {
  return officeFetcher<OfficeNoticesPageResponse>(
    `${BASE}${buildListQuery(params)}`
  );
}

export function getOfficeNotice(
  noticeId: number
): Promise<OfficeNoticeDetailResponse> {
  return officeFetcher<OfficeNoticeDetailResponse>(
    `${BASE}/${encodeURIComponent(String(noticeId))}`
  );
}

export function postOfficeNotice(
  body: OfficeNoticeCreateRequest
): Promise<OfficeNoticeCreateResponse> {
  return officeFetcher<OfficeNoticeCreateResponse>(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function patchOfficeNotice(
  noticeId: number,
  body: OfficeNoticeUpdateRequest
): Promise<OfficeNoticeDetailResponse> {
  return officeFetcher<OfficeNoticeDetailResponse>(
    `${BASE}/${encodeURIComponent(String(noticeId))}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function deleteOfficeNotice(noticeId: number): Promise<null> {
  return officeFetcher<null>(
    `${BASE}/${encodeURIComponent(String(noticeId))}`,
    { method: "DELETE" }
  );
}

export function patchOfficeNoticePin(
  noticeId: number,
  body: OfficeNoticePinRequest
): Promise<OfficeNoticeDetailResponse> {
  return officeFetcher<OfficeNoticeDetailResponse>(
    `${BASE}/${encodeURIComponent(String(noticeId))}/pin`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}
