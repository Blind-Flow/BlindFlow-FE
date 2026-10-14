// =============================================================================
// 대화 메시지 조회 query string — Client·Office 공통
// =============================================================================

import type { ConversationMessagesQuery } from "@/types/conversation";

export function buildConversationMessagesQuery(
  query?: ConversationMessagesQuery
): string {
  if (query?.beforeId != null && query?.afterId != null) {
    // BE가 400(CONVERSATION400_CURSOR)으로 막는 조합 — 호출부 버그라 바로 드러나게 함
    throw new Error("beforeId and afterId cannot be used together.");
  }
  const searchParams = new URLSearchParams();
  if (query?.beforeId != null) searchParams.set("beforeId", String(query.beforeId));
  if (query?.afterId != null) searchParams.set("afterId", String(query.afterId));
  if (query?.size != null) searchParams.set("size", String(query.size));
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}
