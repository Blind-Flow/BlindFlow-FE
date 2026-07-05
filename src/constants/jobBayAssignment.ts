import type { BayAssignmentType } from "@/types/bayAssignment";

export const BAY_ASSIGNMENT_TYPES = [
  "ROLLER",
  "CURTAIN",
  "VERTICAL",
  "LUXX",
] as const satisfies readonly BayAssignmentType[];

/** @deprecated Use BAY_ASSIGNMENT_TYPES */
export const JOB_BAY_ASSIGNMENT_PRODUCT_TYPES = BAY_ASSIGNMENT_TYPES;

/** UI labels — field terminology (API enum is ROLLER/CURTAIN) */
export const BAY_ASSIGNMENT_TYPE_LABEL: Record<BayAssignmentType, string> = {
  ROLLER: "Blinds bay",
  CURTAIN: "Track bay",
  VERTICAL: "Vertical bay",
  LUXX: "Luxx bay",
};

/** @deprecated Use BAY_ASSIGNMENT_TYPE_LABEL */
export const JOB_BAY_ASSIGNMENT_TYPE_LABEL = BAY_ASSIGNMENT_TYPE_LABEL;

export const DEFAULT_BAY_ASSIGNMENT_TYPE: BayAssignmentType = "ROLLER";
