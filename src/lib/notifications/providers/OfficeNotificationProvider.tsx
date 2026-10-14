"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  useState,
  type ReactNode,
} from "react";
import type { Client } from "@stomp/stompjs";

import { getOfficeNotifications } from "@/lib/api/officeNotifications";
import { getAccessToken } from "@/lib/auth/tokens";
import {
  getOfficeAuthSessionKey,
  subscribeOfficeAuthSession,
} from "@/lib/notifications/officeAuthSession";
import {
  handleOfficeWsMessage,
  parseOfficeNotificationEvent,
} from "@/lib/notifications/officeWsHandler";
import { fetchUnreadNotificationCount } from "@/lib/notifications/notificationUnreadCount";
import { getStompBrokerUrlFromEnv } from "@/lib/notifications/stomp/buildWsUrl";
import { parseWsJsonBody } from "@/lib/notifications/stomp/parseWsJson";
import {
  activateStompClient,
  createOfficeStompClient,
  deactivateStompClient,
  type StompConnectionState,
} from "@/lib/notifications/stomp/officeStompSession";
import { getOfficeUserIdFromToken } from "@/lib/auth/jwtPayload";
import { useToast } from "@/lib/notifications/toast/useToast";
import type { OfficeNotificationEvent } from "@/types/notification";

export type OfficeConversationMessageListener = (event: OfficeNotificationEvent) => void;

export type OfficeNotificationContextValue = {
  unreadCount: number;
  unreadLoading: boolean;
  connectionState: StompConnectionState;
  refreshUnread: () => Promise<void>;
  /** CONVERSATION_CLIENT_MESSAGE WS 구독(#354 대화 위젯). 해제 함수 반환 */
  subscribeConversationMessages: (listener: OfficeConversationMessageListener) => () => void;
};

const OfficeNotificationContext =
  createContext<OfficeNotificationContextValue | null>(null);

export function useOfficeNotifications(): OfficeNotificationContextValue {
  const ctx = useContext(OfficeNotificationContext);
  if (!ctx) {
    throw new Error(
      "useOfficeNotifications must be used within OfficeNotificationProvider"
    );
  }
  return ctx;
}

export function OfficeNotificationProvider({ children }: { children: ReactNode }) {
  const authSessionKey = useSyncExternalStore(
    subscribeOfficeAuthSession,
    getOfficeAuthSessionKey,
    () => ""
  );

  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadLoading, setUnreadLoading] = useState(false);
  const [connectionState, setConnectionState] =
    useState<StompConnectionState>("idle");

  const { pushToast } = useToast();

  const clientRef = useRef<Client | null>(null);
  const refreshUnreadRef = useRef<(() => Promise<void>) | null>(null);
  const pushToastRef = useRef(pushToast);
  const conversationListenersRef = useRef(new Set<OfficeConversationMessageListener>());

  pushToastRef.current = pushToast;

  const refreshUnread = useCallback(async () => {
    if (!getAccessToken()) {
      setUnreadCount(0);
      return;
    }
    setUnreadLoading(true);
    try {
      const count = await fetchUnreadNotificationCount(getOfficeNotifications);
      setUnreadCount(count);
    } catch {
      /* keep previous count */
    } finally {
      setUnreadLoading(false);
    }
  }, []);

  refreshUnreadRef.current = refreshUnread;

  useEffect(() => {
    void refreshUnread();
  }, [authSessionKey, refreshUnread]);

  useEffect(() => {
    const brokerURL = getStompBrokerUrlFromEnv();
    const userId = getOfficeUserIdFromToken();
    const token = getAccessToken();

    deactivateStompClient(clientRef.current);
    clientRef.current = null;

    if (!brokerURL || !token || userId == null || authSessionKey === "") {
      setConnectionState("idle");
      if (process.env.NODE_ENV === "development" && token && userId == null) {
        console.warn("[office-ws] JWT userId missing — WS not started");
      }
      return;
    }

    const client = createOfficeStompClient({
      brokerURL,
      userId,
      onStateChange: setConnectionState,
      onMessage: (message) => {
        const raw = parseWsJsonBody(message.body);
        const event = parseOfficeNotificationEvent(raw);
        if (!event) return;
        handleOfficeWsMessage(event, {
          onToast: (e) => {
            pushToastRef.current({ title: e.title, body: e.body });
          },
          onBadgeRefetch: () => {
            void refreshUnreadRef.current?.();
          },
          onConversationMessage: (e) => {
            conversationListenersRef.current.forEach((listener) => listener(e));
          },
        });
      },
    });

    clientRef.current = client;
    activateStompClient(client);

    return () => {
      deactivateStompClient(client);
      if (clientRef.current === client) {
        clientRef.current = null;
      }
      setConnectionState("idle");
    };
  }, [authSessionKey]);

  const subscribeConversationMessages = useCallback(
    (listener: OfficeConversationMessageListener) => {
      conversationListenersRef.current.add(listener);
      return () => {
        conversationListenersRef.current.delete(listener);
      };
    },
    []
  );

  const value = useMemo(
    () => ({
      unreadCount,
      unreadLoading,
      connectionState,
      refreshUnread,
      subscribeConversationMessages,
    }),
    [unreadCount, unreadLoading, connectionState, refreshUnread, subscribeConversationMessages]
  );

  return (
    <OfficeNotificationContext.Provider value={value}>
      {children}
    </OfficeNotificationContext.Provider>
  );
}
