import { getOfficeIssueWorkstationCandidates } from "@/lib/api/officeIssues";
import type { IssueWorkstationItem } from "@/types/officeIssue";

/** `<select>` value for job-wide issue (no process step). */
export const ISSUE_NO_STEP_SELECT_VALUE = "no-step";

export const ISSUE_NO_STEP_DROPDOWN_LABEL = "No step — entire job";

export function isIssueNoStepSelectValue(value: string): boolean {
  return value === ISSUE_NO_STEP_SELECT_VALUE;
}

export function issueStepSelectValue(stepId: number | null): string {
  if (stepId != null) return String(stepId);
  return ISSUE_NO_STEP_SELECT_VALUE;
}

export function defaultIssueWorkstationSelection(
  list: IssueWorkstationItem[],
  preferred: number[] = []
): number[] {
  const valid = preferred.filter((id) =>
    list.some((c) => c.workstationId === id)
  );
  if (valid.length > 0) return valid;
  if (list.length === 1) return [list[0].workstationId];
  return [];
}

export async function loadIssueWorkstationCandidates(
  jobId: number,
  stepId: number | null
): Promise<IssueWorkstationItem[]> {
  if (stepId == null) {
    return getOfficeIssueWorkstationCandidates(jobId);
  }
  return getOfficeIssueWorkstationCandidates(jobId, stepId);
}

export function formatIssueStepDetailLabel(
  stepId: number | null,
  stepName?: string | null
): string {
  if (stepId == null) return "Entire job";
  const name = stepName?.trim();
  if (name) return `${name} (#${stepId})`;
  return `Step #${stepId}`;
}
