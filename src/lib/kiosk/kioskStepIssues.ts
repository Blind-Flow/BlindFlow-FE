import type { KioskIssueListItemResponse } from "@/types/kioskIssue";

/** Issues shown on a step page: this step + job-wide (Entire job). */
export function filterKioskStepVisibleIssues(
  items: KioskIssueListItemResponse[],
  stepId: number,
  jobId: number
): KioskIssueListItemResponse[] {
  return items.filter(
    (item) =>
      item.jobId === jobId &&
      (item.stepId === stepId || item.stepId == null)
  );
}

export function formatKioskIssueStepScopeLabel(
  stepId: number | null,
  stepName?: string | null
): string {
  if (stepId == null) return "Entire job";
  const name = stepName?.trim();
  if (name) return name;
  return `Step #${stepId}`;
}
