// =============================================================================
// Office — GET /office/pickups/queue
// =============================================================================

import type { BayAssignment } from "@/types/bayAssignment";
import type { OfficeJobListSortBy } from "@/types/job";

/** 쿼리 `include` — PickupQueueItemType 열거와 동일(대소문자 무시) */
export const PICKUP_QUEUE_ITEM_TYPES = [
  "SCHEDULE_REQUEST",
  "PICKUP_SIGNATURE",
] as const;

export type PickupQueueItemType = (typeof PICKUP_QUEUE_ITEM_TYPES)[number];

const QUEUE_ITEM_TYPE_SET = new Set<string>(
  PICKUP_QUEUE_ITEM_TYPES.map((t) => t.toUpperCase())
);

export function isPickupQueueItemType(value: string): value is PickupQueueItemType {
  return QUEUE_ITEM_TYPE_SET.has(value.trim().toUpperCase());
}

/** GET /office/pickups/queue — 선택 쿼리 (Job 목록과 동일 이름·의미; page/size는 서버에서 무시) */
export interface GetOfficePickupQueueParams {
  /**
   * 반복 파라미터 또는 콤마 구분 모두 서버에서 지원.
   * 생략·비면 두 타입 모두 포함.
   */
  include?: PickupQueueItemType[];
  /** Job 상태 — 반복 파라미터 */
  status?: string[];
  clientId?: number;
  /** 카테고리 코드(예: W, T, C) */
  category?: string;
  /** URGENT | NORMAL | LOW */
  priority?: string;
  keyword?: string;
  /** PICKUP_SIGNATURE 전용 — 정확 일치 (지정 시 start/end 무시) */
  confirmedDate?: string;
  /** PICKUP_SIGNATURE 전용 — confirmedDate 범위 시작 (inclusive) */
  confirmedDateStart?: string;
  /** PICKUP_SIGNATURE 전용 — confirmedDate 범위 종료 (inclusive) */
  confirmedDateEnd?: string;
  /**
   * 생략·빈 값이면 서버가 queueSortAt 기준 정렬.
   * 지정 시 Job 목록과 동일 규칙으로 정렬.
   */
  sortBy?: OfficeJobListSortBy;
  /** ASC만 오름차순, 그 외·생략 → 내림차순 (sortBy와 함께만 전송) */
  sortDir?: string;
}

/**
 * 큐 한 줄 — SCHEDULE_REQUEST / PICKUP_SIGNATURE 에 따라 일부 필드만 의미 있음.
 * (OfficePickupQueueItemResponse 계열)
 */
export interface OfficePickupQueueItem {
  queueItemType: PickupQueueItemType | string;
  queueSortAt: string;
  jobId: number;
  jobNo: string;
  /** Job 소속 거래처 id — 있으면 batch handoff same-client 검증에 우선 사용 */
  clientId?: number | null;
  clientName: string;
  /** 0–3, Job 우선순위 */
  priority?: number | null;
  categoryCode?: string | null;
  categoryName?: string | null;
  /** Job 생성 시각(sortBy=createdAt 시 정렬 기준) */
  jobCreatedAt?: string | null;
  jobStatus: string;
  pickupType: string;
  requestId: number | null;
  requestStatus: string | null;
  proposedDate: string | null;
  proposedTimeStart: string | null;
  proposedTimeEnd: string | null;
  requestNote: string | null;
  requestVersion: number | null;
  requestCreatedAt: string | null;
  requestUpdatedAt: string | null;
  pickupId: number | null;
  roundNo: number | null;
  pickupKind: string | null;
  pickupExecutionStatus: string | null;
  /** OFFICE_CONFIRMED 일정 연결 시에만 (PICKUP_SIGNATURE) */
  confirmedDate: string | null;
  confirmedTimeStart: string | null;
  confirmedTimeEnd: string | null;
  scheduledAt: string | null;
  pickupCompletedAt: string | null;
  pickupVersion: number | null;
}

// =============================================================================
// Office — GET /office/jobs/{jobId}/pickups, POST .../pickups/ad-hoc
// =============================================================================

/** 라운드 한 줄 (OfficePickupListItemResponse) */
export interface OfficeJobPickupRoundItem {
  pickupId: number;
  jobId: number;
  roundNo: number;
  pickupKind: string;
  pickupType: string;
  status: string;
  scheduledAt: string | null;
  completedAt: string | null;
  version: number;
}

export interface OfficeJobPickupAdHocBody {
  scheduledAt: string;
}

/** GET /office/jobs/{jobId}/pickups/{pickupId} — step1/step2 인계·서명 (미진행 시 null) */
export interface OfficeJobPickupHandoffStepDetail {
  giverName: string | null;
  receiverName: string | null;
  signedAt: string | null;
  giverSignatureDownloadUrl: string | null;
  giverSignatureDownloadUrlExpiresAt: string | null;
  receiverSignatureDownloadUrl: string | null;
  receiverSignatureDownloadUrlExpiresAt: string | null;
}

export interface OfficeJobPickupDetailResponse {
  pickupId: number;
  roundNo: number;
  pickupKind: string;
  pickupType: string;
  status: string;
  scheduledAt: string | null;
  completedAt: string | null;
  step1: OfficeJobPickupHandoffStepDetail | null;
  step2: OfficeJobPickupHandoffStepDetail | null;
}

// =============================================================================
// Office — POST .../pickups/{pickupId}/signatures/presign, presign-download
// =============================================================================

export type OfficePickupSignatureRole = "GIVER" | "RECEIVER";

export interface OfficePickupSignaturePresignUploadBody {
  step: number;
  role: OfficePickupSignatureRole;
  originalFilename: string;
  contentType: string;
}

export interface OfficePickupSignaturePresignUploadResult {
  uploadUrl: string;
  objectKey: string;
  expiresAt: string;
}

export interface OfficePickupSignaturePresignDownloadBody {
  step: number;
  role: OfficePickupSignatureRole;
}

export interface OfficePickupSignaturePresignDownloadResult {
  downloadUrl: string;
  expiresAt: string;
}

// =============================================================================
// Office — POST /office/jobs/{jobId}/pickup/sign
// =============================================================================

export interface OfficePickupSignBody {
  pickupId: number;
  step: number;
  giverName: string;
  receiverName: string;
  giverSignatureObjectKey: string;
  receiverSignatureObjectKey: string;
  expectedVersion: number;
}

/**
 * 인계 확정 성공 result — nextStepRequired: 2 → 2차 서명 필요, 없음은 null(0 아님).
 */
export interface OfficePickupSignResult {
  jobId: number;
  pickupId: number;
  jobStatus: string;
  completedPickup: boolean;
  /** 다음 서명 스텝이 없으면 null · 필드 생략 가능 */
  nextStepRequired: number | null;
  completedAt: string | null;
}

// =============================================================================
// Office — POST /office/pickups/signatures/batch/presign, POST .../sign/batch
// =============================================================================

/** POST /office/pickups/signatures/batch/presign — 단건 presign과 동형 응답 */
export interface OfficePickupBatchPresignBody {
  step: number;
  role: OfficePickupSignatureRole;
  originalFilename: string;
  contentType?: string;
}

export interface OfficePickupBatchSignItemInput {
  jobId: number;
  pickupId: number;
  expectedVersion: number;
}

export interface OfficePickupBatchSignBody {
  step: number;
  giverName: string;
  receiverName: string;
  giverSignatureObjectKey: string;
  receiverSignatureObjectKey: string;
  items: OfficePickupBatchSignItemInput[];
}

/** POST /office/pickups/sign/batch — result */
export interface OfficePickupBatchSignResultPayload {
  results: OfficePickupSignResult[];
}

// =============================================================================
// Office — POST /office/pickups/handoff-dockets
// =============================================================================

export interface OfficePickupHandoffDocketItemInput {
  jobId: number;
  pickupId: number;
}

export interface OfficePickupHandoffDocketRequest {
  items: OfficePickupHandoffDocketItemInput[];
}

/** POST /office/pickups/handoff-dockets — result[] (요청 items 순서와 1:1) */
export interface OfficePickupHandoffDocketRow {
  jobId: number;
  pickupId: number;
  clientName: string | null;
  clientAddress: string | null;
  orderAt: string | null;
  jobNo: string | null;
  orderNo: string | null;
  assignments?: BayAssignment[];
  deliveryDate: string | null;
  /** pickups.scheduled_at — deliveryDate 없을 때 Delivery date 표시 fallback */
  scheduledAt: string | null;
  roundNo: number | null;
  pickupType: string | null;
}
