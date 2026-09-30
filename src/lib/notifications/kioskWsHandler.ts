// =============================================================================
// Kiosk WS — WorkstationControlEvent → badge + reload signal
// =============================================================================

import {
  isStepProgressAction,
  isWorkstationControlEventTypePublished,
} from "@/constants/workstationControlEventType";
import { getKioskDeviceCode } from "@/lib/kiosk/kioskCredentials";
import { shouldSkipKioskBadgeRefetch } from "@/lib/notifications/kioskBadgeSkip";
import type { WorkstationControlEvent } from "@/types/notification";

const JOB_CONTENT_DEBOUNCE_MS = 400;

let jobContentDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function clearJobContentDebounce(): void {
  if (jobContentDebounceTimer != null) {
    clearTimeout(jobContentDebounceTimer);
    jobContentDebounceTimer = null;
  }
}

function scheduleJobContentDebounced(fn: () => void): void {
  clearJobContentDebounce();
  jobContentDebounceTimer = setTimeout(() => {
    jobContentDebounceTimer = null;
    fn();
  }, JOB_CONTENT_DEBOUNCE_MS);
}

export function parseWorkstationControlEvent(
  raw: unknown
): WorkstationControlEvent | null {
  if (raw == null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const eventType = o.eventType;
  if (
    typeof eventType !== "string" ||
    !isWorkstationControlEventTypePublished(eventType)
  ) {
    return null;
  }
  if (typeof o.occurredAt !== "string") return null;

  const num = (k: string): number | undefined => {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    return undefined;
  };
  const str = (k: string): string | undefined => {
    const v = o[k];
    return typeof v === "string" ? v : undefined;
  };

  return {
    eventType,
    occurredAt: o.occurredAt,
    jobId: num("jobId"),
    jobNo: str("jobNo"),
    fromStatus: str("fromStatus"),
    toStatus: str("toStatus"),
    stepId: num("stepId"),
    stepName: str("stepName"),
    workstationId: num("workstationId"),
    previousWorkstationId: num("previousWorkstationId"),
    issueId: num("issueId"),
    itemId: o.itemId === null ? null : num("itemId"),
    action: isStepProgressAction(o.action) ? o.action : undefined,
    sectionId: num("sectionId"),
    stepStatus: str("stepStatus"),
    version: num("version"),
    originDeviceCode: str("originDeviceCode"),
    planStatus: str("planStatus"),
    planUpdatedAt: str("planUpdatedAt"),
  };
}

/** This kiosk already applied the change from its own HTTP response. */
export function isOwnKioskEvent(
  event: Pick<WorkstationControlEvent, "originDeviceCode">,
  ownDeviceCode: string | null
): boolean {
  return (
    event.originDeviceCode != null &&
    ownDeviceCode != null &&
    event.originDeviceCode === ownDeviceCode
  );
}

export function handleKioskWsMessage(
  event: WorkstationControlEvent,
  handlers: {
    onBadgeRefetch: () => void;
    onReload: (event: WorkstationControlEvent) => void;
    onUx?: (event: WorkstationControlEvent) => void;
  }
): void {
  if (isOwnKioskEvent(event, getKioskDeviceCode())) {
    return;
  }

  const run = () => {
    handlers.onUx?.(event);
    handlers.onReload(event);
    if (!shouldSkipKioskBadgeRefetch(event)) {
      handlers.onBadgeRefetch();
    }
  };

  if (event.eventType === "JOB_CONTENT_CHANGED") {
    scheduleJobContentDebounced(run);
    return;
  }

  run();
}

/** Call on provider unmount to avoid stray debounced callbacks */
export function resetKioskWsHandlerDebounce(): void {
  clearJobContentDebounce();
}
