import type { PageResponse } from "@/types/api";

// =============================================================================
// Office — `/office/notices`
// =============================================================================

export const NOTICE_AUDIENCE_TYPES = ["ALL", "CLIENT", "KIOSK"] as const;

export type NoticeAudienceType = (typeof NOTICE_AUDIENCE_TYPES)[number];

/** GET /office/notices — `content[]` 한 줄 */
export interface OfficeNoticeListItemResponse {
  noticeId: number;
  title: string;
  /** LocalDateTime (Sydney wall-clock, ISO-LOCAL) */
  createdAt: string;
  viewCount: number;
  isPinned: boolean;
  userId: number;
  userName: string;
}

/** GET /office/notices/{noticeId} */
export interface OfficeNoticeDetailResponse {
  noticeId: number;
  title: string;
  /** Plain text */
  content: string;
  createdAt: string;
  viewCount: number;
  isPinned: boolean;
  audienceType: NoticeAudienceType;
  userName: string;
}

export interface GetOfficeNoticesParams {
  page?: number;
  size?: number;
}

export type OfficeNoticesPageResponse = PageResponse<OfficeNoticeListItemResponse>;

export interface OfficeNoticeCreateRequest {
  title: string;
  content: string;
  audienceType: NoticeAudienceType;
}

export interface OfficeNoticeUpdateRequest {
  title?: string | null;
  content?: string | null;
  audienceType?: NoticeAudienceType | null;
}

export interface OfficeNoticePinRequest {
  isPinned: boolean;
}

export interface OfficeNoticeCreateResponse {
  noticeId: number;
}
