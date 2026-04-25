import { getKioskStepStatusDisplay } from "@/app/kiosk/_constants/kioskStepStatus";

export function KioskStepStatusBadge({ status }: { status: string }) {
  const { label, badgeClassName } = getKioskStepStatusDisplay(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-3 py-1.5 text-sm font-semibold tracking-tight md:px-4 md:py-2 md:text-base ${badgeClassName}`}
    >
      {label}
    </span>
  );
}
