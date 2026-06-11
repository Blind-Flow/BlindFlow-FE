import type { OfficeJobsSummaryResponse } from "@/types/job";
import {
  OFFICE_JOB_STATUS_VALUES,
  type OfficeJobStatusValue,
} from "@/constants/job";

/** Active scope status filter dropdown (shipped/cancelled 제외) */
export const OFFICE_JOBS_ACTIVE_STATUSES: OfficeJobStatusValue[] =
  OFFICE_JOB_STATUS_VALUES.filter(
    (status) => status !== "shipped" && status !== "cancelled"
  );

/** Active jobs list — URL `?queue=` 키 (archive 제외) */
export const OFFICE_JOBS_QUEUE_KEYS = [
  "all_active",
  "pending",
  "in_progress",
  "hold",
  "review",
  "invoice",
  "pickup",
  "handoff",
] as const;

export type OfficeJobsQueueKey = (typeof OFFICE_JOBS_QUEUE_KEYS)[number];

export type OfficeJobsFilteredQueueKey = Exclude<OfficeJobsQueueKey, "all_active">;

export const OFFICE_JOBS_QUEUE_LABEL_BY_KEY: Record<OfficeJobsQueueKey, string> = {
  all_active: "All",
  pending: "Pending",
  in_progress: "In Progress",
  hold: "Hold",
  review: "Review Queue",
  invoice: "Invoice Queue",
  pickup: "Pickup Queue",
  handoff: "Handoff",
};

/**
 * GET /office/jobs?scope=active 탭별 status[] (ALL은 생략 — optional all-tab sub-filter).
 * Invoice list: ready_for_invoice only (ready_for_pickup은 summary count만).
 */
export const OFFICE_JOBS_QUEUE_LIST_STATUSES: Record<
  OfficeJobsFilteredQueueKey,
  readonly OfficeJobStatusValue[]
> = {
  pending: ["pending"],
  in_progress: ["in_progress", "remake_in_progress"],
  hold: ["hold"],
  review: ["ready_for_review"],
  invoice: ["ready_for_invoice"],
  pickup: ["invoiced"],
  handoff: ["pickup_scheduled", "in_transit"],
};

/** GET /office/jobs/summary 필드 → 탭 badge count */
export function officeJobsSummaryCountForQueue(
  summary: OfficeJobsSummaryResponse,
  queueKey: OfficeJobsQueueKey
): number {
  switch (queueKey) {
    case "all_active":
      return summary.all;
    case "pending":
      return summary.pending;
    case "in_progress":
      return summary.inProgress;
    case "hold":
      return summary.hold;
    case "review":
      return summary.readyForReview;
    case "invoice":
      return summary.readyForInvoice;
    case "pickup":
      return summary.invoiced;
    case "handoff":
      return summary.pickupScheduled + summary.inTransit;
    default: {
      const _exhaustive: never = queueKey;
      return _exhaustive;
    }
  }
}

/** ALL 탭: status 생략(active 전체). 그 외 탭: 고정 status[]. ALL+sub-filter: 단일 status. */
export function resolveOfficeJobsActiveListStatuses(
  queueKey: OfficeJobsQueueKey,
  allTabStatusFilter?: string
): string[] | undefined {
  if (queueKey !== "all_active") {
    return [...OFFICE_JOBS_QUEUE_LIST_STATUSES[queueKey]];
  }
  const trimmed = allTabStatusFilter?.trim();
  if (trimmed) return [trimmed];
  return undefined;
}

/** Legacy `?queue=scheduled` → handoff */
const LEGACY_OFFICE_JOBS_QUEUE_KEY_ALIASES: Record<string, OfficeJobsQueueKey> =
  {
    scheduled: "handoff",
  };

export function parseOfficeJobsQueueKey(
  value: string | null | undefined
): OfficeJobsQueueKey {
  const trimmed = value?.trim();
  if (!trimmed) return "all_active";
  if (OFFICE_JOBS_QUEUE_KEYS.includes(trimmed as OfficeJobsQueueKey)) {
    return trimmed as OfficeJobsQueueKey;
  }
  return LEGACY_OFFICE_JOBS_QUEUE_KEY_ALIASES[trimmed] ?? "all_active";
}
