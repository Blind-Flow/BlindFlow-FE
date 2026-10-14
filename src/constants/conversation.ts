// =============================================================================
// Client↔Office 대화방 (BE #354) — 표시 스위치 · API 상수
// =============================================================================

/**
 * 표시 스위치. `NEXT_PUBLIC_CONVERSATION_ENABLED=true`일 때만 진입점(Client 헤더 Messages,
 * Factory Status 행 Ask, Office 좌하단 위젯)을 그린다. 값이 없으면 꺼짐.
 * 빌드할 때 고정되므로 바꾸려면 다시 배포해야 한다.
 */
export const CONVERSATION_ENABLED =
  process.env.NEXT_PUBLIC_CONVERSATION_ENABLED === "true";

/** BE 기본값과 같음. 최대 100 */
export const CONVERSATION_MESSAGE_PAGE_SIZE = 30;

export const CONVERSATION_CONTENT_MAX_LENGTH = 2000;

/** 방이 열려 있는 동안 새 메시지 조회 주기 (Client·Office 공통, Office는 WS와 병행) */
export const CONVERSATION_POLL_INTERVAL_MS = 30_000;

/** Client 헤더 배지 조회 주기 */
export const CONVERSATION_BADGE_POLL_INTERVAL_MS = 60_000;

/** afterId 이어 받기 최대 횟수 — hasMore가 계속 true여도 여기서 멈추고 다음 조회로 넘김 */
export const CONVERSATION_MAX_CATCH_UP_ROUNDS = 10;
