"use client";

/**
 * Kiosk-facing actions that accept `workerUserId` should read the active worker
 * from `useKioskWorker()` (do not duplicate `getKioskWorkers`/local picker state).
 * Selection is mirrored in sessionStorage (`blindflow.kiosk.selectedWorkerUserId`).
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

import { getKioskWorkers } from "@/lib/api/kioskSteps";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import type { KioskWorker } from "@/types/kioskSteps";

const SESSION_SELECTED_WORKER_KEY = "blindflow.kiosk.selectedWorkerUserId";

function readStoredWorkerUserId(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SESSION_SELECTED_WORKER_KEY);
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function persistStoredWorkerUserId(id: number | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id == null) {
      sessionStorage.removeItem(SESSION_SELECTED_WORKER_KEY);
    } else {
      sessionStorage.setItem(SESSION_SELECTED_WORKER_KEY, String(id));
    }
  } catch {
    /* ignore quota */
  }
}

function resolveSelectedId(
  list: KioskWorker[],
  previous: number | null
): number | null {
  if (list.length === 0) return null;
  if (previous != null && list.some((w) => w.userId === previous)) {
    return previous;
  }
  const stored = readStoredWorkerUserId();
  if (stored != null && list.some((w) => w.userId === stored)) {
    return stored;
  }
  return list[0].userId;
}

export type KioskWorkerContextValue = {
  workers: KioskWorker[];
  workersLoading: boolean;
  workersError: string | null;
  selectedWorkerUserId: number | null;
  setSelectedWorkerUserId: (userId: number | null) => void;
  reloadWorkers: () => Promise<void>;
};

const KioskWorkerContext = createContext<KioskWorkerContextValue | null>(null);

export function KioskWorkerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const kioskPathPrevRef = useRef<string | null>(null);

  const [workers, setWorkers] = useState<KioskWorker[]>([]);
  const [workersLoading, setWorkersLoading] = useState(false);
  const [workersError, setWorkersError] = useState<string | null>(null);
  const [selectedWorkerUserId, setSelectedWorkerUserIdState] = useState<
    number | null
  >(null);

  const loadWorkers = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setWorkers([]);
      setWorkersError(null);
      setWorkersLoading(false);
      return;
    }
    setWorkersLoading(true);
    setWorkersError(null);
    try {
      const list = await getKioskWorkers();
      setWorkers(list);
    } catch (e: unknown) {
      setWorkers([]);
      setWorkersError(
        e instanceof Error ? e.message : "Failed to load workers."
      );
    } finally {
      setWorkersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname == null || !pathname.startsWith("/kiosk")) return;
    const prev = kioskPathPrevRef.current;
    kioskPathPrevRef.current = pathname;
    const shouldReloadWorkers =
      prev === null ||
      (prev.startsWith("/kiosk/setup") &&
        !pathname.startsWith("/kiosk/setup"));
    if (!shouldReloadWorkers) return;
    void loadWorkers();
  }, [pathname, loadWorkers]);

  useEffect(() => {
    if (!hasKioskCredentials()) {
      setSelectedWorkerUserIdState(null);
      return;
    }
    setSelectedWorkerUserIdState((prev) => resolveSelectedId(workers, prev));
  }, [workers]);

  const setSelectedWorkerUserId = useCallback((userId: number | null) => {
    setSelectedWorkerUserIdState(userId);
    persistStoredWorkerUserId(userId);
  }, []);

  useEffect(() => {
    if (
      selectedWorkerUserId != null &&
      workers.length > 0 &&
      workers.some((w) => w.userId === selectedWorkerUserId)
    ) {
      persistStoredWorkerUserId(selectedWorkerUserId);
    }
  }, [selectedWorkerUserId, workers]);

  const value = useMemo<KioskWorkerContextValue>(
    () => ({
      workers,
      workersLoading,
      workersError,
      selectedWorkerUserId,
      setSelectedWorkerUserId,
      reloadWorkers: loadWorkers,
    }),
    [
      workers,
      workersLoading,
      workersError,
      selectedWorkerUserId,
      setSelectedWorkerUserId,
      loadWorkers,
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
