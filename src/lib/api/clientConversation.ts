// =============================================================================
// Client portal — /client/conversation (우리 회사 방 1개라 단수형)
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import { buildConversationMessagesQuery } from "@/lib/conversation/conversationQuery";
import type {
  ConversationBadgeResponse,
  ConversationMessageListResponse,
  ConversationMessageResponse,
  ConversationMessagesQuery,
} from "@/types/conversation";

const BASE = "/client/conversation";

/** 응답에 담긴 메시지까지 읽음 처리됨(beforeId 조회 제외). 방이 없으면 빈 목록 */
export function getClientConversationMessages(
  query?: ConversationMessagesQuery
): Promise<ConversationMessageListResponse> {
  return clientFetcher<ConversationMessageListResponse>(
    `${BASE}/messages${buildConversationMessagesQuery(query)}`
  );
}

/** 방이 없으면 만든다. 읽음 위치는 바꾸지 않음 */
export function postClientConversationMessage(
  content: string
): Promise<ConversationMessageResponse> {
  return clientFetcher<ConversationMessageResponse>(`${BASE}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function getClientConversationBadge(): Promise<ConversationBadgeResponse> {
  return clientFetcher<ConversationBadgeResponse>(`${BASE}/badge`);
}
