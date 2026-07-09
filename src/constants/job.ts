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

  SUPER_URGENT: "SUPER_URGENT",

  URGENT: "URGENT",

  NORMAL: "NORMAL",

  LOW: "LOW",

} as const;



export type JobListPriorityFilter =

  (typeof JOB_LIST_PRIORITY_FILTER)[keyof typeof JOB_LIST_PRIORITY_FILTER];



/** 목록 priority 필터 드롭다운 */

export const JOB_LIST_PRIORITY_FILTER_OPTIONS: {

  value: JobListPriorityFilter;

  label: string;

}[] = [

  { value: JOB_LIST_PRIORITY_FILTER.SUPER_URGENT, label: "Super Urgent" },

  { value: JOB_LIST_PRIORITY_FILTER.URGENT, label: "Urgent" },

  { value: JOB_LIST_PRIORITY_FILTER.NORMAL, label: "Normal" },

  { value: JOB_LIST_PRIORITY_FILTER.LOW, label: "Low" },

];



/** 응답·생성 DTO의 priority 숫자 (0=초긴급, 1=긴급, 2=일반, 3=낮음) */

export const JOB_PRIORITY_NUMBER = {

  SUPER_URGENT: 0,

  URGENT: 1,

  NORMAL: 2,

  LOW: 3,

} as const;



export type JobPriorityNumber = 0 | 1 | 2 | 3;



export function jobPriorityNumberLabel(p: JobPriorityNumber): string {

  switch (p) {

    case 0:

      return "Super Urgent";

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

export type OfficeJobPrioritySlug =

  | "super_urgent"

  | "urgent"

  | "normal"

  | "low";



export function officeJobPrioritySlug(

  p: unknown

): OfficeJobPrioritySlug | "" {

  if (p == null) return "";

  if (typeof p === "number") {

    if (p === JOB_PRIORITY_NUMBER.SUPER_URGENT) return "super_urgent";

    if (p === JOB_PRIORITY_NUMBER.URGENT) return "urgent";

    if (p === JOB_PRIORITY_NUMBER.NORMAL) return "normal";

    if (p === JOB_PRIORITY_NUMBER.LOW) return "low";

    return "";

  }

  const s = String(p).trim().toLowerCase();

  if (s === "0" || s === "super_urgent" || s === "super urgent") {

    return "super_urgent";

  }

  if (s === "1" || s === "urgent") return "urgent";

  if (s === "2" || s === "normal") return "normal";

  if (s === "3" || s === "low") return "low";

  return "";

}



const OFFICE_JOB_PRIORITY_LABEL: Record<OfficeJobPrioritySlug, string> = {

  super_urgent: "Super Urgent",

  urgent: "Urgent",

  normal: "Normal",

  low: "Low",

};



/** 상세 읽기 전용: Super Urgent / Urgent / Normal / Low, 미매핑이면 원문 또는 — */

export function formatOfficeJobPriorityLabel(p: unknown): string {

  const slug = officeJobPrioritySlug(p);

  if (slug) return OFFICE_JOB_PRIORITY_LABEL[slug];

  const raw = String(p ?? "").trim();

  return raw || "—";

}



/** GET /office/jobs 리스트 행 — 응답 priority 숫자 표시 */

export function formatJobListPriority(priority: number): string {

  if (

    priority === 0 ||

    priority === 1 ||

    priority === 2 ||

    priority === 3

  ) {

    return jobPriorityNumberLabel(priority as JobPriorityNumber);

  }

  return String(priority);

}



export function isSuperUrgentJobListPriority(priority: number): boolean {

  return priority === JOB_PRIORITY_NUMBER.SUPER_URGENT;

}



export function isUrgentJobListPriority(priority: number): boolean {

  return priority === JOB_PRIORITY_NUMBER.URGENT;

}



/** Super Urgent 행 배경 음영 */

export function getJobListPriorityRowClass(priority: number): string {

  if (isSuperUrgentJobListPriority(priority)) return "bg-red-50/80";

  return "";

}



/** Active job list — 행 좌측 accent bar (Super Urgent / Urgent). */

export function getJobListPriorityAccentBarClass(priority: number): string {

  if (isSuperUrgentJobListPriority(priority)) return "border-l-red-500";

  if (isUrgentJobListPriority(priority)) return "border-l-amber-400";

  return "border-l-transparent";

}



/** Priority 셀 텍스트 스타일 */

export function getJobListPriorityCellClass(priority: number): string {

  if (isSuperUrgentJobListPriority(priority)) {

    return "font-bold text-red-700";

  }

  if (isUrgentJobListPriority(priority)) {

    return "font-medium text-red-600";

  }

  return "text-slate-600";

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



/** Active/archive job list — status badge label (unknown values fall back to raw). */

export function formatOfficeJobStatusLabel(status: string): string {

  const key = normalizeOfficeJobStatus(status);

  return key ? OFFICE_JOB_STATUS_LABEL[key] : status;

}



/** Active job list — status badge Tailwind classes. */

export function getOfficeJobListStatusBadgeClass(status: string): string {

  const key = normalizeOfficeJobStatus(status);

  switch (key) {

    case "pending":

      return "bg-slate-100 text-slate-700";

    case "in_progress":

      return "bg-sky-100 text-sky-800";

    case "remake_in_progress":

      return "bg-violet-100 text-violet-800";

    case "ready_for_review":

      return "bg-amber-100 text-amber-900";

    case "hold":

      return "bg-orange-100 text-orange-900";

    case "ready_for_pickup":

      return "bg-purple-100 text-purple-800";

    case "ready_for_invoice":

      return "bg-fuchsia-100 text-fuchsia-900";

    case "invoiced":

      return "bg-teal-100 text-teal-900";

    case "pickup_scheduled":

    case "in_transit":

      return "bg-indigo-100 text-indigo-900";

    case "shipped":

      return "bg-emerald-100 text-emerald-800";

    case "cancelled":

      return "bg-slate-200 text-slate-700";

    default:

      return "bg-slate-100 text-slate-700";

  }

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



/** GET /office/jobs — sortBy */

export const JOB_LIST_SORT_BY = {

  PRIORITY: "priority",

  CREATED_AT: "createdAt",

  UPDATED_AT: "updatedAt",

} as const;



export type JobListSortBy =

  (typeof JOB_LIST_SORT_BY)[keyof typeof JOB_LIST_SORT_BY];



/** 생성 시 권장 pickupType 문자열 */

export const JOB_PICKUP_TYPE = {

  PICK_UP: "PICK UP",

  DELIVER: "DELIVER",

} as const;

