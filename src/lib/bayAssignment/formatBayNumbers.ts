import type { BayAssignment } from "@/types/bayAssignment";

/** Sorted by assignmentId ascending; returns "12, 45" or "—" when empty. */
export function formatBayNumbers(
  assignments: BayAssignment[] | null | undefined
): string {
  const list = assignments ?? [];
  if (list.length === 0) return "—";
  const sorted = [...list].sort((a, b) => a.assignmentId - b.assignmentId);
  return sorted.map((a) => String(a.bayNumber)).join(", ");
}
