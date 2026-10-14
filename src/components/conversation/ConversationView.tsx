"use client";

import type { ReactNode, Ref } from "react";
import { Loader2 } from "lucide-react";
import { CONVERSATION_POLL_INTERVAL_MS } from "@/constants/conversation";
import type { UseConversationMessagesResult } from "@/hooks/useConversationMessages";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { formatConversationError } from "@/lib/conversation/conversationErrors";
import type { ConversationAuthorType } from "@/types/conversation";
import { ConversationComposer, type ConversationComposerHandle } from "./ConversationComposer";
import { ConversationMessageList } from "./ConversationMessageList";

/**
 * 열린 대화방 하나(말풍선 + 입력창). Client 페이지·Office 위젯 공용.
 * 열려 있는 동안 30초마다 새 메시지 조회(탭이 숨겨지면 멈춤, 복귀 시 즉시 1회).
 * Office WS 알림으로 즉시 조회하는 건 호출부가 conversation.refreshNewer()를 부름.
 * 방이 바뀌면 입력 내용·스크롤이 섞이지 않게 호출부에서 key로 다시 마운트할 것.
 */
export function ConversationView({
  conversation,
  viewerType,
  emptyText,
  initialText,
  composerAccessory,
  composerRef,
}: {
  conversation: UseConversationMessagesResult;
  viewerType: ConversationAuthorType;
  emptyText: string;
  initialText?: string;
  composerAccessory?: ReactNode;
  composerRef?: Ref<ConversationComposerHandle>;
}) {
  const {
    messages,
    hasOlder,
    isInitialLoading,
    initialError,
    isLoadingOlder,
    loadOlder,
    refreshNewer,
    send,
    reload,
  } = conversation;

  // 폴링 실패는 조용히 넘기고 다음 주기에 다시 시도
  useVisibleInterval(() => {
    refreshNewer().catch(() => undefined);
  }, CONVERSATION_POLL_INTERVAL_MS);

  let body: ReactNode;
  if (isInitialLoading) {
    body = (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-label="Loading" />
      </div>
    );
  } else if (initialError) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-slate-50 px-6 text-center">
        <p className="text-sm text-slate-600">
          {formatConversationError(initialError, "Failed to load messages.")}
        </p>
        <button
          type="button"
          onClick={reload}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
        >
          Retry
        </button>
      </div>
    );
  } else {
    body = (
      <ConversationMessageList
        messages={messages}
        viewerType={viewerType}
        hasOlder={hasOlder}
        isLoadingOlder={isLoadingOlder}
        onLoadOlder={() => {
          loadOlder().catch(() => undefined);
        }}
        emptyText={emptyText}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {body}
      <ConversationComposer
        onSend={send}
        initialText={initialText}
        accessory={composerAccessory}
        composerRef={composerRef}
      />
    </div>
  );
}
