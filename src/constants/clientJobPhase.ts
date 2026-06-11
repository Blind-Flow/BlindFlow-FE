/**
 * Allowed values for GET /client/jobs?clientPhase=… (server: trim, lowercase, matches enum).
 * Unknown values → 400.
 */
export const CLIENT_JOB_PHASES = [
  "pending",
  "in_progress",
  "invoiced",
  "pickup_scheduled",
  "in_transit",
  "shipped",
  "cancelled",
  "remake_in_progress",
] as const;

export type ClientJobPhase = (typeof CLIENT_JOB_PHASES)[number];

/** Short labels for list/filter UI */
export const CLIENT_JOB_PHASE_LABEL: Record<ClientJobPhase, string> = {
  pending: "Pending",
  in_progress: "In progress",
  invoiced: "Invoiced",
  pickup_scheduled: "Pickup scheduled",
  in_transit: "In transit",
  shipped: "Shipped",
  cancelled: "Cancelled",
  remake_in_progress: "Remake in progress",
};

const PHASE_SET = new Set<string>(CLIENT_JOB_PHASES);

export function isClientJobPhase(value: string): value is ClientJobPhase {
  return PHASE_SET.has(value);
}

/** After trim + lowercase: return phase if allowed, else null */
export function parseClientJobPhaseInput(raw: string): ClientJobPhase | null {
  const v = raw.trim().toLowerCase();
  return isClientJobPhase(v) ? v : null;
}
