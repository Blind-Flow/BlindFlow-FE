/**
 * GET …/pickup-requests 응답 및 도메인 상태 — 백엔드 enum 이름 그대로.
 */
export const CLIENT_PICKUP_REQUEST_STATUSES = [
  "PROPOSED",
  "OFFICE_CONFIRMED",
  "OFFICE_REJECTED",
  "CANCELLED",
] as const;

export type ClientPickupRequestStatus =
  (typeof CLIENT_PICKUP_REQUEST_STATUSES)[number];

const STATUS_SET = new Set<string>(CLIENT_PICKUP_REQUEST_STATUSES);

export function isClientPickupRequestStatus(
  value: string
): value is ClientPickupRequestStatus {
  return STATUS_SET.has(value);
}

/** @Size(max = 2000) — POST/PATCH note */
export const CLIENT_PICKUP_REQUEST_NOTE_MAX_LENGTH = 2000;

/** 거래처 픽업 제안 API — FE 분기용 응답 code */
export const CLIENT_PICKUP_REQUEST_ERROR_CODES = {
  DUPLICATE: "PICKUP409_DUPLICATE",
  JOB_STATE: "PICKUP409_JOB_STATE",
  SCHEDULE_STATE: "PICKUP409_SCHEDULE_STATE",
  SCHEDULE_VERSION: "PICKUP409_SCHEDULE_VERSION",
  FORBIDDEN: "PICKUP403",
  JOB_NOT_FOUND: "JOB_NOT_FOUND",
} as const;
