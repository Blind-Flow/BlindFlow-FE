// =============================================================================
// Office Issue — status, priority, labels (#197)
// =============================================================================

export const ISSUE_STATUS = {
  OPEN: "OPEN",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
} as const;

export type IssueStatus = (typeof ISSUE_STATUS)[keyof typeof ISSUE_STATUS];

export const ISSUE_STATUS_VALUES: IssueStatus[] = [
  ISSUE_STATUS.OPEN,
  ISSUE_STATUS.IN_PROGRESS,
  ISSUE_STATUS.COMPLETED,
];

export type OfficeIssueListTabId = "open" | "in-progress" | "completed" | "all";

export type OfficeIssueStatusFilterValue = "" | IssueStatus;

export const OFFICE_ISSUE_LIST_TABS: ReadonlyArray<{
  id: OfficeIssueListTabId;
  label: string;
  status: OfficeIssueStatusFilterValue;
}> = [
  { id: "open", label: "Open", status: ISSUE_STATUS.OPEN },
  { id: "in-progress", label: "In progress", status: ISSUE_STATUS.IN_PROGRESS },
  { id: "completed", label: "Completed", status: ISSUE_STATUS.COMPLETED },
  { id: "all", label: "All", status: "" },
];

export function getOfficeIssueListTabIdByStatus(
  status: OfficeIssueStatusFilterValue
): OfficeIssueListTabId {
  const matched = OFFICE_ISSUE_LIST_TABS.find((tab) => tab.status === status);
  return matched?.id ?? "all";
}

export const ISSUE_PRIORITY_NUMBER = {
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
} as const;

export type IssuePriorityNumber = 1 | 2 | 3;

export const ISSUE_PRIORITY_OPTIONS: {
  value: IssuePriorityNumber;
  label: string;
}[] = [
  { value: ISSUE_PRIORITY_NUMBER.HIGH, label: "Urgent" },
  { value: ISSUE_PRIORITY_NUMBER.MEDIUM, label: "Medium" },
  { value: ISSUE_PRIORITY_NUMBER.LOW, label: "Low" },
];

export const ISSUE_PRIORITY_FILTER_OPTIONS: {
  value: string;
  label: string;
}[] = [
  { value: "1", label: "Urgent" },
  { value: "2", label: "Medium" },
  { value: "3", label: "Low" },
];

export const ISSUE_LIST_SORT_BY_OPTIONS: {
  value: "createdAt" | "updatedAt" | "status" | "title";
  label: string;
}[] = [
  { value: "createdAt", label: "Created" },
  { value: "updatedAt", label: "Updated" },
  { value: "status", label: "Status" },
  { value: "title", label: "Title" },
];

export function formatIssueStatusLabel(status: unknown): string {
  const s = String(status ?? "").trim().toUpperCase();
  switch (s) {
    case ISSUE_STATUS.OPEN:
      return "Open";
    case ISSUE_STATUS.IN_PROGRESS:
      return "In progress";
    case ISSUE_STATUS.COMPLETED:
      return "Completed";
    default:
      return s || "—";
  }
}

export function formatIssuePriorityLabel(priority: unknown): string {
  const n = typeof priority === "number" ? priority : parseInt(String(priority), 10);
  switch (n) {
    case 1:
      return "Urgent";
    case 2:
      return "Medium";
    case 3:
      return "Low";
    default:
      return priority != null && priority !== "" ? String(priority) : "—";
  }
}

export function isIssueCompleted(status: unknown): boolean {
  return String(status ?? "").trim().toUpperCase() === ISSUE_STATUS.COMPLETED;
}

export function issueStatusActionLabel(status: unknown): string | null {
  const s = String(status ?? "").trim().toUpperCase();
  if (s === ISSUE_STATUS.OPEN) return "Start progress";
  if (s === ISSUE_STATUS.IN_PROGRESS) return "Complete";
  return null;
}

export function issueStatusNextStatus(status: unknown): IssueStatus | null {
  const s = String(status ?? "").trim().toUpperCase();
  if (s === ISSUE_STATUS.OPEN) return ISSUE_STATUS.IN_PROGRESS;
  if (s === ISSUE_STATUS.IN_PROGRESS) return ISSUE_STATUS.COMPLETED;
  return null;
}

export function formatIssueWorkstationNames(
  workstations: { workstationName: string }[]
): string {
  if (!workstations.length) return "—";
  return workstations.map((w) => w.workstationName).join(", ");
}

/** Issue list table — first name + (+N) when multiple (BE workstationId ASC). */
export function formatIssueWorkstationListLabel(
  workstations: { workstationName: string }[]
): string {
  if (!workstations.length) return "—";
  if (workstations.length === 1) return workstations[0].workstationName;
  return `${workstations[0].workstationName} (+${workstations.length - 1})`;
}
