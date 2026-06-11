import {
  isDeliverPickupType,
  resolvePickupHandoffStep,
} from "@/lib/office/officePickupHandoffStep";
import type { OfficeJobPickupRoundItem } from "@/types/officePickupSignature";

export function isAdHocPickupKind(kind: string | null | undefined): boolean {
  const normalized = (kind ?? "")
    .trim()
    .toUpperCase()
    .replace(/-/g, "_");
  return (
    normalized === "AD_HOC" ||
    normalized.includes("AD_HOC") ||
    normalized.includes("ADHOC")
  );
}

function queueRowAsHandoffRound(input: {
  pickupExecutionStatus?: string | null;
  pickupType?: string | null;
}): Pick<OfficeJobPickupRoundItem, "status" | "pickupType"> {
  return {
    status: input.pickupExecutionStatus ?? "",
    pickupType: input.pickupType ?? "",
  };
}

export function resolvePickupQueueHandoffStep(input: {
  pickupExecutionStatus?: string | null;
  pickupType?: string | null;
}): number | null {
  return resolvePickupHandoffStep(
    queueRowAsHandoffRound(input) as OfficeJobPickupRoundItem
  );
}

export interface PickupQueueStatusDisplay {
  primary: string;
  stepHint: string | null;
}

/** Pickup status column — human-readable status with optional delivery step. */
export function formatPickupQueueStatusDisplay(input: {
  pickupExecutionStatus?: string | null;
  pickupType?: string | null;
}): PickupQueueStatusDisplay {
  const raw = String(input.pickupExecutionStatus ?? "")
    .trim()
    .toUpperCase();
  const step = resolvePickupQueueHandoffStep(input);
  const isDelivery = isDeliverPickupType(input.pickupType);

  let primary: string;
  switch (raw) {
    case "SCHEDULED":
      primary = "Awaiting handoff";
      break;
    case "STEP1_COMPLETED":
      primary = isDelivery ? "Awaiting step 2" : "Awaiting handoff";
      break;
    case "":
      primary = "—";
      break;
    default:
      primary = raw
        .toLowerCase()
        .split("_")
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
  }

  const stepHint =
    isDelivery && step != null ? `Step ${step} of 2` : null;

  return { primary, stepHint };
}

/** Map applied pickup-date filter input to queue API params. */
export function pickupDateFilterToQueueParams(
  date: string
): { confirmedDate?: string } {
  const d = date.trim();
  if (!d) return {};
  return { confirmedDate: d };
}
