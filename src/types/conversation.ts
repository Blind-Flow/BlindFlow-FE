// =============================================================================
// Client↔Office 대화방 (BE #354) — 회사당 방 1개, 메시지는 텍스트만
// =============================================================================

export type ConversationAuthorType = "CLIENT" | "OFFICE";

// 메시지 1건. 말풍선 방향은 authorType, 같은 편이 여럿이면 authorName으로 구분
export interface ConversationMessageResponse {
  id: number; // 저장 순서 = 화면 순서
  authorType: ConversationAuthorType;
  authorName: string;
  content: string;
  createdAt: string; // ISO local datetime (TZ 없음)
}

// GET .../messages
export interface ConversationMessageListResponse {
  messages: ConversationMessageResponse[]; // id 오름차순(오래된 → 최신)
  // 요청한 방향 기준 — 최신/beforeId: 더 오래된 메시지가 남았는지, afterId: 더 새로운 메시지가 남았는지
  hasMore: boolean;
}

// beforeId·afterId는 동시에 쓸 수 없음 (CONVERSATION400_CURSOR)
export interface ConversationMessagesQuery {
  beforeId?: number;
  afterId?: number;
  size?: number;
}

export interface ConversationMessageCreateRequest {
  content: string; // 1~2000자
}

// GET .../badge — Client: 안 읽은 Office 메시지 수, Office: 모든 방의 안 읽은 Client 메시지 수 합계
export interface ConversationBadgeResponse {
  count: number;
}

// GET /office/conversations — last_message_at desc
export interface OfficeConversationListItemResponse {
  clientId: number; // 방이 Client당 1개라 clientId로 방을 식별
  clientName: string;
  lastMessagePreview: string; // 앞 100자
  lastMessageAuthorType: ConversationAuthorType; // CLIENT면 "답장 대기" 표시
  lastMessageAt: string;
  unreadCount: number; // Office 전체 공유 기준
}
