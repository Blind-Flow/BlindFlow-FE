"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { getClientNotifications } from "@/lib/api/clientNotifications";
import {
  getClientAuthSessionKey,
  subscribeClientAuthSession,
} from "@/lib/notifications/clientAuthSession";
import { fetchUnreadNotificationCount } from "@/lib/notifications/notificationUnreadCount";

export type ClientNotificationContextValue = {
  unreadCount: number;
  unreadLoading: boolean;
  refreshUnread: () => Promise<void>;
};

const ClientNotificationContext =
  createContext<ClientNotificationContextValue | null>(null);

export function useClientNotifications(): ClientNotificationContextValue {
  const ctx = useContext(ClientNotificationContext);
  if (!ctx) {
    throw new Error(
      "useClientNotifications must be used within ClientNotificationProvider"
    );
  }
  return ctx;
}

export function ClientNotificationProvider({ children }: { children: ReactNode }) {
  const authSessionKey = useSyncExternalStore(
    subscribeClientAuthSession,
    getClientAuthSessionKey,
    () => ""
  );

  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadLoading, setUnreadLoading] = useState(false);

  const refreshUnread = useCallback(async () => {
    if (!authSessionKey) {
      setUnreadCount(0);
      return;
    }
    setUnreadLoading(true);
    try {
      const count = await fetchUnreadNotificationCount(getClientNotifications);
      setUnreadCount(count);
    } catch {
      /* keep previous count */
    } finally {
      setUnreadLoading(false);
    }
  }, [authSessionKey]);

  useEffect(() => {
    void refreshUnread();
  }, [authSessionKey, refreshUnread]);

  const value = useMemo(
    () => ({
      unreadCount,
      unreadLoading,
      refreshUnread,
    }),
    [unreadCount, unreadLoading, refreshUnread]
  );

  return (
    <ClientNotificationContext.Provider value={value}>
      {children}
    </ClientNotificationContext.Provider>
  );
}
