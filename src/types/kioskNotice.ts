import type { OffsetPageResponse } from "@/types/api";

// =============================================================================
// Kiosk — GET /kiosk/notices
// =============================================================================

/** GET /kiosk/notices — `content[]` */
export interface KioskNoticeListItemResponse {
  noticeId: number;
  title: string;
  createdAt: string;
  viewCount: number;
  isPinned: boolean;
  userId: number;
  userName: string;
}

/** GET /kiosk/notices/{noticeId} */
export interface KioskNoticeDetailResponse {
  noticeId: number;
  title: string;
  content: string;
  createdAt: string;
  viewCount: number;
  isPinned: boolean;
  userId: number;
  userName: string;
}

export interface GetKioskNoticesParams {
  page?: number;
  size?: number;
}

export type KioskNoticesPageResponse =
  OffsetPageResponse<KioskNoticeListItemResponse>;
