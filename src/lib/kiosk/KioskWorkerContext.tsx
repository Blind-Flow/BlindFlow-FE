"use client";

/**
 * Kiosk worker session: pending selection (clock-in screen) vs session worker
 * (clocked in). Mutation APIs use `sessionWorkerUserId` from `useKioskWorker()`.
 * Persisted in sessionStorage (`blindflow.kiosk.sessionWorkerUserId`).
 */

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

import {
  getKioskWorkers,
  postKioskWorkerClockIn,
  postKioskWorkerClockOut,
} from "@/lib/api/kioskWorkers";
import {
  KioskApiError,
  setKiosk4031Listener,
} from "@/lib/api/kioskFetcher";
import {
  getKioskWorkstationId,
  hasKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";
import type { KioskWorker } from "@/types/kioskSteps";

const SESSION_WORKER_KEY = "blindflow.kiosk.sessionWorkerUserId";
const LEGACY_SESSION_WORKER_KEY = "blindflow.kiosk.selectedWorkerUserId";

export const KIOSK_SESSION_EXPIRED_MESSAGE =
  "You are no longer clocked in on this kiosk.";

function readStoredSessionWorkerUserId(): number | null {
  if (typeof window === "undefined") return null;
  try {
    let raw = sessionStorage.getItem(SESSION_WORKER_KEY);
    if (!raw) {
      raw = sessionStorage.getItem(LEGACY_SESSION_WORKER_KEY);
    }
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function persistSessionWorkerUserId(id: number | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id == null) {
      sessionStorage.removeItem(SESSION_WORKER_KEY);
      sessionStorage.removeItem(LEGACY_SESSION_WORKER_KEY);
    } else {
      sessionStorage.setItem(SESSION_WORKER_KEY, String(id));
      sessionStorage.removeItem(LEGACY_SESSION_WORKER_KEY);
    }
  } catch {
    /* ignore quota */
  }
}

function isWorkerClockedInOnWorkstation(
  workers: KioskWorker[],
  workerUserId: number,
  workstationId: number
): boolean {
  const worker = workers.find((w) => w.userId === workerUserId);
  return worker?.clockedInWorkstationId === workstationId;
}

function formatClockInError(error: unknown): string {
  if (error instanceof KioskApiError) {
    if (error.code === "JOB404_KIOSK_STEP_WORKER") {
      return "The selected worker is not valid. Pick another worker and try again.";
    }
    if (error.code === "JOB403_KIOSK_STEP_WORKER_ROLE") {
      return "Only users with the factory worker role can clock in.";
    }
    const fromServer = error.message?.trim();
    if (fromServer) return fromServer;
  }
  return error instanceof Error
    ? error.message
    : "Clock-in failed. Please try again.";
}

export type KioskWorkerContextValue = {
  workers: KioskWorker[];
  workersLoading: boolean;
  workersError: string | null;
  pendingWorkerUserId: number | null;
  setPendingWorkerUserId: (userId: number | null) => void;
  sessionWorkerUserId: number | null;
  sessionWorkerName: string | null;
  isClockedIn: boolean;
  sessionHydrated: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  clockInError: string | null;
  clockOutError: string | null;
  isClockingIn: boolean;
  isClockingOut: boolean;
  clockIn: () => Promise<boolean>;
  clockOut: () => Promise<boolean>;
  reloadWorkers: () => Promise<void>;
};

const KioskWorkerContext = createContext<KioskWorkerContextValue | null>(null);

export function KioskWorkerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const kioskPathPrevRef = useRef<string | null>(null);

  const [workers, setWorkers] = useState<KioskWorker[]>([]);
  const [workersLoading, setWorkersLoading] = useState(false);
  const [workersError, setWorkersError] = useState<string | null>(null);
  const [pendingWorkerUserId, setPendingWorkerUserIdState] = useState<
    number | null
  >(null);
  const [sessionWorkerUserId, setSessionWorkerUserId] = useState<number | null>(
    null
  );
  const [sessionHydrated, setSessionHydrated] = useState(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<
    string | null
  >(null);
  const [clockInError, setClockInError] = useState<string | null>(null);
  const [clockOutError, setClockOutError] = useState<string | null>(null);
  const [isClockingIn, setIsClockingIn] = useState(false);
  const [isClockingOut, setIsClockingOut] = useState(false);

  const clearSession = useCallback((expiredMessage?: string) => {
    setSessionWorkerUserId(null);
    persistSessionWorkerUserId(null);
    if (expiredMessage) {
      setSessionExpiredMessage(expiredMessage);
    }
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const validateStoredSession = useCallback(
    (list: KioskWorker[]): boolean => {
      const workstationId = getKioskWorkstationId();
      const storedId = readStoredSessionWorkerUserId();
      if (workstationId == null || storedId == null) {
        setSessionWorkerUserId(null);
        persistSessionWorkerUserId(null);
        return false;
      }
      const valid = isWorkerClockedInOnWorkstation(
        list,
        storedId,
        workstationId
      );
      if (valid) {
        setSessionWorkerUserId(storedId);
        persistSessionWorkerUserId(storedId);
        return true;
      }
      setSessionWorkerUserId(null);
      persistSessionWorkerUserId(null);
      return false;
    },
    []
  );

  const loadWorkers = useCallback(async (): Promise<KioskWorker[]> => {
    if (!hasKioskCredentials()) {
      setWorkers([]);
      setWorkersError(null);
      setWorkersLoading(false);
      setSessionWorkerUserId(null);
      setSessionHydrated(true);
      return [];
    }
    setWorkersLoading(true);
    setWorkersError(null);
    try {
      const list = await getKioskWorkers();
      setWorkers(list);
      validateStoredSession(list);
      return list;
    } catch (e: unknown) {
      setWorkers([]);
      setWorkersError(
        e instanceof Error ? e.message : "Failed to load workers."
      );
      return [];
    } finally {
      setWorkersLoading(false);
      setSessionHydrated(true);
    }
  }, [validateStoredSession]);

  const reloadWorkers = useCallback(async (): Promise<void> => {
    await loadWorkers();
  }, [loadWorkers]);

  const revalidateSession = useCallback(async () => {
    if (!hasKioskCredentials() || sessionWorkerUserId == null) return;
    const workstationId = getKioskWorkstationId();
    if (workstationId == null) {
      clearSession(KIOSK_SESSION_EXPIRED_MESSAGE);
      return;
    }
    try {
      const list = await getKioskWorkers();
      setWorkers(list);
      if (
        !isWorkerClockedInOnWorkstation(
          list,
          sessionWorkerUserId,
          workstationId
        )
      ) {
        clearSession(KIOSK_SESSION_EXPIRED_MESSAGE);
      }
    } catch {
      /* keep current session on transient network errors */
    }
  }, [clearSession, sessionWorkerUserId]);

  useEffect(() => {
    setKiosk4031Listener(() => {
      clearSession(KIOSK_SESSION_EXPIRED_MESSAGE);
    });
    return () => setKiosk4031Listener(null);
  }, [clearSession]);

  useEffect(() => {
    if (pathname == null || !pathname.startsWith("/kiosk")) return;
    const prev = kioskPathPrevRef.current;
    kioskPathPrevRef.current = pathname;
    const shouldReloadWorkers =
      prev === null ||
      (prev.startsWith("/kiosk/setup") && !pathname.startsWith("/kiosk/setup"));
    if (!shouldReloadWorkers) return;
    void loadWorkers();
  }, [pathname, loadWorkers]);

  useEffect(() => {
    if (!hasKioskCredentials()) {
      setSessionWorkerUserId(null);
      setPendingWorkerUserIdState(null);
      setSessionHydrated(true);
    }
  }, [pathname]);

  const setPendingWorkerUserId = useCallback((userId: number | null) => {
    setPendingWorkerUserIdState(userId);
    setClockInError(null);
    clearSessionExpiredMessage();
  }, [clearSessionExpiredMessage]);

  const clockIn = useCallback(async (): Promise<boolean> => {
    if (pendingWorkerUserId == null) {
      setClockInError("Please select a worker.");
      return false;
    }
    setIsClockingIn(true);
    setClockInError(null);
    clearSessionExpiredMessage();
    try {
      const result = await postKioskWorkerClockIn(pendingWorkerUserId);
      setSessionWorkerUserId(result.workerUserId);
      persistSessionWorkerUserId(result.workerUserId);
      await loadWorkers();
      return true;
    } catch (e: unknown) {
      setClockInError(formatClockInError(e));
      if (e instanceof KioskApiError && e.code === "JOB404_KIOSK_STEP_WORKER") {
        void loadWorkers();
      }
      return false;
    } finally {
      setIsClockingIn(false);
    }
  }, [clearSessionExpiredMessage, loadWorkers, pendingWorkerUserId]);

  const clockOut = useCallback(async (): Promise<boolean> => {
    if (sessionWorkerUserId == null) return false;
    setIsClockingOut(true);
    setClockOutError(null);
    try {
      await postKioskWorkerClockOut(sessionWorkerUserId);
      setSessionWorkerUserId(null);
      persistSessionWorkerUserId(null);
      setPendingWorkerUserIdState(null);
      await loadWorkers();
      return true;
    } catch (e: unknown) {
      setClockOutError(
        e instanceof Error ? e.message : "Clock-out failed. Please try again."
      );
      return false;
    } finally {
      setIsClockingOut(false);
    }
  }, [loadWorkers, sessionWorkerUserId]);

  useKioskResumeRefetch(
    useCallback(() => {
      void revalidateSession();
    }, [revalidateSession]),
    hasKioskCredentials() && sessionWorkerUserId != null
  );

  const sessionWorkerName = useMemo(() => {
    if (sessionWorkerUserId == null) return null;
    const w = workers.find((x) => x.userId === sessionWorkerUserId);
    return w?.fullName ?? `User #${sessionWorkerUserId}`;
  }, [workers, sessionWorkerUserId]);

  const isClockedIn = sessionWorkerUserId != null;

  const value = useMemo<KioskWorkerContextValue>(
    () => ({
      workers,
      workersLoading,
      workersError,
      pendingWorkerUserId,
      setPendingWorkerUserId,
      sessionWorkerUserId,
      sessionWorkerName,
      isClockedIn,
      sessionHydrated,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      clockInError,
      clockOutError,
      isClockingIn,
      isClockingOut,
      clockIn,
      clockOut,
      reloadWorkers,
    }),
    [
      workers,
      workersLoading,
      workersError,
      pendingWorkerUserId,
      setPendingWorkerUserId,
      sessionWorkerUserId,
      sessionWorkerName,
      isClockedIn,
      sessionHydrated,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      clockInError,
      clockOutError,
      isClockingIn,
      isClockingOut,
      clockIn,
      clockOut,
      reloadWorkers,
    ]
  );

  return (
    <KioskWorkerContext.Provider value={value}>
      {children}
    </KioskWorkerContext.Provider>
  );
}

export function useKioskWorker(): KioskWorkerContextValue {
  const ctx = useContext(KioskWorkerContext);
  if (ctx == null) {
    throw new Error("useKioskWorker must be used within KioskWorkerProvider");
  }
  return ctx;
}
