// =============================================================================
// Notifications list query — shared Office / Kiosk / Client GET shape
// =============================================================================

import {
  NOTIFICATION_BADGE_PAGE_SIZE,
  NOTIFICATION_DEFAULT_PAGE,
  NOTIFICATION_DEFAULT_SIZE,
  NOTIFICATION_MAX_PAGE_SIZE,
} from "@/constants/notificationApi";
import type { GetNotificationsParams } from "@/types/notification";

export function clampNotificationPageSize(size: number | undefined): number {
  if (size == null || !Number.isFinite(size)) {
    return NOTIFICATION_DEFAULT_SIZE;
  }
  const n = Math.floor(size);
  if (n < 1) return NOTIFICATION_DEFAULT_SIZE;
  return Math.min(n, NOTIFICATION_MAX_PAGE_SIZE);
}

export function buildNotificationsQuery(
  params?: GetNotificationsParams
): string {
  const searchParams = new URLSearchParams();
  if (params?.unreadOnly === true) {
    searchParams.set("unreadOnly", "true");
  }
  const page = params?.page ?? NOTIFICATION_DEFAULT_PAGE;
  const size = clampNotificationPageSize(params?.size);
  searchParams.set("page", String(page));
  searchParams.set("size", String(size));
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

/** unreadOnly=true&page=0&size=1 — badge count via totalElements */
export const NOTIFICATION_BADGE_QUERY: GetNotificationsParams = {
  unreadOnly: true,
  page: NOTIFICATION_DEFAULT_PAGE,
  size: NOTIFICATION_BADGE_PAGE_SIZE,
};
