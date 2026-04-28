import {
  OFFICE_JOB_STATUS_VALUES,
  type OfficeJobStatusValue,
} from "@/constants/job";

export const OFFICE_JOBS_QUEUE_KEYS = [
  "all_active",
  "review",
  "invoice",
  "pickup",
  "scheduled",
] as const;

export type OfficeJobsQueueKey = (typeof OFFICE_JOBS_QUEUE_KEYS)[number];

export const OFFICE_JOBS_QUEUE_LABEL_BY_KEY: Record<OfficeJobsQueueKey, string> = {
  all_active: "All",
  review: "Review Queue",
  invoice: "Invoice Queue",
  pickup: "Pickup Queue",
  scheduled: "Scheduled",
};

export const OFFICE_JOBS_ACTIVE_STATUSES: OfficeJobStatusValue[] = [
  ...OFFICE_JOB_STATUS_VALUES,
];

export const OFFICE_JOBS_QUEUE_STATUS_BY_KEY: Record<Exclude<OfficeJobsQueueKey, "all_active">, OfficeJobStatusValue> = {
  review: "ready_for_review",
  invoice: "ready_for_invoice",
  pickup: "invoiced",
  scheduled: "pickup_scheduled",
};

export function parseOfficeJobsQueueKey(
  value: string | null | undefined
): OfficeJobsQueueKey {
  if (value && OFFICE_JOBS_QUEUE_KEYS.includes(value as OfficeJobsQueueKey)) {
    return value as OfficeJobsQueueKey;
  }
  return "all_active";
}
