// =============================================================================
// Notifications API — user-facing error messages
// =============================================================================

import { NOTIFICATION_ERROR_CODES } from "@/constants/notificationApi";
import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import { KioskApiError } from "@/lib/api/kioskFetcher";
import { OfficeApiError } from "@/lib/api/office";

const NOTIFICATION_ERROR_MESSAGES: Record<string, string> = {
  [NOTIFICATION_ERROR_CODES.NOT_FOUND]:
    "This notification was not found or is no longer available.",
};

export function notificationErrorMessage(error: unknown): string {
  if (
    error instanceof OfficeApiError ||
    error instanceof KioskApiError ||
    error instanceof ClientPortalApiError
  ) {
    return (
      NOTIFICATION_ERROR_MESSAGES[error.code] ??
      error.message ??
      "Request failed."
    );
  }
  if (error instanceof Error) return error.message;
  return "Request failed.";
}

export function isNotificationNotFoundError(error: unknown): boolean {
  return (
    (error instanceof OfficeApiError ||
      error instanceof KioskApiError ||
      error instanceof ClientPortalApiError) &&
    error.code === NOTIFICATION_ERROR_CODES.NOT_FOUND
  );
}
