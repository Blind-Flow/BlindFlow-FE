// =============================================================================
// Office WS — OfficeNotificationEvent → toast + badge refetch
// =============================================================================

import {
  isNotificationCategory,
  isOfficeWsNotificationCategory,
} from "@/constants/notificationCategory";
import type { OfficeNotificationEvent } from "@/types/notification";

export function parseOfficeNotificationEvent(
  raw: unknown
): OfficeNotificationEvent | null {
  if (raw == null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const category = o.category;
  if (typeof category !== "string" || !isNotificationCategory(category)) {
    return null;
  }
  if (typeof o.title !== "string" || typeof o.body !== "string") {
    return null;
  }
  if (typeof o.occurredAt !== "string") return null;
  const payload = o.payload;
  return {
    category,
    occurredAt: o.occurredAt,
    title: o.title,
    body: o.body,
    payload:
      payload != null && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as OfficeNotificationEvent["payload"])
        : null,
  };
}

/**
 * BE only publishes 9 categories on Office WS; unknown categories are ignored.
 */
export function handleOfficeWsMessage(
  event: OfficeNotificationEvent,
  handlers: {
    onBadgeRefetch: () => void;
    onToast?: (event: OfficeNotificationEvent) => void;
    /** 대화 메시지(#354)는 알림함에 없어서 벨 배지와 무관 — 토스트·배지는 대화 위젯이 처리 */
    onConversationMessage?: (event: OfficeNotificationEvent) => void;
  }
): void {
  if (!isOfficeWsNotificationCategory(event.category)) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[office-ws] unexpected category:", event.category);
    }
    return;
  }
  if (event.category === "CONVERSATION_CLIENT_MESSAGE") {
    handlers.onConversationMessage?.(event);
    return;
  }
  handlers.onToast?.(event);
  handlers.onBadgeRefetch();
}
