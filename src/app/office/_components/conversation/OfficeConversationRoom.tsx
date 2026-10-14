"use client";

import { useCallback, useEffect, useRef } from "react";
import { ConversationView } from "@/components/conversation/ConversationView";
import { useConversationMessages } from "@/hooks/useConversationMessages";
import {
  getOfficeConversationMessages,
  postOfficeConversationMessage,
} from "@/lib/api/officeConversations";
import { useOfficeNotifications } from "@/lib/notifications/providers/OfficeNotificationProvider";
import type { ConversationMessagesQuery } from "@/types/conversation";

/**
 * 위젯 방 화면. 30초 폴링(ConversationView)과 WS를 병행:
 * 이 Client의 메시지 WS가 오거나 WS가 다시 연결되면 바로 새 메시지 조회.
 * 방이 바뀌면 호출부가 key={clientId}로 다시 마운트.
 */
export function OfficeConversationRoom({
  clientId,
  clientName,
  onMarkedRead,
}: {
  clientId: number;
  clientName: string;
  onMarkedRead: () => void;
}) {
  const { subscribeConversationMessages, connectionState } = useOfficeNotifications();

  const fetchPage = useCallback(
    (query: ConversationMessagesQuery) => getOfficeConversationMessages(clientId, query),
    [clientId]
  );
  const postMessage = useCallback(
    (content: string) => postOfficeConversationMessage(clientId, content),
    [clientId]
  );

  const conversation = useConversationMessages({
    roomKey: clientId,
    fetchPage,
    postMessage,
    onMarkedRead,
  });
  const { refreshNewer } = conversation;

  useEffect(
    () =>
      subscribeConversationMessages((event) => {
        if (event.payload?.clientId === clientId) refreshNewer().catch(() => undefined);
      }),
    [subscribeConversationMessages, clientId, refreshNewer]
  );

  // 끊겼다가 다시 연결되면 그 사이 놓친 메시지 조회 (처음 연결은 제외)
  const sawDisconnectRef = useRef(false);
  useEffect(() => {
    if (connectionState === "disconnected") {
      sawDisconnectRef.current = true;
    } else if (connectionState === "connected" && sawDisconnectRef.current) {
      sawDisconnectRef.current = false;
      refreshNewer().catch(() => undefined);
    }
  }, [connectionState, refreshNewer]);

  return (
    <ConversationView
      conversation={conversation}
      viewerType="OFFICE"
      emptyText={`No messages yet. Start the conversation with ${clientName}.`}
    />
  );
}
