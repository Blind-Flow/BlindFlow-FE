// =============================================================================
// Notifications — inbox click deep links (REST category + payload)
// =============================================================================

import { isNotificationCategory } from "@/constants/notificationCategory";
import type { NotificationCategory } from "@/constants/notificationCategory";
import { buildOfficePickupQueueHref } from "@/lib/office/officePickupQueueHref";
import type { NotificationPayload } from "@/types/notification";

export type NotificationApp = "office" | "kiosk" | "client";

export type NotificationDeepLink = {
  href: string;
};

function payloadJobId(
  payload: NotificationPayload | null | undefined,
  topLevelJobId: number | null | undefined
): number | null {
  if (payload?.jobId != null && Number.isFinite(payload.jobId)) {
    return payload.jobId;
  }
  if (topLevelJobId != null && Number.isFinite(topLevelJobId)) {
    return topLevelJobId;
  }
  return null;
}

function officeDeepLink(
  category: NotificationCategory,
  payload: NotificationPayload | null,
  jobId: number | null
): NotificationDeepLink | null {
  const issueId = payload?.issueId;
  const pickupRequestId = payload?.pickupRequestId;

  if (category.startsWith("PICKUP_")) {
    if (pickupRequestId != null && Number.isFinite(pickupRequestId)) {
      return {
        href: buildOfficePickupQueueHref({
          pickupJobId: jobId ?? undefined,
          pickupRequestId,
        }),
      };
    }
    if (jobId != null) {
      return { href: buildOfficePickupQueueHref({ pickupJobId: jobId }) };
    }
    return { href: "/office/pickup-requests" };
  }

  if (issueId != null && Number.isFinite(issueId)) {
    return { href: `/office/issues/${issueId}` };
  }

  if (jobId != null) {
    return { href: `/office/jobs/${jobId}` };
  }

  if (
    category.startsWith("ISSUE_") ||
    category.startsWith("JOB_") ||
    category.startsWith("STEP_") ||
    category.startsWith("INVOICE_")
  ) {
    return null;
  }

  return null;
}

function clientDeepLink(
  category: NotificationCategory,
  payload: NotificationPayload | null,
  jobId: number | null
): NotificationDeepLink | null {
  if (jobId != null) {
    return { href: `/client/jobs/${jobId}` };
  }

  if (
    category.startsWith("PICKUP_") ||
    category.startsWith("JOB_") ||
    category.startsWith("INVOICE_")
  ) {
    return null;
  }

  return null;
}

function kioskDeepLink(
  payload: NotificationPayload | null,
  jobId: number | null
): NotificationDeepLink | null {
  const issueId = payload?.issueId;
  const stepId = payload?.stepId;

  if (issueId != null && Number.isFinite(issueId)) {
    return { href: `/kiosk/issues/${issueId}` };
  }

  if (stepId != null && Number.isFinite(stepId)) {
    return { href: `/kiosk/steps/${stepId}` };
  }

  if (jobId != null) {
    return { href: "/kiosk" };
  }

  return null;
}

/**
 * Resolves navigation target for notification list click.
 * Returns null when payload lacks ids for a safe route.
 */
export function notificationDeepLink(
  app: NotificationApp,
  category: string,
  payload: NotificationPayload | null | undefined,
  topLevelJobId?: number | null
): NotificationDeepLink | null {
  if (!isNotificationCategory(category)) {
    return null;
  }

  const jobId = payloadJobId(payload ?? null, topLevelJobId ?? null);
  const p = payload ?? null;

  if (app === "office") {
    return officeDeepLink(category, p, jobId);
  }

  if (app === "client") {
    return clientDeepLink(category, p, jobId);
  }

  return kioskDeepLink(p, jobId);
}
