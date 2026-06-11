// =============================================================================
// Office — /office/notifications
// =============================================================================

import { buildNotificationsQuery } from "@/lib/notifications/notificationQuery";
import { officeFetcher } from "./office";
import type {
  GetNotificationsParams,
  NotificationListItemResponse,
  NotificationReadAllResult,
  NotificationsPageResponse,
} from "@/types/notification";

const BASE = "/office/notifications";

export function getOfficeNotifications(
  params?: GetNotificationsParams
): Promise<NotificationsPageResponse> {
  return officeFetcher<NotificationsPageResponse>(
    `${BASE}${buildNotificationsQuery(params)}`
  );
}

export function patchOfficeNotificationRead(
  notificationId: number
): Promise<NotificationListItemResponse> {
  return officeFetcher<NotificationListItemResponse>(
    `${BASE}/${notificationId}/read`,
    { method: "PATCH" }
  );
}

export function postOfficeNotificationsReadAll(): Promise<NotificationReadAllResult> {
  return officeFetcher<NotificationReadAllResult>(`${BASE}/read-all`, {
    method: "POST",
  });
}
