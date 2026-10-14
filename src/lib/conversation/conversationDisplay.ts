// =============================================================================
// 대화 말풍선 표시 규칙 (순수 함수) — 날짜 구분선, 작성자 이름 묶기
// =============================================================================

import { formatIsoLocalDate } from "@/lib/datetime/formatIsoLocal";
import type {
  ConversationAuthorType,
  ConversationMessageResponse,
} from "@/types/conversation";

export interface ConversationMessageRow {
  message: ConversationMessageResponse;
  mine: boolean; // 보는 사람 편(Client 화면이면 CLIENT 전부)
  dayLabel: string | null; // 날짜가 바뀌는 첫 메시지 위에만 "9 Oct 2026"
  showAuthor: boolean; // 작성자나 날짜가 바뀔 때만 이름 표시(카톡처럼 연속 메시지는 묶음)
  time: string; // "14:30"
}

/** createdAt은 Sydney 기준 ISO local(TZ 없음) — 문자열에서 바로 뽑음 */
function dayKey(createdAt: string): string {
  return createdAt.slice(0, 10);
}

function timeLabel(createdAt: string): string {
  const m = /T(\d{1,2}):(\d{2})/.exec(createdAt);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
}

export function buildConversationMessageRows(
  messages: readonly ConversationMessageResponse[],
  viewerType: ConversationAuthorType
): ConversationMessageRow[] {
  return messages.map((message, index) => {
    const prev = index > 0 ? messages[index - 1] : null;
    const newDay = prev === null || dayKey(prev.createdAt) !== dayKey(message.createdAt);
    const sameAuthor =
      prev !== null &&
      prev.authorType === message.authorType &&
      prev.authorName === message.authorName;
    return {
      message,
      mine: message.authorType === viewerType,
      dayLabel: newDay ? formatIsoLocalDate(message.createdAt) || null : null,
      showAuthor: newDay || !sameAuthor,
      time: timeLabel(message.createdAt),
    };
  });
}

/** 오늘(Sydney) 날짜 "2026-10-09" — 목록 시각 표시 기준 */
export function sydneyTodayKey(now: Date = new Date()): string {
  // en-CA는 yyyy-MM-dd 형식
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(now);
}

/** 대화방 목록 시각: 오늘이면 "14:30", 아니면 "8 Oct 2026" */
export function formatConversationListTime(lastMessageAt: string, todayKey: string): string {
  if (dayKey(lastMessageAt) === todayKey) return timeLabel(lastMessageAt);
  return formatIsoLocalDate(lastMessageAt);
}
