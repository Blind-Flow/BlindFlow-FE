// =============================================================================
// Kiosk — /kiosk/notifications (X-Kiosk-Device-Code + device Bearer)
// =============================================================================

import { buildNotificationsQuery } from "@/lib/notifications/notificationQuery";
import { kioskFetcher } from "./kioskFetcher";
import type {
  GetNotificationsParams,
  NotificationListItemResponse,
  NotificationReadAllResult,
  NotificationsPageResponse,
} from "@/types/notification";

const BASE = "/kiosk/notifications";

export function getKioskNotifications(
  params?: GetNotificationsParams
): Promise<NotificationsPageResponse> {
  return kioskFetcher<NotificationsPageResponse>(
    `${BASE}${buildNotificationsQuery(params)}`
  );
}

export function patchKioskNotificationRead(
  notificationId: number
): Promise<NotificationListItemResponse> {
  return kioskFetcher<NotificationListItemResponse>(
    `${BASE}/${notificationId}/read`,
    { method: "PATCH" }
  );
}

export function postKioskNotificationsReadAll(): Promise<NotificationReadAllResult> {
  return kioskFetcher<NotificationReadAllResult>(`${BASE}/read-all`, {
    method: "POST",
  });
}
