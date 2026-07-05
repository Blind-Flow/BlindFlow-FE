/** POST …/batch, …/review-batch — items 상한 */
export const PICKUP_BATCH_MAX_ITEMS = 50;

/** Office batch handoff: 선택 pickup이 서로 다른 고객사일 때(BE same-client 규칙과 동일) */
export const BATCH_HANDOFF_CLIENT_MISMATCH_MESSAGE =
  "Batch handoff can only include pickups for the same client. Select pickups for one client only.";

/** Batch API 실패 시 BaseResponse.code */
export const PICKUP_BATCH_RESPONSE_CODES = {
  BATCH_CREATE: "PICKUP409_BATCH_CREATE",
  BATCH_REVIEW: "PICKUP409_BATCH_REVIEW",
} as const;

/** Client batch create — item별 실패 code (409 result.failed[].code) */
export const PICKUP_BATCH_CREATE_ITEM_CODES = {
  BATCH_DUPLICATE_JOB: "PICKUP409_BATCH_DUPLICATE_JOB",
  JOB_NOT_FOUND: "JOB404",
  FORBIDDEN: "PICKUP403",
  JOB_CANCELLED: "PICKUP409_JOB_CANCELLED",
  JOB_NOT_INVOICED: "PICKUP409_JOB_NOT_INVOICED",
  DUPLICATE: "PICKUP409_DUPLICATE",
} as const;

/** Office batch review — item별 실패 code */
export const PICKUP_BATCH_REVIEW_ITEM_CODES = {
  BATCH_DUPLICATE_REQUEST: "PICKUP409_BATCH_DUPLICATE_REQUEST",
  REQUEST_NOT_FOUND: "PICKUP404_REQUEST",
  SCHEDULE_VERSION: "PICKUP409_SCHEDULE_VERSION",
  SCHEDULE_STATE: "PICKUP409_SCHEDULE_STATE",
  JOB_NOT_FOUND: "JOB404",
  JOB_CANCELLED: "PICKUP409_JOB_CANCELLED",
  JOB_TRANSITION: "JOB409_TRANSITION",
  JOB_PICKUP_TYPE: "PICKUP409_JOB_PICKUP_TYPE",
} as const;
