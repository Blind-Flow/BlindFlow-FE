"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { Client } from "@stomp/stompjs";

import { getKioskNotifications } from "@/lib/api/kioskNotifications";
import {
  getKioskWorkstationId,
  hasKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";
import { syncKioskWorkstationFromMe } from "@/lib/kiosk/syncKioskWorkstationFromMe";
import {
  handleKioskWsMessage,
  parseWorkstationControlEvent,
  resetKioskWsHandlerDebounce,
} from "@/lib/notifications/kioskWsHandler";
import {
  dispatchKioskWsReload,
  kioskReloadContextFromPathname,
  shouldReloadKioskPage,
} from "@/lib/notifications/kioskWsReloadMatch";
import { fetchUnreadNotificationCount } from "@/lib/notifications/notificationUnreadCount";
import { getStompBrokerUrlFromEnv } from "@/lib/notifications/stomp/buildWsUrl";
import { parseWsJsonBody } from "@/lib/notifications/stomp/parseWsJson";
import {
  activateStompClient,
  createKioskStompClient,
  deactivateStompClient,
  type StompConnectionState,
} from "@/lib/notifications/stomp/kioskStompSession";
import { useKioskBlocking } from "@/lib/notifications/kioskBlockingContext";
import {
  useKioskStepWork,
  type KioskStepWorkSnapshot,
} from "@/lib/notifications/kioskStepWorkContext";
import {
  blockingStepIdForEvent,
  resolveKioskWsUx,
} from "@/lib/notifications/kioskWsUxPolicy";
import { useToast } from "@/lib/notifications/toast/useToast";
import type { WorkstationControlEvent } from "@/types/notification";

export type KioskNotificationContextValue = {
  unreadCount: number;
  unreadLoading: boolean;
  connectionState: StompConnectionState;
  workstationId: number | null;
  /** Bumps when a WS event matched current page (for optional hook deps) */
  reloadGeneration: number;
  refreshUnread: () => Promise<void>;
};

const KioskNotificationContext =
  createContext<KioskNotificationContextValue | null>(null);

export function useKioskNotifications(): KioskNotificationContextValue {
  const ctx = useContext(KioskNotificationContext);
  if (!ctx) {
    throw new Error(
      "useKioskNotifications must be used within KioskNotificationProvider"
    );
  }
  return ctx;
}

export function KioskNotificationProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const { pushToast } = useToast();
  const { snapshot: workSnapshot, closeWorkModals } = useKioskStepWork();
  const { setBlocking, clearBlocking } = useKioskBlocking();
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadLoading, setUnreadLoading] = useState(false);
  const [connectionState, setConnectionState] =
    useState<StompConnectionState>("idle");
  const [workstationId, setWorkstationId] = useState<number | null>(() =>
    getKioskWorkstationId()
  );
  const [reloadGeneration, setReloadGeneration] = useState(0);

  const clientRef = useRef<Client | null>(null);
  const refreshUnreadRef = useRef<(() => Promise<void>) | null>(null);
  const pushToastRef = useRef(pushToast);
  const pathnameRef = useRef(pathname);
  const workstationIdRef = useRef(workstationId);
  const workSnapshotRef = useRef<KioskStepWorkSnapshot | null>(workSnapshot);
  const setBlockingRef = useRef(setBlocking);
  const clearBlockingRef = useRef(clearBlocking);
  const closeWorkModalsRef = useRef(closeWorkModals);

  pushToastRef.current = pushToast;
  setBlockingRef.current = setBlocking;
  clearBlockingRef.current = clearBlocking;
  closeWorkModalsRef.current = closeWorkModals;
  pathnameRef.current = pathname;
  workstationIdRef.current = workstationId;
  workSnapshotRef.current = workSnapshot;

  const refreshUnread = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setUnreadCount(0);
      return;
    }
    setUnreadLoading(true);
    try {
      const count = await fetchUnreadNotificationCount(getKioskNotifications);
      setUnreadCount(count);
    } catch {
      /* keep previous count */
    } finally {
      setUnreadLoading(false);
    }
  }, []);

  refreshUnreadRef.current = refreshUnread;

  const onWsReload = useCallback((event: WorkstationControlEvent) => {
    const ctx = kioskReloadContextFromPathname(
      pathnameRef.current,
      workstationIdRef.current,
      null
    );
    if (!shouldReloadKioskPage(event, ctx)) return;
    setReloadGeneration((g) => g + 1);
    dispatchKioskWsReload(event);
  }, []);

  const onWsUx = useCallback((event: WorkstationControlEvent) => {
    const uxCtx = {
      pathname: pathnameRef.current,
      workstationId: workstationIdRef.current,
      workSnapshot: workSnapshotRef.current,
    };
    const result = resolveKioskWsUx(event, uxCtx);
    if (result.level === "A") {
      pushToastRef.current({ title: result.title, body: result.body });
      return;
    }
    if (result.level === "B" || result.level === "C") {
      closeWorkModalsRef.current();
      setBlockingRef.current({
        level: result.level,
        title: result.title,
        body: result.body,
        stepId: blockingStepIdForEvent(event, uxCtx),
      });
    }
  }, []);

  const runMeSync = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setWorkstationId(null);
      return;
    }
    try {
      const sync = await syncKioskWorkstationFromMe();
      if (sync) {
        setWorkstationId(sync.workstationId);
      } else {
        setWorkstationId(getKioskWorkstationId());
      }
    } catch {
      setWorkstationId(getKioskWorkstationId());
    }
  }, []);

  useEffect(() => {
    if (!hasKioskCredentials()) {
      setWorkstationId(null);
      void refreshUnread();
      return;
    }
    let cancelled = false;
    (async () => {
      await runMeSync();
      if (!cancelled) await refreshUnread();
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshUnread, runMeSync]);

  /** Re-sync after leaving setup (Office may have changed workstation). */
  useEffect(() => {
    if (!hasKioskCredentials()) return;
    if (pathname.startsWith("/kiosk/setup")) return;
    void runMeSync();
  }, [pathname, runMeSync]);

  useEffect(() => {
    clearBlockingRef.current();
  }, [pathname]);

  useEffect(() => {
    const brokerURL = getStompBrokerUrlFromEnv();
    const wsId = workstationId;

    deactivateStompClient(clientRef.current);
    clientRef.current = null;

    if (!brokerURL || !hasKioskCredentials() || wsId == null) {
      setConnectionState("idle");
      return;
    }

    const client = createKioskStompClient({
      brokerURL,
      workstationId: wsId,
      onStateChange: setConnectionState,
      onMessage: (message) => {
        const raw = parseWsJsonBody(message.body);
        const event = parseWorkstationControlEvent(raw);
        if (!event) return;
        handleKioskWsMessage(event, {
          onUx: onWsUx,
          onBadgeRefetch: () => {
            void refreshUnreadRef.current?.();
          },
          onReload: onWsReload,
        });
      },
    });

    clientRef.current = client;
    activateStompClient(client);

    return () => {
      resetKioskWsHandlerDebounce();
      deactivateStompClient(client);
      if (clientRef.current === client) {
        clientRef.current = null;
      }
      setConnectionState("idle");
    };
  }, [workstationId, onWsReload, onWsUx]);

  const value = useMemo(
    () => ({
      unreadCount,
      unreadLoading,
      connectionState,
      workstationId,
      reloadGeneration,
      refreshUnread,
    }),
    [
      unreadCount,
      unreadLoading,
      connectionState,
      workstationId,
      reloadGeneration,
      refreshUnread,
    ]
  );

  return (
    <KioskNotificationContext.Provider value={value}>
      {children}
    </KioskNotificationContext.Provider>
  );
}
