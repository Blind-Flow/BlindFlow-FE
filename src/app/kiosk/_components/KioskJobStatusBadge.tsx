import { getKioskJobStatusDisplay } from "@/app/kiosk/_constants/kioskJobStatus";

export function KioskJobStatusBadge({ status }: { status: string }) {
  const { label, badgeClassName } = getKioskJobStatusDisplay(status);
  const isJobInProgress = status.trim().toUpperCase() === "IN_PROGRESS";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-3 py-1.5 text-sm font-semibold tracking-tight md:px-4 md:py-2 md:text-base ${isJobInProgress ? "whitespace-nowrap" : ""} ${badgeClassName}`}
    >
      {label}
    </span>
  );
}
