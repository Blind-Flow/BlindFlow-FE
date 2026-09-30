// =============================================================================
// Kiosk WS UX — resolve Level A / B / C per frozen Phase-2 spec
// =============================================================================

import {
  KIOSK_WS_JOB_BLOCKING_TO_STATUS,
  KIOSK_WS_STEP_BLOCKING_TO_STATUS,
  normalizeWsStatusSlug,
} from "@/constants/kioskWsUx";
import { formatKioskWsNotificationCopy } from "@/lib/notifications/kioskWsNotificationCopy";
import {
  isKioskActivelyWorking,
  isKioskWorkSessionOpen,
  stepIdFromKioskPathname,
  type KioskStepWorkSnapshot,
} from "@/lib/notifications/kioskStepWorkContext";
import type { WorkstationControlEvent } from "@/types/notification";

/** "none" = no toast / banner (same-workstation sync signals, #337). */
export type KioskWsUxLevel = "none" | "A" | "B" | "C";

export type KioskWsUxResult = {
  level: KioskWsUxLevel;
  title: string;
  body: string;
};

export type KioskWsUxContext = {
  pathname: string;
  workstationId: number | null;
  workSnapshot: KioskStepWorkSnapshot | null;
};

function matchesStepId(
  event: WorkstationControlEvent,
  stepId: number | null
): boolean {
  return stepId != null && event.stepId != null && event.stepId === stepId;
}

function isOnSameJobStepDetail(
  event: WorkstationControlEvent,
  ctx: KioskWsUxContext
): boolean {
  const routeStepId = stepIdFromKioskPathname(ctx.pathname);
  if (routeStepId == null) return false;
  if (event.stepId != null && event.stepId === routeStepId) return true;
  if (event.jobId == null) return false;
  return ctx.workSnapshot?.jobId === event.jobId;
}

function stepLeftCurrentWorkstation(
  event: WorkstationControlEvent,
  ctx: KioskWsUxContext
): boolean {
  if (event.eventType !== "STEP_WORKSTATION_CHANGED") return false;
  if (ctx.workstationId == null || event.previousWorkstationId == null) {
    return false;
  }
  if (event.previousWorkstationId !== ctx.workstationId) return false;
  const routeStepId = stepIdFromKioskPathname(ctx.pathname);
  return matchesStepId(event, routeStepId);
}

export function resolveKioskWsUx(
  event: WorkstationControlEvent,
  ctx: KioskWsUxContext
): KioskWsUxResult {
  const { title, body } = formatKioskWsNotificationCopy(event);
  const activelyWorking = isKioskActivelyWorking(ctx.pathname, ctx.workSnapshot);
  const toJobStatus = normalizeWsStatusSlug(event.toStatus);
  const toStepStatus = normalizeWsStatusSlug(event.toStatus);

  let level: KioskWsUxLevel = "A";

  switch (event.eventType) {
    case "JOB_STATUS_CHANGED":
      if (
        isKioskWorkSessionOpen(ctx.workSnapshot) &&
        isOnSameJobStepDetail(event, ctx) &&
        toJobStatus != null &&
        KIOSK_WS_JOB_BLOCKING_TO_STATUS.has(toJobStatus)
      ) {
        level = "C";
      }
      break;

    case "STEP_WORKSTATION_CHANGED":
      if (activelyWorking && stepLeftCurrentWorkstation(event, ctx)) {
        level = "C";
      }
      break;

    case "STEP_REMOVED": {
      const routeStepId = stepIdFromKioskPathname(ctx.pathname);
      if (matchesStepId(event, routeStepId)) {
        level = "C";
      }
      break;
    }

    case "STEP_STATUS_CHANGED":
      if (
        activelyWorking &&
        matchesStepId(event, stepIdFromKioskPathname(ctx.pathname)) &&
        toStepStatus != null &&
        KIOSK_WS_STEP_BLOCKING_TO_STATUS.has(toStepStatus)
      ) {
        level = "B";
      }
      break;

    case "STEP_PROGRESS_CHANGED":
      // Only COMPLETE on the step being viewed interrupts the worker (Level B).
      // START / ITEM_* are applied silently by the step screen.
      level =
        event.action === "COMPLETE" &&
        activelyWorking &&
        matchesStepId(event, stepIdFromKioskPathname(ctx.pathname))
          ? "B"
          : "none";
      break;

    case "CUTTING_PLAN_UPDATED":
      level = "none";
      break;

    default:
      break;
  }

  return { level, title, body };
}

export function blockingStepIdForEvent(
  event: WorkstationControlEvent,
  ctx: KioskWsUxContext
): number | null {
  return (
    event.stepId ??
    ctx.workSnapshot?.stepId ??
    stepIdFromKioskPathname(ctx.pathname)
  );
}
