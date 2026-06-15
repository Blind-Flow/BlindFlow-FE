import type { Role } from "@/types/user";

/** Master office privileges apply only to OFFICE role users. */
export function canAssignMasterOffice(role: Role): boolean {
  return role === "OFFICE";
}
