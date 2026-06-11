// =============================================================================
// WorkstationControlEventType — Kiosk WS only (8 published + 1 dead)
// =============================================================================

export const WORKSTATION_CONTROL_EVENT_TYPES_PUBLISHED = [
  "JOB_CONTENT_CHANGED",
  "JOB_STATUS_CHANGED",
  "STEP_ASSIGNED",
  "STEP_WORKSTATION_CHANGED",
  "STEP_REMOVED",
  "STEP_STATUS_CHANGED",
  "ISSUE_CREATED",
  "ISSUE_UPDATED",
] as const;

/** Enum exists; BE does not dispatch — FE ignores */
export const WORKSTATION_CONTROL_EVENT_TYPE_DEAD = [
  "PICKUP_SCHEDULE_REQUEST_FROM_CLIENT",
] as const;

export const WORKSTATION_CONTROL_EVENT_TYPES = [
  ...WORKSTATION_CONTROL_EVENT_TYPES_PUBLISHED,
  ...WORKSTATION_CONTROL_EVENT_TYPE_DEAD,
] as const;

export type WorkstationControlEventType =
  (typeof WORKSTATION_CONTROL_EVENT_TYPES)[number];

export type WorkstationControlEventTypePublished =
  (typeof WORKSTATION_CONTROL_EVENT_TYPES_PUBLISHED)[number];

const PUBLISHED_SET = new Set<string>(
  WORKSTATION_CONTROL_EVENT_TYPES_PUBLISHED
);

export function isWorkstationControlEventTypePublished(
  value: string
): value is WorkstationControlEventTypePublished {
  return PUBLISHED_SET.has(value);
}

const ALL_SET = new Set<string>(WORKSTATION_CONTROL_EVENT_TYPES);

export function isWorkstationControlEventType(
  value: string
): value is WorkstationControlEventType {
  return ALL_SET.has(value);
}
