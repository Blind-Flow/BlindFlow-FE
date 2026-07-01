import type { Role } from "@/types/user";

export const STAFF_ROLE_OPTIONS: { value: Extract<Role, "OFFICE" | "WORKER">; label: string }[] = [
  { value: "OFFICE", label: "Office" },
  { value: "WORKER", label: "Worker" },
];

/** Master office privileges apply only to OFFICE role users. */
export function canAssignMasterOffice(role: Role): boolean {
  return role === "OFFICE";
}

export function isStaffRole(role: Role): role is Extract<Role, "OFFICE" | "WORKER"> {
  return role === "OFFICE" || role === "WORKER";
}
