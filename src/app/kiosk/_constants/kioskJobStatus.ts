/**
 * Kiosk `jobStatus` display label + badge classes.
 * Unknown values are shown as-is with neutral styling.
 */

export interface KioskJobStatusDisplay {
  label: string;
  badgeClassName: string;
}

const BADGE_UNKNOWN_CLASS =
  "bg-slate-200 text-slate-800 ring-1 ring-inset ring-slate-300/80";

const KIOSK_JOB_STATUS_MAP: Record<string, KioskJobStatusDisplay> = {
  HOLD: {
    label: "Job hold",
    badgeClassName:
      "bg-rose-100 text-rose-900 ring-1 ring-inset ring-rose-300/90",
  },
  PENDING: {
    label: "Job pending",
    badgeClassName:
      "bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-200/90",
  },
  IN_PROGRESS: {
    label: "Job in progress",
    badgeClassName:
      "bg-amber-100 text-amber-950 ring-1 ring-inset ring-amber-200/90",
  },
  REMAKE_IN_PROGRESS: {
    label: "Remake in progress",
    badgeClassName:
      "bg-orange-100 text-orange-950 ring-1 ring-inset ring-orange-200/90",
  },
  SHIPPED: {
    label: "Shipped",
    badgeClassName:
      "bg-emerald-100 text-emerald-950 ring-1 ring-inset ring-emerald-200/90",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClassName:
      "bg-zinc-200 text-zinc-900 ring-1 ring-inset ring-zinc-400/70",
  },
};

export function getKioskJobStatusDisplay(jobStatus: string): KioskJobStatusDisplay {
  const key = jobStatus.trim().toUpperCase();
  const found = KIOSK_JOB_STATUS_MAP[key];
  if (found) return found;
  const raw = jobStatus.trim() || "Unknown";
  return {
    label: raw,
    badgeClassName: BADGE_UNKNOWN_CLASS,
  };
}
