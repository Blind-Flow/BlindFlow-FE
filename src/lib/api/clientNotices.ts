// =============================================================================
// Client portal — GET /client/notices
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import type {
  ClientNoticeDetailResponse,
  ClientNoticesPageResponse,
  GetClientNoticesParams,
} from "@/types/clientNotice";

const BASE = "/client/notices";

function buildListQuery(params?: GetClientNoticesParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

export function getClientNotices(
  params?: GetClientNoticesParams
): Promise<ClientNoticesPageResponse> {
  return clientFetcher<ClientNoticesPageResponse>(
    `${BASE}${buildListQuery(params)}`
  );
}

export function getClientNotice(
  noticeId: number
): Promise<ClientNoticeDetailResponse> {
  return clientFetcher<ClientNoticeDetailResponse>(
    `${BASE}/${encodeURIComponent(String(noticeId))}`
  );
}
