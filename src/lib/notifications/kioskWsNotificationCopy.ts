// =============================================================================
// Kiosk WS — FE toast copy (no title/body on WS payload)
// =============================================================================

import { normalizeWsStatusSlug } from "@/constants/kioskWsUx";
import type { WorkstationControlEvent } from "@/types/notification";

function jobRef(event: WorkstationControlEvent): string {
  if (event.jobNo?.trim()) return event.jobNo.trim();
  if (event.jobId != null) return `Job #${event.jobId}`;
  return "Job";
}

function stepRef(event: WorkstationControlEvent): string {
  if (event.stepName?.trim()) return event.stepName.trim();
  if (event.stepId != null) return `Step #${event.stepId}`;
  return "Step";
}

function statusPhrase(slug: string | undefined): string {
  const s = normalizeWsStatusSlug(slug);
  if (!s) return "updated";
  return s.replace(/_/g, " ");
}

function jobStatusChangedCopy(event: WorkstationControlEvent): {
  title: string;
  body: string;
} {
  const to = normalizeWsStatusSlug(event.toStatus);
  const title =
    to === "hold"
      ? "Job put on hold"
      : to === "cancelled"
        ? "Job cancelled"
        : to === "in_progress"
          ? "Job resumed"
          : to === "remake_in_progress"
            ? "Remake started"
            : "Job status updated";
  const from = statusPhrase(event.fromStatus);
  const toLabel = statusPhrase(event.toStatus);
  return {
    title,
    body: `${jobRef(event)} — ${from} → ${toLabel}`,
  };
}

export function formatKioskWsNotificationCopy(
  event: WorkstationControlEvent
): { title: string; body: string } {
  switch (event.eventType) {
    case "JOB_CONTENT_CHANGED":
      return {
        title: "Specification updated",
        body: `${jobRef(event)} · ${stepRef(event)}`,
      };
    case "JOB_STATUS_CHANGED":
      return jobStatusChangedCopy(event);
    case "STEP_ASSIGNED":
      return {
        title: "Step assigned",
        body: `${jobRef(event)} · ${stepRef(event)}`,
      };
    case "STEP_WORKSTATION_CHANGED":
      return {
        title: "Step moved to another workstation",
        body: stepRef(event),
      };
    case "STEP_REMOVED":
      return {
        title: "Step removed",
        body: stepRef(event),
      };
    case "STEP_STATUS_CHANGED":
      return {
        title: "Step updated from office",
        body: `${stepRef(event)} — ${statusPhrase(event.fromStatus)} → ${statusPhrase(event.toStatus)}`,
      };
    case "STEP_PROGRESS_CHANGED":
      return {
        title: "Completed on another kiosk",
        body: "This task was completed on another kiosk at this workstation. No further work is needed here.",
      };
    case "ISSUE_CREATED":
      return {
        title: "Issue reported",
        body: `${jobRef(event)}${event.issueId != null ? ` · Issue #${event.issueId}` : ""}`,
      };
    case "ISSUE_UPDATED":
      return {
        title: "Issue updated",
        body: `${jobRef(event)}${event.issueId != null ? ` · Issue #${event.issueId}` : ""}`,
      };
    default:
      return { title: "Workstation update", body: "" };
  }
}
