// =============================================================================
// 대화방 메시지 상태 — Client 페이지·Office 위젯 공용
//
// 주기 조회(폴링)·WS 트리거는 호출부가 refreshNewer()를 부르는 식으로 붙인다.
// 병합 규칙은 lib/conversation/conversationTimeline.ts 참고
// =============================================================================

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CONVERSATION_MAX_CATCH_UP_ROUNDS,
  CONVERSATION_MESSAGE_PAGE_SIZE,
} from "@/constants/conversation";
import {
  EMPTY_CONVERSATION_TIMELINE,
  applyFetchedConversationPage,
  applySentConversationMessage,
  fetchNewerConversationMessages,
  oldestConversationMessageId,
  type ConversationFetchDirection,
  type ConversationTimeline,
} from "@/lib/conversation/conversationTimeline";
import type {
  ConversationMessageListResponse,
  ConversationMessageResponse,
  ConversationMessagesQuery,
} from "@/types/conversation";

export interface UseConversationMessagesParams {
  /** 방 식별값(Office는 clientId, Client는 고정값). null이면 아무것도 조회하지 않음. 바뀌면 처음부터 다시 조회 */
  roomKey: string | number | null;
  fetchPage: (query: ConversationMessagesQuery) => Promise<ConversationMessageListResponse>;
  postMessage: (content: string) => Promise<ConversationMessageResponse>;
  /** 최신/새 메시지 GET 성공 후 — BE가 읽음 처리했으니 배지를 다시 조회할 때 사용 */
  onMarkedRead?: () => void;
}

export interface UseConversationMessagesResult {
  messages: ConversationMessageResponse[];
  hasOlder: boolean;
  isInitialLoading: boolean;
  initialError: unknown;
  isLoadingOlder: boolean;
  loadOlder: () => Promise<void>;
  /** 새 메시지 이어 받기(폴링·WS·탭 복귀). 이미 도는 중이면 끝난 뒤 한 번 더 */
  refreshNewer: () => Promise<void>;
  /** 실패하면 throw — 호출부가 입력 내용을 유지하고 에러를 보여줌 */
  send: (content: string) => Promise<void>;
  reload: () => void;
}

export function useConversationMessages({
  roomKey,
  fetchPage,
  postMessage,
  onMarkedRead,
}: UseConversationMessagesParams): UseConversationMessagesResult {
  const [timeline, setTimeline] = useState<ConversationTimeline>(EMPTY_CONVERSATION_TIMELINE);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [initialError, setInitialError] = useState<unknown>(null);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [reloadFlag, setReloadFlag] = useState(0);

  // 비동기 응답이 도착했을 때 최신 값을 기준으로 병합하려고 state와 같이 들고 있음
  const timelineRef = useRef<ConversationTimeline>(EMPTY_CONVERSATION_TIMELINE);
  // 방이 바뀌거나 언마운트되면 올림 → 이전 방 응답은 버림
  const generationRef = useRef(0);
  const newerInFlightRef = useRef<Promise<void> | null>(null);
  const newerPendingRef = useRef(false);
  const olderInFlightRef = useRef(false);

  const fetchPageRef = useRef(fetchPage);
  const postMessageRef = useRef(postMessage);
  const onMarkedReadRef = useRef(onMarkedRead);
  useEffect(() => {
    fetchPageRef.current = fetchPage;
    postMessageRef.current = postMessage;
    onMarkedReadRef.current = onMarkedRead;
  });

  const commit = useCallback((next: ConversationTimeline) => {
    timelineRef.current = next;
    setTimeline(next);
  }, []);

  const applyPage = useCallback(
    (generation: number, page: ConversationMessageListResponse, direction: ConversationFetchDirection) => {
      if (generation !== generationRef.current) return false;
      commit(applyFetchedConversationPage(timelineRef.current, page, direction));
      return true;
    },
    [commit]
  );

  useEffect(() => {
    const generation = ++generationRef.current;
    newerInFlightRef.current = null;
    newerPendingRef.current = false;
    olderInFlightRef.current = false;
    commit(EMPTY_CONVERSATION_TIMELINE);
    setInitialError(null);
    setIsLoadingOlder(false);

    if (roomKey === null) {
      setIsInitialLoading(false);
      return;
    }

    setIsInitialLoading(true);
    fetchPageRef
      .current({ size: CONVERSATION_MESSAGE_PAGE_SIZE })
      .then((page) => {
        if (applyPage(generation, page, "latest")) onMarkedReadRef.current?.();
      })
      .catch((error: unknown) => {
        if (generation === generationRef.current) setInitialError(error);
      })
      .finally(() => {
        if (generation === generationRef.current) setIsInitialLoading(false);
      });

    return () => {
      generationRef.current++;
    };
  }, [roomKey, reloadFlag, commit, applyPage]);

  const runRefreshNewer = useCallback(async (generation: number) => {
    const afterId = timelineRef.current.lastFetchedId;
    if (afterId === null) {
      // 아직 GET으로 받은 메시지가 없음(빈 방 / 첫 조회 실패) → 최신 조회로 대신함
      const page = await fetchPageRef.current({ size: CONVERSATION_MESSAGE_PAGE_SIZE });
      if (applyPage(generation, page, "latest")) onMarkedReadRef.current?.();
      return;
    }
    const page = await fetchNewerConversationMessages(
      (cursor) => fetchPageRef.current({ afterId: cursor, size: CONVERSATION_MESSAGE_PAGE_SIZE }),
      afterId,
      CONVERSATION_MAX_CATCH_UP_ROUNDS
    );
    if (applyPage(generation, page, "newer")) onMarkedReadRef.current?.();
  }, [applyPage]);

  const refreshNewer = useCallback(async (): Promise<void> => {
    if (roomKey === null) return;
    if (newerInFlightRef.current) {
      // 도는 중에 들어온 요청(예: 방금 보낸 메시지 뒤 동기화)은 끝난 뒤 한 번 더 돌려서 놓치지 않게 함
      newerPendingRef.current = true;
      return newerInFlightRef.current;
    }
    const generation = generationRef.current;
    const run = (async () => {
      try {
        do {
          newerPendingRef.current = false;
          await runRefreshNewer(generation);
        } while (newerPendingRef.current && generation === generationRef.current);
      } finally {
        if (generation === generationRef.current) newerInFlightRef.current = null;
      }
    })();
    newerInFlightRef.current = run;
    return run;
  }, [roomKey, runRefreshNewer]);

  const loadOlder = useCallback(async (): Promise<void> => {
    if (roomKey === null || olderInFlightRef.current || !timelineRef.current.hasOlder) return;
    const beforeId = oldestConversationMessageId(timelineRef.current);
    if (beforeId === null) return;
    const generation = generationRef.current;
    olderInFlightRef.current = true;
    setIsLoadingOlder(true);
    try {
      const page = await fetchPageRef.current({ beforeId, size: CONVERSATION_MESSAGE_PAGE_SIZE });
      applyPage(generation, page, "older");
    } finally {
      if (generation === generationRef.current) {
        olderInFlightRef.current = false;
        setIsLoadingOlder(false);
      }
    }
  }, [roomKey, applyPage]);

  const send = useCallback(async (content: string): Promise<void> => {
    if (roomKey === null) return;
    const generation = generationRef.current;
    const message = await postMessageRef.current(content);
    if (generation !== generationRef.current) return;
    commit(applySentConversationMessage(timelineRef.current, message));
    // 그 사이 상대가 보낸 메시지를 받아서 내 메시지 위 제자리에 넣음. 기다리지 않음(입력창은 바로 비움),
    // 실패해도 전송은 성공이라 다음 폴링에 맡김
    void refreshNewer().catch(() => undefined);
  }, [roomKey, commit, refreshNewer]);

  const reload = useCallback(() => setReloadFlag((n) => n + 1), []);

  return {
    messages: timeline.messages,
    hasOlder: timeline.hasOlder,
    isInitialLoading,
    initialError,
    isLoadingOlder,
    loadOlder,
    refreshNewer,
    send,
    reload,
  };
}
