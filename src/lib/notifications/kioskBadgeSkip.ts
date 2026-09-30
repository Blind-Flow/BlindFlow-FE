// =============================================================================
// Kiosk WS — when to skip inbox badge refetch (Phase 1+)
// =============================================================================

import { KIOSK_WS_SILENT_EVENT_TYPES } from "@/constants/workstationControlEventType";
import type { WorkstationControlEvent } from "@/types/notification";

/** JobStatusNormalizer slugs on WS payload */
export const JOB_STATUS_SLUG_SHIPPED = "shipped";
export const JOB_STATUS_SLUG_REMAKE_IN_PROGRESS = "remake_in_progress";

/**
 * STEP_STATUS_CHANGED — no Kiosk inbox row (STEP_OFFICE_CORRECTED path).
 * shipped → remake_in_progress — no inbox (JOB_REMAKE_STARTED); reload may still run.
 * STEP_PROGRESS_CHANGED / CUTTING_PLAN_UPDATED — never stored in inbox (#337).
 */
export function shouldSkipKioskBadgeRefetch(
  event: Pick<
    WorkstationControlEvent,
    "eventType" | "fromStatus" | "toStatus"
  >
): boolean {
  if (event.eventType === "STEP_STATUS_CHANGED") {
    return true;
  }
  if (KIOSK_WS_SILENT_EVENT_TYPES.has(event.eventType)) {
    return true;
  }
  if (
    event.eventType === "JOB_STATUS_CHANGED" &&
    event.fromStatus === JOB_STATUS_SLUG_SHIPPED &&
    event.toStatus === JOB_STATUS_SLUG_REMAKE_IN_PROGRESS
  ) {
    return true;
  }
  return false;
}
