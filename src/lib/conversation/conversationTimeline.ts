// =============================================================================
// 대화 메시지 목록 병합 규칙 (순수 함수) — useConversationMessages가 사용
//
// - 순서 기준은 메시지 id(저장 순서). 화면 목록은 항상 id 기준 중복 제거 + 오름차순 정렬
// - lastFetchedId는 GET으로 받은 메시지의 최대 id만 반영. POST로 받은 내 메시지 id를 afterId로 쓰면
//   그보다 id가 작은 상대 메시지(아직 못 받은 것)를 영영 놓친다
// =============================================================================

import type {
  ConversationMessageListResponse,
  ConversationMessageResponse,
} from "@/types/conversation";

export interface ConversationTimeline {
  messages: ConversationMessageResponse[]; // id 오름차순, 중복 없음
  lastFetchedId: number | null; // GET으로 받은 최대 id. 폴링 afterId로만 사용
  hasOlder: boolean; // 위로 스크롤해 더 불러올 메시지가 있는지
}

export const EMPTY_CONVERSATION_TIMELINE: ConversationTimeline = {
  messages: [],
  lastFetchedId: null,
  hasOlder: false,
};

/** 최신 조회(파라미터 없음) / 이전 메시지(beforeId) / 새 메시지(afterId) */
export type ConversationFetchDirection = "latest" | "older" | "newer";

/** id 기준 중복 제거(같은 id는 나중에 받은 것) + id 오름차순 */
export function mergeConversationMessages(
  current: readonly ConversationMessageResponse[],
  incoming: readonly ConversationMessageResponse[]
): ConversationMessageResponse[] {
  if (incoming.length === 0) return [...current];
  const byId = new Map<number, ConversationMessageResponse>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function maxMessageId(messages: readonly ConversationMessageResponse[]): number | null {
  let max: number | null = null;
  for (const message of messages) {
    if (max === null || message.id > max) max = message.id;
  }
  return max;
}

function maxNullable(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}

/** GET 응답 반영. hasMore는 요청한 방향 기준이라 newer 응답으로는 hasOlder를 건드리지 않음 */
export function applyFetchedConversationPage(
  timeline: ConversationTimeline,
  page: ConversationMessageListResponse,
  direction: ConversationFetchDirection
): ConversationTimeline {
  return {
    messages: mergeConversationMessages(timeline.messages, page.messages),
    lastFetchedId: maxNullable(timeline.lastFetchedId, maxMessageId(page.messages)),
    hasOlder: direction === "newer" ? timeline.hasOlder : page.hasMore,
  };
}

/** POST 응답(내가 보낸 메시지) 반영. lastFetchedId는 올리지 않음 */
export function applySentConversationMessage(
  timeline: ConversationTimeline,
  message: ConversationMessageResponse
): ConversationTimeline {
  return {
    ...timeline,
    messages: mergeConversationMessages(timeline.messages, [message]),
  };
}

/** 위로 스크롤할 때 beforeId */
export function oldestConversationMessageId(timeline: ConversationTimeline): number | null {
  return timeline.messages.length > 0 ? timeline.messages[0].id : null;
}

/**
 * afterId 이어 받기. afterId 결과는 오래된 것부터 size개라, hasMore면 방금 받은 최대 id로 다시 조회한다.
 * maxRounds에 걸려 멈추면 hasMore=true로 돌려주고, 나머지는 다음 조회에서 이어 받는다.
 */
export async function fetchNewerConversationMessages(
  fetchAfter: (afterId: number) => Promise<ConversationMessageListResponse>,
  afterId: number,
  maxRounds: number
): Promise<ConversationMessageListResponse> {
  const collected: ConversationMessageResponse[] = [];
  let cursor = afterId;
  for (let round = 0; round < maxRounds; round++) {
    const page = await fetchAfter(cursor);
    collected.push(...page.messages);
    const pageMax = maxMessageId(page.messages);
    // 빈 페이지인데 hasMore=true면 커서가 안 움직여 같은 요청을 반복하게 됨 → 멈춤
    if (!page.hasMore || pageMax === null) {
      return { messages: collected, hasMore: false };
    }
    cursor = Math.max(cursor, pageMax);
  }
  return { messages: collected, hasMore: true };
}
