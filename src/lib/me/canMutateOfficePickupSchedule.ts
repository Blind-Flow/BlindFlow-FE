import type { MeResponse } from "@/types/me";

/** Master office — pickup schedule CONFIRM/REJECT/edit, phone-confirm, bulk review, ad-hoc */
export function canMutateOfficePickupSchedule(
  me: Pick<MeResponse, "isMaster"> | null | undefined
): boolean {
  return me?.isMaster === true;
}
