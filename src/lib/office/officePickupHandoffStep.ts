import type { OfficeJobPickupRoundItem } from "@/types/officePickupSignature";

/** DELIVER 계열은 pickupType 문자열에 DELIVER 포함으로 판별 */
export function isDeliverPickupType(pickupType: string | null | undefined): boolean {
  const u = (pickupType ?? "").trim().toUpperCase();
  return u.includes("DELIVER");
}

/**
 * 현재 서명 스텝(1 또는 2). 서명 불가면 null.
 * SCHEDULED → 1차, STEP1_COMPLETED → DELIVER 계열에서만 2차.
 */
export function resolvePickupHandoffStep(
  round: OfficeJobPickupRoundItem
): number | null {
  const st = String(round.status ?? "")
    .trim()
    .toUpperCase();
  if (st === "SCHEDULED") return 1;
  if (st === "STEP1_COMPLETED") {
    return isDeliverPickupType(round.pickupType) ? 2 : null;
  }
  return null;
}

export function isPickupRoundEligibleForHandoff(
  round: OfficeJobPickupRoundItem
): boolean {
  return resolvePickupHandoffStep(round) != null;
}
