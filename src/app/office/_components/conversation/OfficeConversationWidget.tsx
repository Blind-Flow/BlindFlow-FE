"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, MessageCircle, Minus } from "lucide-react";
import {
  CONVERSATION_BADGE_POLL_INTERVAL_MS,
  CONVERSATION_ENABLED,
} from "@/constants/conversation";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { getOfficeConversationBadge } from "@/lib/api/officeConversations";
import {
  getOfficeAuthSessionKey,
  subscribeOfficeAuthSession,
} from "@/lib/notifications/officeAuthSession";
import { useOfficeNotifications } from "@/lib/notifications/providers/OfficeNotificationProvider";
import { useToast } from "@/lib/notifications/toast/useToast";
import { OfficeConversationList } from "./OfficeConversationList";
import { OfficeConversationRoom } from "./OfficeConversationRoom";

type OpenRoom = { clientId: number; clientName: string };

/**
 * Office 좌하단 대화 위젯(#354). 접힘 = 한 줄 바 + 안 읽은 합계, 펼침 = 목록 ↔ 방.
 * Office layout에 붙어 있어 페이지를 옮겨도 열린 상태 유지.
 */
export function OfficeConversationWidget() {
  const authSessionKey = useSyncExternalStore(
    subscribeOfficeAuthSession,
    getOfficeAuthSessionKey,
    () => ""
  );
  if (!CONVERSATION_ENABLED || authSessionKey === "") return null;
  return <OfficeConversationWidgetInner key={authSessionKey} />;
}

function OfficeConversationWidgetInner() {
  const pathname = usePathname();
  const { pushToast } = useToast();
  const { subscribeConversationMessages, connectionState } = useOfficeNotifications();

  const [open, setOpen] = useState(false);
  const [room, setRoom] = useState<OpenRoom | null>(null);
  const [badge, setBadge] = useState(0);
  const [listRefreshKey, setListRefreshKey] = useState(0);

  // WS 콜백에서 지금 보고 있는 방인지 판단용
  const viewingRef = useRef<{ open: boolean; clientId: number | null }>({ open: false, clientId: null });
  useEffect(() => {
    viewingRef.current = { open, clientId: room?.clientId ?? null };
  }, [open, room]);

  const badgeInFlightRef = useRef(false);
  const refreshBadge = useCallback(() => {
    if (badgeInFlightRef.current) return;
    badgeInFlightRef.current = true;
    getOfficeConversationBadge()
      .then((res) => setBadge(res.count))
      // 실패하면 이전 값 유지
      .catch(() => undefined)
      .finally(() => {
        badgeInFlightRef.current = false;
      });
  }, []);

  const openRoom = useCallback((clientId: number, clientName: string) => {
    setRoom({ clientId, clientName });
    setOpen(true);
  }, []);

  const handleMarkedRead = useCallback(() => {
    refreshBadge();
    setListRefreshKey((k) => k + 1);
  }, [refreshBadge]);

  // 배지: 페이지 이동 시 + 60초마다(탭 복귀 시 즉시) + WS
  useEffect(() => {
    refreshBadge();
  }, [pathname, refreshBadge]);
  useVisibleInterval(refreshBadge, CONVERSATION_BADGE_POLL_INTERVAL_MS);

  useEffect(
    () =>
      subscribeConversationMessages((event) => {
        refreshBadge();
        setListRefreshKey((k) => k + 1);
        const clientId = event.payload?.clientId;
        if (clientId == null) return;
        const viewing = viewingRef.current;
        // 그 방을 보고 있으면 토스트 생략(방이 알아서 새 메시지를 받음)
        if (viewing.open && viewing.clientId === clientId) return;
        pushToast({
          title: event.title,
          body: event.body,
          onClick: () => openRoom(clientId, event.payload?.clientName ?? "Client"),
        });
      }),
    [subscribeConversationMessages, refreshBadge, pushToast, openRoom]
  );

  // WS가 끊겼다가 다시 연결되면 배지 재조회
  const sawDisconnectRef = useRef(false);
  useEffect(() => {
    if (connectionState === "disconnected") {
      sawDisconnectRef.current = true;
    } else if (connectionState === "connected" && sawDisconnectRef.current) {
      sawDisconnectRef.current = false;
      refreshBadge();
      setListRefreshKey((k) => k + 1);
    }
  }, [connectionState, refreshBadge]);

  const badgeLabel = badge > 0 ? (badge > 99 ? "99+" : String(badge)) : null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={badgeLabel ? `Messages, ${badge} unread` : "Messages"}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-md shadow-slate-900/10 hover:bg-slate-50"
      >
        <MessageCircle className="h-4 w-4 text-[#0070ba]" aria-hidden />
        Messages
        {badgeLabel ? (
          <span className="flex min-h-[1.25rem] min-w-[1.25rem] items-center justify-center rounded-full bg-[#0070ba] px-1.5 text-[11px] font-bold leading-none text-white">
            {badgeLabel}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <section
      aria-label="Messages"
      className="fixed bottom-4 left-4 z-40 flex h-[min(560px,calc(100vh-6rem))] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15"
    >
      <header className="flex items-center gap-1 border-b border-slate-200 px-2 py-2">
        {room ? (
          <button
            type="button"
            onClick={() => setRoom(null)}
            aria-label="Back to conversations"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : (
          <MessageCircle className="ml-1 h-4 w-4 text-[#0070ba]" aria-hidden />
        )}
        <h2 className="min-w-0 flex-1 truncate px-1 text-sm font-semibold text-slate-900">
          {room ? room.clientName : "Messages"}
        </h2>
        {!room && badgeLabel ? (
          <span className="mr-1 text-xs text-slate-500">{badge} unread</span>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Minimize"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
        >
          <Minus className="h-5 w-5" />
        </button>
      </header>

      {room ? (
        <OfficeConversationRoom
          key={room.clientId}
          clientId={room.clientId}
          clientName={room.clientName}
          onMarkedRead={handleMarkedRead}
        />
      ) : (
        <OfficeConversationList refreshKey={listRefreshKey} onOpenRoom={openRoom} />
      )}
    </section>
  );
}
