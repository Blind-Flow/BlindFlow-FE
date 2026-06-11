// =============================================================================
// Kiosk — GET /kiosk/notices
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type {
  GetKioskNoticesParams,
  KioskNoticeDetailResponse,
  KioskNoticesPageResponse,
} from "@/types/kioskNotice";

const BASE = "/kiosk/notices";

function buildListQuery(params?: GetKioskNoticesParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

export function getKioskNotices(
  params?: GetKioskNoticesParams
): Promise<KioskNoticesPageResponse> {
  return kioskFetcher<KioskNoticesPageResponse>(
    `${BASE}${buildListQuery(params)}`
  );
}

export function getKioskNotice(
  noticeId: number
): Promise<KioskNoticeDetailResponse> {
  return kioskFetcher<KioskNoticeDetailResponse>(
    `${BASE}/${encodeURIComponent(String(noticeId))}`
  );
}
