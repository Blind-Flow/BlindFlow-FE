import {
  CLIENT_JOB_PHASES,
  parseClientJobPhaseInput,
  type ClientJobPhase,
} from "@/constants/clientJobPhase";
import type {
  ClientJobListScope,
  ClientJobsSummaryResponse,
} from "@/types/clientJob";

// =============================================================================
// GET /client/jobs — scope · archive · summary badge
// =============================================================================

export const CLIENT_JOB_LIST_SCOPE = {
  ACTIVE: "active",
  ARCHIVE: "archive",
} as const satisfies Record<string, ClientJobListScope>;

/** Archive list — shipped / cancelled only */
export const CLIENT_JOB_ARCHIVE_PHASES = ["shipped", "cancelled"] as const;

export type ClientJobArchivePhase = (typeof CLIENT_JOB_ARCHIVE_PHASES)[number];

/** Active scope phase filter (shipped/cancelled 제외) */
export const CLIENT_JOB_ACTIVE_PHASES: readonly ClientJobPhase[] =
  CLIENT_JOB_PHASES.filter(
    (phase) => phase !== "shipped" && phase !== "cancelled"
  );

/** Archive jobs list — UI tab key (Phase C) */
export const CLIENT_JOBS_ARCHIVE_TAB_KEYS = [
  "all",
  "shipped",
  "cancelled",
] as const;

export type ClientJobsArchiveTabKey =
  (typeof CLIENT_JOBS_ARCHIVE_TAB_KEYS)[number];

export type ClientJobsArchiveFilteredTabKey = Exclude<
  ClientJobsArchiveTabKey,
  "all"
>;

export const CLIENT_JOBS_ARCHIVE_TAB_LABEL_BY_KEY: Record<
  ClientJobsArchiveTabKey,
  string
> = {
  all: "All",
  shipped: "Shipped",
  cancelled: "Cancelled",
};

/** GET /client/jobs?scope=archive 탭별 clientPhase (All은 생략) */
export function resolveClientJobsArchiveListPhase(
  tabKey: ClientJobsArchiveTabKey
): ClientJobArchivePhase | undefined {
  if (tabKey === "all") return undefined;
  return tabKey;
}

export function parseClientJobsArchiveTabKey(
  value: string | null | undefined
): ClientJobsArchiveTabKey {
  if (
    value &&
    CLIENT_JOBS_ARCHIVE_TAB_KEYS.includes(value as ClientJobsArchiveTabKey)
  ) {
    return value as ClientJobsArchiveTabKey;
  }
  return "all";
}

/**
 * Archive list default sort (Spring `sort` query).
 * Active scope: sort 생략 → BE default.
 */
export const CLIENT_JOB_LIST_ARCHIVE_DEFAULT_SORT = "updatedAt,desc" as const;

/** GET /client/jobs/summary — badge bucket keys */
export type ClientJobsSummaryFilterKey =
  | "all"
  | "pending"
  | "inProgress"
  | "invoiced"
  | "pickupScheduled"
  | "inTransit"
  | "remakeInProgress";

export const CLIENT_JOBS_SUMMARY_FILTER_LABEL: Record<
  ClientJobsSummaryFilterKey,
  string
> = {
  all: "All",
  pending: "Pending",
  inProgress: "In progress",
  invoiced: "Invoiced",
  pickupScheduled: "Pickup scheduled",
  inTransit: "In transit",
  remakeInProgress: "Remake in progress",
};

const ACTIVE_PHASE_SET = new Set<string>(CLIENT_JOB_ACTIVE_PHASES);

/** Active list URL `?phase=` — shipped/cancelled 제외 */
export function parseClientJobActivePhaseInput(
  raw: string | null | undefined
): ClientJobPhase | undefined {
  if (raw == null || raw === "") return undefined;
  const parsed = parseClientJobPhaseInput(raw);
  if (parsed == null || !ACTIVE_PHASE_SET.has(parsed)) return undefined;
  return parsed;
}

export function clientJobsSummaryKeyForPhase(
  phase: ClientJobPhase | undefined
): ClientJobsSummaryFilterKey {
  if (phase == null) return "all";
  switch (phase) {
    case "pending":
      return "pending";
    case "in_progress":
      return "inProgress";
    case "invoiced":
      return "invoiced";
    case "pickup_scheduled":
      return "pickupScheduled";
    case "in_transit":
      return "inTransit";
    case "remake_in_progress":
      return "remakeInProgress";
    default:
      return "all";
  }
}

export function clientJobsSummaryCount(
  summary: ClientJobsSummaryResponse | null | undefined,
  key: ClientJobsSummaryFilterKey
): number | null {
  if (summary == null) return null;
  return summary[key];
}

// =============================================================================
// Active jobs list — UI tab · sub-phase (Production / Pickup / In transit)
// =============================================================================

export const CLIENT_JOBS_ACTIVE_TAB_KEYS = [
  "all",
  "production",
  "pickup",
  "in_transit",
] as const;

export type ClientJobsActiveTabKey =
  (typeof CLIENT_JOBS_ACTIVE_TAB_KEYS)[number];

export const CLIENT_JOBS_PRODUCTION_SUB_PHASES = [
  "pending",
  "in_progress",
  "remake_in_progress",
] as const satisfies readonly ClientJobPhase[];

export type ClientJobsProductionSubPhase =
  (typeof CLIENT_JOBS_PRODUCTION_SUB_PHASES)[number];

export const CLIENT_JOBS_PICKUP_SUB_PHASES = [
  "invoiced",
  "pickup_scheduled",
] as const satisfies readonly ClientJobPhase[];

export type ClientJobsPickupSubPhase =
  (typeof CLIENT_JOBS_PICKUP_SUB_PHASES)[number];

export const CLIENT_JOBS_ACTIVE_TAB_LABEL: Record<
  ClientJobsActiveTabKey,
  string
> = {
  all: "All",
  production: "Production",
  pickup: "Pickup",
  in_transit: "In transit",
};

export const CLIENT_JOBS_PRODUCTION_SUB_LABEL: Record<
  ClientJobsProductionSubPhase,
  string
> = {
  pending: "Pending",
  in_progress: "In progress",
  remake_in_progress: "Remake",
};

export const CLIENT_JOBS_PICKUP_SUB_LABEL: Record<
  ClientJobsPickupSubPhase,
  string
> = {
  invoiced: "Invoiced",
  pickup_scheduled: "Scheduled",
};

/** Pickup → invoiced, Production → in_progress */
export const CLIENT_JOBS_ACTIVE_TAB_DEFAULT_SUB: Readonly<
  Record<"production" | "pickup", ClientJobPhase>
> = {
  production: "in_progress",
  pickup: "invoiced",
};

const PRODUCTION_SUB_SET = new Set<string>(CLIENT_JOBS_PRODUCTION_SUB_PHASES);
const PICKUP_SUB_SET = new Set<string>(CLIENT_JOBS_PICKUP_SUB_PHASES);

export function parseClientJobsActiveTabKey(
  value: string | null | undefined
): ClientJobsActiveTabKey {
  if (
    value &&
    CLIENT_JOBS_ACTIVE_TAB_KEYS.includes(value as ClientJobsActiveTabKey)
  ) {
    return value as ClientJobsActiveTabKey;
  }
  return "all";
}

export function isClientJobsProductionSubPhase(
  phase: ClientJobPhase
): phase is ClientJobsProductionSubPhase {
  return PRODUCTION_SUB_SET.has(phase);
}

export function isClientJobsPickupSubPhase(
  phase: ClientJobPhase
): phase is ClientJobsPickupSubPhase {
  return PICKUP_SUB_SET.has(phase);
}

export function activeTabForClientPhase(
  phase: ClientJobPhase
): ClientJobsActiveTabKey {
  if (isClientJobsProductionSubPhase(phase)) return "production";
  if (isClientJobsPickupSubPhase(phase)) return "pickup";
  if (phase === "in_transit") return "in_transit";
  return "all";
}

/** Active list URL `?phase=` — 현재 탭에 맞는 서브만 허용 */
export function parseClientJobsActiveSubPhase(
  tab: ClientJobsActiveTabKey,
  raw: string | null | undefined
): ClientJobPhase | undefined {
  const parsed = parseClientJobActivePhaseInput(raw);
  if (parsed == null) return undefined;
  if (tab === "production" && isClientJobsProductionSubPhase(parsed)) {
    return parsed;
  }
  if (tab === "pickup" && isClientJobsPickupSubPhase(parsed)) {
    return parsed;
  }
  return undefined;
}

/** GET /client/jobs?clientPhase=… — 탭·서브에서 단일 phase로 해석 */
export function resolveClientJobsActiveListPhase(
  tab: ClientJobsActiveTabKey,
  subPhase: ClientJobPhase | undefined
): ClientJobPhase | undefined {
  if (tab === "all") return undefined;
  if (tab === "in_transit") return "in_transit";
  if (tab === "production") {
    if (subPhase && isClientJobsProductionSubPhase(subPhase)) return subPhase;
    return CLIENT_JOBS_ACTIVE_TAB_DEFAULT_SUB.production;
  }
  if (tab === "pickup") {
    if (subPhase && isClientJobsPickupSubPhase(subPhase)) return subPhase;
    return CLIENT_JOBS_ACTIVE_TAB_DEFAULT_SUB.pickup;
  }
  return undefined;
}

export function clientJobsActiveTabCount(
  summary: ClientJobsSummaryResponse | null | undefined,
  tab: ClientJobsActiveTabKey
): number | null {
  if (summary == null) return null;
  switch (tab) {
    case "all":
      return summary.all;
    case "production":
      return (
        summary.pending + summary.inProgress + summary.remakeInProgress
      );
    case "pickup":
      return summary.invoiced + summary.pickupScheduled;
    case "in_transit":
      return summary.inTransit;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export function buildClientJobsActiveListQuery(input: {
  tab?: ClientJobsActiveTabKey;
  phase?: ClientJobPhase;
  page?: number;
}): string {
  const tab = input.tab ?? "all";
  const params = new URLSearchParams();
  if (tab !== "all") {
    params.set("tab", tab);
  }
  if (tab === "production" || tab === "pickup") {
    const resolved = resolveClientJobsActiveListPhase(tab, input.phase);
    if (resolved) {
      params.set("phase", resolved);
    }
  }
  const page = input.page ?? 0;
  if (page > 0) {
    params.set("page", String(page));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
