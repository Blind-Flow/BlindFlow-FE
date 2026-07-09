/**
 * Kiosk visual theme — re-exports shared BlindFlow tokens.
 */

export {
  BLINDFLOW_BRAND as KIOSK_BRAND,
  blindflowPrimaryButtonClassName as kioskPrimaryButtonClassName,
  blindflowCardClassName as kioskCardClassName,
  blindflowCardHeaderClassName as kioskCardHeaderClassName,
} from "@/lib/theme/blindflowTheme";

export const kioskPrimaryProgressClassName =
  "h-full rounded-full bg-[#0070ba] transition-[width] duration-300";

export const kioskSelectedChipClassName =
  "border-[#0070ba] bg-[#0070ba] text-white";

export const kioskHeaderAccentClassName = "h-1 bg-[#0070ba]";

export function getKioskStepRowAccentClass(
  stepStatus: string,
  priority: number | null,
  isJobOnHold: boolean
): string {
  if (isJobOnHold) return "border-l-4 border-l-rose-500";
  if (priority === 0 || priority === 1) return "border-l-4 border-l-red-500";

  const key = stepStatus.trim().toUpperCase();
  switch (key) {
    case "IN_PROGRESS":
      return "border-l-4 border-l-amber-500";
    case "COMPLETED":
      return "border-l-4 border-l-emerald-500";
    case "HOLD":
      return "border-l-4 border-l-violet-500";
    case "PENDING":
    default:
      return "border-l-4 border-l-[#0070ba]/50";
  }
}
