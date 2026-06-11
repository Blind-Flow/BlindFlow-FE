import { normalizeOfficeJobStatus } from "@/constants/job";

/** shipped / cancelled — terminal job (remarks·orderNo만 수정 등) */
export function isOfficeTerminalJobStatus(
  status: string | null | undefined
): boolean {
  const normalized = normalizeOfficeJobStatus(status);
  return normalized === "shipped" || normalized === "cancelled";
}
