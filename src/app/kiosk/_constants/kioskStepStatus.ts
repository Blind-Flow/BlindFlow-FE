/**
 * Kiosk `stepStatus` → English label + badge (Tailwind).
 * Keys match server {@link JOB_SECTION_STEP_STATUS} / `StepDetailDto.status`
 * (uppercase). Unknown values use the raw string + neutral styling.
 */

import { JOB_SECTION_STEP_STATUS } from "@/constants/jobSectionStepOffice";

export interface KioskStepStatusDisplay {
  label: string;
  badgeClassName: string;
}

/** Canonical values returned by `/kiosk/steps` (same as office step DTO). */
export const KIOSK_STEP_STATUS_VALUES = Object.values(
  JOB_SECTION_STEP_STATUS
) as readonly string[];

const BADGE_UNKNOWN_CLASS =
  "bg-slate-200 text-slate-800 ring-1 ring-inset ring-slate-300/80";

/** Uppercase API keys — aligned with `JOB_SECTION_STEP_STATUS` + office card colors */
const KIOSK_STEP_STATUS_MAP: Record<string, KioskStepStatusDisplay> = {
  [JOB_SECTION_STEP_STATUS.PENDING]: {
    label: "Pending",
    badgeClassName:
      "bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-200/90",
  },
  [JOB_SECTION_STEP_STATUS.IN_PROGRESS]: {
    label: "In progress",
    badgeClassName:
      "bg-amber-100 text-amber-950 ring-1 ring-inset ring-amber-200/90",
  },
  [JOB_SECTION_STEP_STATUS.HOLD]: {
    label: "Hold",
    badgeClassName:
      "bg-violet-100 text-violet-950 ring-1 ring-inset ring-violet-200/90",
  },
  [JOB_SECTION_STEP_STATUS.COMPLETED]: {
    label: "Completed",
    badgeClassName:
      "bg-emerald-100 text-emerald-950 ring-1 ring-inset ring-emerald-200/90",
  },
};

export function getKioskStepStatusDisplay(
  stepStatus: string
): KioskStepStatusDisplay {
  const key = stepStatus.trim().toUpperCase();
  const found = KIOSK_STEP_STATUS_MAP[key];
  if (found) return found;
  const raw = stepStatus.trim() || "Unknown";
  return {
    label: raw,
    badgeClassName: BADGE_UNKNOWN_CLASS,
  };
}
