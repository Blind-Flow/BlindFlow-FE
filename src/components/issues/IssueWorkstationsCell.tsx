"use client";

import {
  formatIssueWorkstationListLabel,
  formatIssueWorkstationNames,
} from "@/constants/officeIssue";
import type { IssueWorkstationItem } from "@/types/officeIssue";

export function IssueWorkstationsCell({
  workstations,
}: {
  workstations: IssueWorkstationItem[];
}) {
  const fullNames = formatIssueWorkstationNames(workstations);
  const label = formatIssueWorkstationListLabel(workstations);
  return (
    <span
      className="text-slate-700"
      title={workstations.length > 1 ? fullNames : undefined}
    >
      {label}
    </span>
  );
}
