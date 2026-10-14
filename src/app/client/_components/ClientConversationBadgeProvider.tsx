"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CONVERSATION_BADGE_POLL_INTERVAL_MS,
  CONVERSATION_ENABLED,
} from "@/constants/conversation";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { getClientConversationBadge } from "@/lib/api/clientConversation";

interface ClientConversationBadgeContextValue {
  /** 안 읽은 Office 메시지 수 */
  count: number;
  refresh: () => void;
}

const ClientConversationBadgeContext = createContext<ClientConversationBadgeContextValue>({
  count: 0,
  refresh: () => undefined,
});

/**
 * Client 헤더 Messages 배지. Client는 WS가 없어서 조회로만 갱신:
 * 60초마다(탭이 보일 때만, 복귀 시 즉시) + 페이지 이동 + 대화창 조회 후(refresh)
 */
export function ClientConversationBadgeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const inFlightRef = useRef(false);

  const refresh = useCallback(() => {
    if (!CONVERSATION_ENABLED || inFlightRef.current) return;
    inFlightRef.current = true;
    getClientConversationBadge()
      .then((res) => setCount(res.count))
      // 실패하면 이전 값 유지, 다음 주기에 다시
      .catch(() => undefined)
      .finally(() => {
        inFlightRef.current = false;
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  useVisibleInterval(refresh, CONVERSATION_BADGE_POLL_INTERVAL_MS, CONVERSATION_ENABLED);

  const value = useMemo(() => ({ count, refresh }), [count, refresh]);
  return (
    <ClientConversationBadgeContext.Provider value={value}>
      {children}
    </ClientConversationBadgeContext.Provider>
  );
}

export function useClientConversationBadge(): ClientConversationBadgeContextValue {
  return useContext(ClientConversationBadgeContext);
}
