import type { PageResponse } from "@/types/api";

// =============================================================================
// Client portal — GET /client/notices
// =============================================================================

/** GET /client/notices — `content[]` */
export interface ClientNoticeListItemResponse {
  noticeId: number;
  title: string;
  /** LocalDateTime ISO-LOCAL (Sydney wall-clock) */
  createdAt: string;
  viewCount: number;
  isPinned: boolean;
  userId: number;
  userName: string;
}

/** GET /client/notices/{noticeId} */
export interface ClientNoticeDetailResponse {
  noticeId: number;
  title: string;
  content: string;
  createdAt: string;
  viewCount: number;
  isPinned: boolean;
  userId: number;
  userName: string;
}

export interface GetClientNoticesParams {
  page?: number;
  size?: number;
}

export type ClientNoticesPageResponse =
  PageResponse<ClientNoticeListItemResponse>;
