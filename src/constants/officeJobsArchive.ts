import type { OfficeJobStatusValue } from "@/constants/job";

/** Archive jobs list — URL `?tab=` 키 */
export const OFFICE_JOBS_ARCHIVE_TAB_KEYS = [
  "all",
  "shipped",
  "cancelled",
] as const;

export type OfficeJobsArchiveTabKey =
  (typeof OFFICE_JOBS_ARCHIVE_TAB_KEYS)[number];

export type OfficeJobsArchiveFilteredTabKey = Exclude<
  OfficeJobsArchiveTabKey,
  "all"
>;

export const OFFICE_JOBS_ARCHIVE_TAB_LABEL_BY_KEY: Record<
  OfficeJobsArchiveTabKey,
  string
> = {
  all: "All",
  shipped: "Shipped",
  cancelled: "Cancelled",
};

/** GET /office/jobs?scope=archive 탭별 status[] (All은 생략) */
export const OFFICE_JOBS_ARCHIVE_TAB_LIST_STATUSES: Record<
  OfficeJobsArchiveFilteredTabKey,
  readonly OfficeJobStatusValue[]
> = {
  shipped: ["shipped"],
  cancelled: ["cancelled"],
};

export function resolveOfficeJobsArchiveListStatuses(
  tabKey: OfficeJobsArchiveTabKey
): string[] | undefined {
  if (tabKey === "all") return undefined;
  return [...OFFICE_JOBS_ARCHIVE_TAB_LIST_STATUSES[tabKey]];
}

export function parseOfficeJobsArchiveTabKey(
  value: string | null | undefined
): OfficeJobsArchiveTabKey {
  if (
    value &&
    OFFICE_JOBS_ARCHIVE_TAB_KEYS.includes(value as OfficeJobsArchiveTabKey)
  ) {
    return value as OfficeJobsArchiveTabKey;
  }
  return "all";
}
