// =============================================================================
// Kiosk WS UX — status slugs for toast / blocking policy (Phase 2)
// =============================================================================

/** WS `toStatus` / `fromStatus` job slugs (JobStatusNormalizer) */
export const KIOSK_WS_JOB_STATUS_SLUG = {
  HOLD: "hold",
  CANCELLED: "cancelled",
  IN_PROGRESS: "in_progress",
  REMAKE_IN_PROGRESS: "remake_in_progress",
  SHIPPED: "shipped",
} as const;

/** WS step `toStatus` slugs — block in-progress work (Level B) */
export const KIOSK_WS_STEP_BLOCKING_TO_STATUS = new Set<string>([
  "completed",
  "hold",
]);

/**
 * STEP_PROGRESS_CHANGED START / COMPLETE from other kiosks (#337):
 * coalesce bursts into one silent reload (step detail + home list).
 */
export const KIOSK_STEP_PROGRESS_RELOAD_DEBOUNCE_MS = 1000;

/** Job `toStatus` slugs — full-screen block (Level C) when actively working */
export const KIOSK_WS_JOB_BLOCKING_TO_STATUS = new Set<string>([
  KIOSK_WS_JOB_STATUS_SLUG.HOLD,
  KIOSK_WS_JOB_STATUS_SLUG.CANCELLED,
]);

export function normalizeWsStatusSlug(
  value: string | undefined
): string | undefined {
  if (value == null) return undefined;
  const s = value.trim().toLowerCase();
  return s === "" ? undefined : s;
}

/** Job status that must block kiosk item/cutting work-list sessions. */
export function isKioskJobStatusWorkBlocking(
  jobStatus: string | null | undefined
): boolean {
  const slug = normalizeWsStatusSlug(jobStatus ?? undefined);
  return slug != null && KIOSK_WS_JOB_BLOCKING_TO_STATUS.has(slug);
}
