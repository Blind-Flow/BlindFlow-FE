// =============================================================================
// Notifications — unread badge count from list API
// =============================================================================

import { NOTIFICATION_BADGE_QUERY } from "@/lib/notifications/notificationQuery";
import type { NotificationsPageResponse } from "@/types/notification";

export function unreadCountFromNotificationsPage(
  page: NotificationsPageResponse | null | undefined
): number {
  if (page == null) return 0;
  const n = page.totalElements;
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

export type FetchNotificationsPageFn = (
  params?: typeof NOTIFICATION_BADGE_QUERY
) => Promise<NotificationsPageResponse>;

/** GET ?unreadOnly=true&page=0&size=1 → result.totalElements */
export async function fetchUnreadNotificationCount(
  fetchPage: FetchNotificationsPageFn
): Promise<number> {
  const page = await fetchPage(NOTIFICATION_BADGE_QUERY);
  return unreadCountFromNotificationsPage(page);
}
