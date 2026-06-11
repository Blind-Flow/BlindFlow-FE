import type { JobBayAssignmentProductType } from "@/types/kioskJobBayAssignment";

export const JOB_BAY_ASSIGNMENT_PRODUCT_TYPES = [
  "BLINDS",
  "VERTICAL",
  "TRACK",
  "LUXX",
] as const satisfies readonly JobBayAssignmentProductType[];

/** Display labels for kiosk UI (English) */
export const JOB_BAY_ASSIGNMENT_TYPE_LABEL: Record<
  JobBayAssignmentProductType,
  string
> = {
  BLINDS: "Blinds bay",
  VERTICAL: "Vertical bay",
  TRACK: "Track bay",
  LUXX: "Luxx bay",
};
