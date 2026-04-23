// =============================================================================
// Office Job — API·UI 공통 상수 (GET/POST /office/jobs 스펙 기준)
// =============================================================================

/** DB 저장값(소문자 스네이크). status 미지정 시 서버가 적용하는 기본 조회 집합에 포함 */
export const OFFICE_JOB_STATUS_VALUES = [
  "pending",
  "in_progress",
  "ready_for_review",
  "hold",
  "ready_for_pickup",
  "ready_for_invoice",
  "invoiced",
  "pickup_scheduled",
  "in_transit",
  "shipped",
  "remake_in_progress",
  "cancelled",
] as const;

export type OfficeJobStatusValue = (typeof OFFICE_JOB_STATUS_VALUES)[number];

/** 리스트 필터·표시용 짧은 라벨 */
export const OFFICE_JOB_STATUS_LABEL: Record<OfficeJobStatusValue, string> = {
  pending: "Pending",
  in_progress: "In progress",
  ready_for_review: "Ready for review",
  hold: "Hold",
  ready_for_pickup: "Ready for pickup",
  ready_for_invoice: "Ready for invoice",
  invoiced: "Invoiced",
  pickup_scheduled: "Pickup scheduled",
  in_transit: "In transit",
  shipped: "Shipped",
  remake_in_progress: "Remake in progress",
  cancelled: "Cancelled",
};

/** GET /office/jobs — priority 쿼리 (대소문자 무시, 그 외 값은 서버에서 무시) */
export const JOB_LIST_PRIORITY_FILTER = {
  URGENT: "URGENT",
  NORMAL: "NORMAL",
  LOW: "LOW",
} as const;

export type JobListPriorityFilter =
  (typeof JOB_LIST_PRIORITY_FILTER)[keyof typeof JOB_LIST_PRIORITY_FILTER];

/** 응답·생성 DTO의 priority 숫자 (1=긴급, 2=일반, 3=낮음) */
export const JOB_PRIORITY_NUMBER = {
  URGENT: 1,
  NORMAL: 2,
  LOW: 3,
} as const;

export type JobPriorityNumber = 1 | 2 | 3;

export function jobPriorityNumberLabel(p: JobPriorityNumber): string {
  switch (p) {
    case 1:
      return "Urgent";
    case 2:
      return "Normal";
    case 3:
      return "Low";
    default:
      return String(p);
  }
}

/** Office 상세·수정: API가 숫자·대문자 등으로 줘도 폼/표시용 slug로 통일 */
export type OfficeJobPrioritySlug = "urgent" | "normal" | "low";

export function officeJobPrioritySlug(
  p: unknown
): OfficeJobPrioritySlug | "" {
  if (p == null) return "";
  if (typeof p === "number") {
    if (p === JOB_PRIORITY_NUMBER.URGENT) return "urgent";
    if (p === JOB_PRIORITY_NUMBER.NORMAL) return "normal";
    if (p === JOB_PRIORITY_NUMBER.LOW) return "low";
    return "";
  }
  const s = String(p).trim().toLowerCase();
  if (s === "1" || s === "urgent") return "urgent";
  if (s === "2" || s === "normal") return "normal";
  if (s === "3" || s === "low") return "low";
  return "";
}

/** 상세 읽기 전용: Urgent / Normal / Low, 미매핑이면 원문 또는 — */
export function formatOfficeJobPriorityLabel(p: unknown): string {
  const slug = officeJobPrioritySlug(p);
  if (slug) {
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  }
  const raw = String(p ?? "").trim();
  return raw || "—";
}

/** GET /office/jobs 리스트 행 — 응답 priority 숫자 표시 */
export function formatJobListPriority(priority: number): string {
  if (priority === 1 || priority === 2 || priority === 3) {
    return jobPriorityNumberLabel(priority);
  }
  if (priority === 0) return "—";
  return String(priority);
}

export function isUrgentJobListPriority(priority: number): boolean {
  return priority === 1;
}

export const PATCH_TARGETS_BY_CURRENT_STATUS: Record<OfficeJobStatusValue, OfficeJobStatusValue[]> = {
  pending: ["hold", "cancelled"],
  in_progress: ["hold", "cancelled"],
  ready_for_review: ["hold", "cancelled", "in_progress"],
  ready_for_pickup: ["hold", "cancelled", "ready_for_review", "invoiced"],
  ready_for_invoice: ["hold", "cancelled", "ready_for_review", "invoiced"],
  invoiced: ["hold", "cancelled", "ready_for_invoice"],
  pickup_scheduled: ["hold", "cancelled"],
  in_transit: ["hold", "cancelled"],
  shipped: [],
  remake_in_progress: ["hold", "cancelled"],
  hold: ["cancelled"],
  cancelled: [],
};

export function normalizeOfficeJobStatus(value: unknown): OfficeJobStatusValue | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (OFFICE_JOB_STATUS_VALUES.includes(normalized as OfficeJobStatusValue)) {
    return normalized as OfficeJobStatusValue;
  }
  return null;
}

/**
 * 백엔드 `JobStatusNormalizer.normalize`와 동일 규칙: trim → 소문자 → `-` → `_`.
 * DB/레거시 표기 혼입 시 값 비교·오피스 스텝 보정 가드에 사용.
 * 알 수 없는 문자열이어도 정규화 결과 문자열은 반환한다(빈 문자열 = null/공백 입력).
 */
export function normalizeJobStatusForOfficeGuard(value: unknown): string {
  if (value == null) return "";
  if (typeof value !== "string") return "";
  const s = value.trim();
  if (!s) return "";
  return s.toLowerCase().replace(/-/g, "_");
}

/** GET /office/jobs — sortBy (dueDate → DB estimateDelivery) */
export const JOB_LIST_SORT_BY = {
  DUE_DATE: "dueDate",
  PRIORITY: "priority",
  CREATED_AT: "createdAt",
} as const;

export type JobListSortBy =
  (typeof JOB_LIST_SORT_BY)[keyof typeof JOB_LIST_SORT_BY];

/** 생성 시 권장 pickupType 문자열 */
export const JOB_PICKUP_TYPE = {
  PICK_UP: "PICK UP",
  DELIVER: "DELIVER",
} as const;
