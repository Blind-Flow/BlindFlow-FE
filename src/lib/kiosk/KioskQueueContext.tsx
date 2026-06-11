"use client";

/**
 * Kiosk job search queue — survives route changes (/kiosk ↔ step detail) and F5
 * within the same tab via sessionStorage (`blindflow.kiosk.queue.v1`).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { usePathname } from "next/navigation";

import { getKioskWorkstationId } from "@/lib/kiosk/kioskCredentials";

const STORAGE_KEY = "blindflow.kiosk.queue.v1";

export type KioskListMode = "assigned" | "filtered";

type PersistedKioskQueue = {
  workstationId: number;
  searchQuery: string;
  selectedJobIds: number[];
  listMode: KioskListMode;
};

function readSessionStorage(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeSessionStorage(payload: PersistedKioskQueue | null): void {
  if (typeof window === "undefined") return;
  try {
    if (payload == null) {
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    /* ignore quota */
  }
}

function parsePersisted(raw: string): PersistedKioskQueue | null {
  try {
    const data = JSON.parse(raw) as unknown;
    if (data == null || typeof data !== "object") return null;
    const o = data as Record<string, unknown>;
    const workstationId = o.workstationId;
    if (typeof workstationId !== "number" || !Number.isInteger(workstationId) || workstationId <= 0) {
      return null;
    }
    const searchQuery = typeof o.searchQuery === "string" ? o.searchQuery : "";
    const listMode = o.listMode === "filtered" ? "filtered" : "assigned";
    const selectedJobIds = Array.isArray(o.selectedJobIds)
      ? o.selectedJobIds.filter(
          (id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0
        )
      : [];
    return { workstationId, searchQuery, selectedJobIds, listMode };
  } catch {
    return null;
  }
}

function loadPersistedForWorkstation(
  workstationId: number | null
): Omit<PersistedKioskQueue, "workstationId"> & { workstationId: number | null } {
  const empty = {
    workstationId: null as number | null,
    searchQuery: "",
    selectedJobIds: [] as number[],
    listMode: "assigned" as KioskListMode,
  };
  if (workstationId == null) return empty;
  const raw = readSessionStorage();
  if (!raw) return { ...empty, workstationId };
  const parsed = parsePersisted(raw);
  if (!parsed || parsed.workstationId !== workstationId) {
    writeSessionStorage(null);
    return { ...empty, workstationId };
  }
  return parsed;
}

export type KioskQueueContextValue = {
  queueHydrated: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedJobIds: number[];
  setSelectedJobIds: Dispatch<SetStateAction<number[]>>;
  listMode: KioskListMode;
  setListMode: (mode: KioskListMode) => void;
  clearQueue: () => void;
};

const KioskQueueContext = createContext<KioskQueueContextValue | null>(null);

export function KioskQueueProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [queueHydrated, setQueueHydrated] = useState(false);
  const [searchQuery, setSearchQueryState] = useState("");
  const [selectedJobIds, setSelectedJobIds] = useState<number[]>([]);
  const [listMode, setListModeState] = useState<KioskListMode>("assigned");

  const clearQueue = useCallback(() => {
    setSearchQueryState("");
    setSelectedJobIds([]);
    setListModeState("assigned");
    writeSessionStorage(null);
  }, []);

  useEffect(() => {
    const ws = getKioskWorkstationId();
    const restored = loadPersistedForWorkstation(ws);
    setSearchQueryState(restored.searchQuery);
    setSelectedJobIds(restored.selectedJobIds);
    setListModeState(restored.listMode);
    setQueueHydrated(true);
  }, []);

  useEffect(() => {
    if (!queueHydrated) return;
    const ws = getKioskWorkstationId();
    if (ws == null) {
      clearQueue();
      return;
    }
    const raw = readSessionStorage();
    if (!raw) return;
    const parsed = parsePersisted(raw);
    if (!parsed || parsed.workstationId !== ws) {
      clearQueue();
    }
  }, [pathname, queueHydrated, clearQueue]);

  useEffect(() => {
    if (!queueHydrated) return;
    const ws = getKioskWorkstationId();
    if (ws == null) {
      writeSessionStorage(null);
      return;
    }
    const q = searchQuery.trim();
    if (!q && selectedJobIds.length === 0 && listMode === "assigned") {
      writeSessionStorage(null);
      return;
    }
    writeSessionStorage({
      workstationId: ws,
      searchQuery,
      selectedJobIds,
      listMode,
    });
  }, [searchQuery, selectedJobIds, listMode, queueHydrated]);

  const setSearchQuery = useCallback((query: string) => {
    setSearchQueryState(query);
  }, []);

  const setListMode = useCallback((mode: KioskListMode) => {
    setListModeState(mode);
  }, []);

  const value = useMemo<KioskQueueContextValue>(
    () => ({
      queueHydrated,
      searchQuery,
      setSearchQuery,
      selectedJobIds,
      setSelectedJobIds,
      listMode,
      setListMode,
      clearQueue,
    }),
    [
      queueHydrated,
      searchQuery,
      setSearchQuery,
      selectedJobIds,
      listMode,
      setListMode,
      clearQueue,
    ]
  );

  return (
    <KioskQueueContext.Provider value={value}>{children}</KioskQueueContext.Provider>
  );
}

export function useKioskQueue(): KioskQueueContextValue {
  const ctx = useContext(KioskQueueContext);
  if (!ctx) {
    throw new Error("useKioskQueue must be used within KioskQueueProvider");
  }
  return ctx;
}
