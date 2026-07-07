import { ISSUE_STATUS } from "@/constants/officeIssue";

export type IssueItemScopeRow = {
  issueId: number;
  itemIds: number[];
  status: string;
  updatedAt?: string;
};

/** Map itemId → issues that target that item (open/in-progress preferred for flags). */
export function buildItemIssuesMap<T extends IssueItemScopeRow>(
  issues: readonly T[]
): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const issue of issues) {
    for (const itemId of issue.itemIds ?? []) {
      const list = map.get(itemId);
      if (list) list.push(issue);
      else map.set(itemId, [issue]);
    }
  }
  return map;
}

function isOpenIssueStatus(status: string): boolean {
  const s = String(status ?? "").trim().toUpperCase();
  return s === ISSUE_STATUS.OPEN || s === ISSUE_STATUS.IN_PROGRESS;
}

/** Prefer an open issue; otherwise the most recently updated. */
export function pickIssueIdForItemFlag<T extends IssueItemScopeRow>(
  issues: readonly T[]
): number | null {
  if (issues.length === 0) return null;
  const open = issues.find((i) => isOpenIssueStatus(i.status));
  if (open) return open.issueId;
  const sorted = [...issues].sort((a, b) => {
    const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
    const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
    return tb - ta;
  });
  return sorted[0]?.issueId ?? null;
}
