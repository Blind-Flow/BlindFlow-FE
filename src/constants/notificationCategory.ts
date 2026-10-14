// =============================================================================
// NotificationCategory — BE enum (28). REST inbox + Office WS use category.
// Kiosk screen reload uses WorkstationControlEventType, not these names.
// =============================================================================

/** Job / production */
const JOB_CATEGORIES = [
  "JOB_CREATED_STEPS_ASSIGNED",
  "JOB_REMAKE_STARTED",
  "JOB_STATUS_PENDING_TO_IN_PROGRESS",
  "JOB_STATUS_TO_HOLD",
  "JOB_STATUS_HOLD_RESUMED",
  "JOB_STATUS_TO_CANCELLED",
  "JOB_STATUS_TO_READY_FOR_REVIEW",
  "JOB_STATUS_TO_INVOICED",
  "JOB_STATUS_SHIPPED_FROM_HOLD",
  "INVOICE_DOCUMENT_UPLOADED",
] as const;

/** Issue */
const ISSUE_CATEGORIES = [
  "ISSUE_REPORTED_FROM_KIOSK",
  "ISSUE_COMMENT_FROM_KIOSK",
  "ISSUE_CREATED_FROM_OFFICE",
  "ISSUE_COMMENT_FROM_OFFICE",
  "ISSUE_STATUS_CHANGED_FROM_OFFICE",
] as const;

/** Step */
const STEP_CATEGORIES = [
  "STEP_ASSIGNED",
  "STEP_OFFICE_CORRECTED",
  "STEP_WORKSTATION_CHANGED",
  "STEP_REMOVED",
] as const;

/** Pickup */
const PICKUP_CATEGORIES = [
  "PICKUP_REQUEST_CREATED_BY_CLIENT",
  "PICKUP_REQUEST_UPDATED_BY_CLIENT",
  "PICKUP_REQUEST_WITHDRAWN_BY_CLIENT",
  "PICKUP_SCHEDULE_CONFIRMED_FOR_CLIENT",
  "PICKUP_HANDOVER_JOB_STATUS",
  "PICKUP_REQUEST_UPDATED_BY_OFFICE",
  "PICKUP_CONFIRMED_SCHEDULE_UPDATED_BY_OFFICE",
] as const;

/** System (no Job/Issue/Pickup dependency) */
const SYSTEM_CATEGORIES = ["MAIL_SEND_FAILED"] as const;

/** Client↔Office 대화방(#354) — 알림함에 저장되지 않고 Office WS로만 옴 */
const CONVERSATION_CATEGORIES = ["CONVERSATION_CLIENT_MESSAGE"] as const;

export const NOTIFICATION_CATEGORIES = [
  ...JOB_CATEGORIES,
  ...ISSUE_CATEGORIES,
  ...STEP_CATEGORIES,
  ...PICKUP_CATEGORIES,
  ...SYSTEM_CATEGORIES,
  ...CONVERSATION_CATEGORIES,
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

const CATEGORY_SET = new Set<string>(NOTIFICATION_CATEGORIES);

export function isNotificationCategory(
  value: string
): value is NotificationCategory {
  return CATEGORY_SET.has(value);
}

/**
 * Office WS delivers only these categories (badge refetch scope in Phase 1+).
 * Other Office inbox rows are REST-only.
 */
export const OFFICE_WS_CATEGORIES = [
  "JOB_STATUS_PENDING_TO_IN_PROGRESS",
  "JOB_STATUS_TO_READY_FOR_REVIEW",
  "ISSUE_REPORTED_FROM_KIOSK",
  "ISSUE_COMMENT_FROM_KIOSK",
  "PICKUP_REQUEST_CREATED_BY_CLIENT",
  "PICKUP_REQUEST_UPDATED_BY_CLIENT",
  "PICKUP_REQUEST_WITHDRAWN_BY_CLIENT",
  "MAIL_SEND_FAILED",
  "CONVERSATION_CLIENT_MESSAGE",
] as const satisfies readonly NotificationCategory[];

export type OfficeWsNotificationCategory =
  (typeof OFFICE_WS_CATEGORIES)[number];

const OFFICE_WS_SET = new Set<string>(OFFICE_WS_CATEGORIES);

export function isOfficeWsNotificationCategory(
  value: string
): value is OfficeWsNotificationCategory {
  return OFFICE_WS_SET.has(value);
}

/**
 * Same business event, different enum on Kiosk WS:
 * JOB_CREATED_STEPS_ASSIGNED (inbox) ↔ JOB_CONTENT_CHANGED (WS eventType).
 */
export const NOTIFICATION_CATEGORY_KIOSK_WS_ALIASES = {
  JOB_CREATED_STEPS_ASSIGNED: "JOB_CONTENT_CHANGED",
  JOB_REMAKE_STARTED: "JOB_STATUS_CHANGED",
  STEP_OFFICE_CORRECTED: "STEP_STATUS_CHANGED",
} as const;
