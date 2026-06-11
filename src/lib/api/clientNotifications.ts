// =============================================================================
// Client — /client/notifications (client portal Bearer)
// =============================================================================

import { buildNotificationsQuery } from "@/lib/notifications/notificationQuery";
import { clientFetcher } from "./clientFetcher";
import type {
  GetNotificationsParams,
  NotificationListItemResponse,
  NotificationReadAllResult,
  NotificationsPageResponse,
} from "@/types/notification";

const BASE = "/client/notifications";

export function getClientNotifications(
  params?: GetNotificationsParams
): Promise<NotificationsPageResponse> {
  return clientFetcher<NotificationsPageResponse>(
    `${BASE}${buildNotificationsQuery(params)}`
  );
}

export function patchClientNotificationRead(
  notificationId: number
): Promise<NotificationListItemResponse> {
  return clientFetcher<NotificationListItemResponse>(
    `${BASE}/${notificationId}/read`,
    { method: "PATCH" }
  );
}

export function postClientNotificationsReadAll(): Promise<NotificationReadAllResult> {
  return clientFetcher<NotificationReadAllResult>(`${BASE}/read-all`, {
    method: "POST",
  });
}
