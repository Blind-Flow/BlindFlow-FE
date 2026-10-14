// =============================================================================
// Office — /office/conversations (방이 Client당 1개라 clientId로 식별)
// =============================================================================

import { officeFetcher } from "./office";
import { buildConversationMessagesQuery } from "@/lib/conversation/conversationQuery";
import type { PageResponse } from "@/types/api";
import type {
  ConversationBadgeResponse,
  ConversationMessageListResponse,
  ConversationMessageResponse,
  ConversationMessagesQuery,
  OfficeConversationListItemResponse,
} from "@/types/conversation";

const BASE = "/office/conversations";

export interface GetOfficeConversationsParams {
  clientId?: number;
  page?: number; // 0-based
  size?: number; // BE 기본 20, 최대 100
}

export function getOfficeConversations(
  params?: GetOfficeConversationsParams
): Promise<PageResponse<OfficeConversationListItemResponse>> {
  const searchParams = new URLSearchParams();
  if (params?.clientId != null) searchParams.set("clientId", String(params.clientId));
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  const qs = searchParams.toString();
  return officeFetcher<PageResponse<OfficeConversationListItemResponse>>(
    qs ? `${BASE}?${qs}` : BASE
  );
}

/** 응답에 담긴 메시지까지 Office 전체 읽음 처리됨(beforeId 조회 제외). 방이 없으면 빈 목록 */
export function getOfficeConversationMessages(
  clientId: number,
  query?: ConversationMessagesQuery
): Promise<ConversationMessageListResponse> {
  return officeFetcher<ConversationMessageListResponse>(
    `${BASE}/${clientId}/messages${buildConversationMessagesQuery(query)}`
  );
}

/** 방이 없으면 만든다(Office가 먼저 시작). 읽음 위치는 바꾸지 않음 */
export function postOfficeConversationMessage(
  clientId: number,
  content: string
): Promise<ConversationMessageResponse> {
  return officeFetcher<ConversationMessageResponse>(`${BASE}/${clientId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function getOfficeConversationBadge(): Promise<ConversationBadgeResponse> {
  return officeFetcher<ConversationBadgeResponse>(`${BASE}/badge`);
}
