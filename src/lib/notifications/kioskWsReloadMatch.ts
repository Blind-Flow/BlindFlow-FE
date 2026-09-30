// =============================================================================
// Kiosk WS — A-reload: current page matches event payload (BE §6)
// =============================================================================

import type { WorkstationControlEvent } from "@/types/notification";

export type KioskReloadContext = {
  pathname: string;
  stepIdFromRoute: number | null;
  issueIdFromRoute: number | null;
  workstationId: number | null;
  /** Job bay panel focus — wired in Phase 4 */
  activeBayJobId: number | null;
};

function parsePositiveInt(value: string | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function kioskReloadContextFromPathname(
  pathname: string,
  workstationId: number | null,
  activeBayJobId: number | null = null
): KioskReloadContext {
  const stepMatch = pathname.match(/^\/kiosk\/steps\/(\d+)\/?$/);
  const issueMatch = pathname.match(/^\/kiosk\/issues\/(\d+)\/?$/);
  return {
    pathname,
    stepIdFromRoute: parsePositiveInt(stepMatch?.[1]),
    issueIdFromRoute: parsePositiveInt(issueMatch?.[1]),
    workstationId,
    activeBayJobId,
  };
}

function isKioskHomePath(pathname: string): boolean {
  return pathname === "/kiosk" || pathname === "/kiosk/";
}

function isKioskIssuesListPath(pathname: string): boolean {
  return pathname === "/kiosk/issues" || pathname === "/kiosk/issues/";
}

function isKioskBayPath(pathname: string): boolean {
  return pathname.startsWith("/kiosk/job-bay-assignments");
}

function matchesWorkstation(
  eventWs: number | undefined,
  ctxWs: number | null
): boolean {
  if (ctxWs == null) return false;
  if (eventWs == null) return true;
  return eventWs === ctxWs;
}

function matchesJob(
  event: WorkstationControlEvent,
  jobId: number | null | undefined
): boolean {
  if (jobId == null || event.jobId == null) return false;
  return event.jobId === jobId;
}

function matchesStepRoute(
  event: WorkstationControlEvent,
  ctx: KioskReloadContext
): boolean {
  if (ctx.stepIdFromRoute == null) return false;
  if (event.stepId != null && event.stepId === ctx.stepIdFromRoute) {
    return true;
  }
  return false;
}

function reloadHome(ctx: KioskReloadContext, event: WorkstationControlEvent): boolean {
  if (!isKioskHomePath(ctx.pathname)) return false;
  switch (event.eventType) {
    case "JOB_CONTENT_CHANGED":
    case "JOB_STATUS_CHANGED":
      return matchesWorkstation(event.workstationId, ctx.workstationId);
    case "STEP_ASSIGNED":
    case "STEP_REMOVED":
    case "STEP_STATUS_CHANGED":
      return matchesWorkstation(event.workstationId, ctx.workstationId);
    case "STEP_PROGRESS_CHANGED":
      // Home shows only the step status badge — item checks don't change it.
      if (event.action === "ITEM_DONE" || event.action === "ITEM_UNDONE") {
        return false;
      }
      return matchesWorkstation(event.workstationId, ctx.workstationId);
    case "STEP_WORKSTATION_CHANGED":
      return (
        matchesWorkstation(event.workstationId, ctx.workstationId) ||
        matchesWorkstation(event.previousWorkstationId, ctx.workstationId)
      );
    case "ISSUE_CREATED":
    case "ISSUE_UPDATED":
      return event.jobId != null;
    default:
      return false;
  }
}

function reloadStepDetail(
  ctx: KioskReloadContext,
  event: WorkstationControlEvent
): boolean {
  if (ctx.stepIdFromRoute == null) return false;
  switch (event.eventType) {
    case "JOB_STATUS_CHANGED":
      if (matchesStepRoute(event, ctx)) return true;
      if (event.stepId == null && event.jobId != null) return true;
      return false;
    case "JOB_CONTENT_CHANGED":
    case "STEP_PROGRESS_CHANGED":
      return event.stepId != null && event.stepId === ctx.stepIdFromRoute;
    case "CUTTING_PLAN_UPDATED":
      // Section-scoped (no stepId) — the step screen matches its own sectionId.
      return event.sectionId != null;
    case "STEP_ASSIGNED":
    case "STEP_REMOVED":
    case "STEP_STATUS_CHANGED":
      return matchesStepRoute(event, ctx);
    case "STEP_WORKSTATION_CHANGED":
      return (
        matchesStepRoute(event, ctx) ||
        matchesWorkstation(event.workstationId, ctx.workstationId) ||
        matchesWorkstation(event.previousWorkstationId, ctx.workstationId)
      );
    case "ISSUE_CREATED":
    case "ISSUE_UPDATED":
      if (event.stepId != null && event.stepId === ctx.stepIdFromRoute) {
        return true;
      }
      return event.issueId != null;
    default:
      return false;
  }
}

function reloadIssues(ctx: KioskReloadContext, event: WorkstationControlEvent): boolean {
  if (
    !isKioskIssuesListPath(ctx.pathname) &&
    ctx.issueIdFromRoute == null
  ) {
    return false;
  }
  if (event.eventType !== "ISSUE_CREATED" && event.eventType !== "ISSUE_UPDATED") {
    return false;
  }
  if (ctx.issueIdFromRoute != null && event.issueId === ctx.issueIdFromRoute) {
    return true;
  }
  return isKioskIssuesListPath(ctx.pathname);
}

function reloadBay(ctx: KioskReloadContext, event: WorkstationControlEvent): boolean {
  if (!isKioskBayPath(ctx.pathname)) return false;
  if (event.eventType !== "JOB_CONTENT_CHANGED" && event.eventType !== "JOB_STATUS_CHANGED") {
    return false;
  }
  return event.jobId != null;
}

/**
 * Cutting map: JOB_CONTENT_CHANGED must not reload (BE §6).
 */
export function shouldReloadKioskPage(
  event: WorkstationControlEvent,
  ctx: KioskReloadContext
): boolean {
  if (reloadHome(ctx, event)) return true;
  if (reloadStepDetail(ctx, event)) return true;
  if (reloadIssues(ctx, event)) return true;
  if (reloadBay(ctx, event)) return true;
  return false;
}

export const KIOSK_WS_RELOAD_EVENT = "blindflow:kiosk-ws-reload";

export type KioskWsReloadEventDetail = {
  event: WorkstationControlEvent;
};

export function dispatchKioskWsReload(event: WorkstationControlEvent): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<KioskWsReloadEventDetail>(KIOSK_WS_RELOAD_EVENT, {
      detail: { event },
    })
  );
}
