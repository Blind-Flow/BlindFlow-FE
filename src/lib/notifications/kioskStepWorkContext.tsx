"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

export type KioskStepWorkSnapshot = {
  stepId: number;
  jobId: number;
  itemWorkListOpen: boolean;
  cuttingWorkModeOpen: boolean;
};

export type KioskStepWorkContextValue = {
  snapshot: KioskStepWorkSnapshot | null;
  /** Updated synchronously in setWorkSnapshot — safe for WS handlers mid-render. */
  snapshotRef: MutableRefObject<KioskStepWorkSnapshot | null>;
  setWorkSnapshot: (snapshot: KioskStepWorkSnapshot | null) => void;
  registerCloseWorkModals: (fn: (() => void) | null) => void;
  closeWorkModals: () => void;
};

const KioskStepWorkContext = createContext<KioskStepWorkContextValue | null>(
  null
);

export function KioskStepWorkProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<KioskStepWorkSnapshot | null>(null);
  const snapshotRef = useRef<KioskStepWorkSnapshot | null>(null);
  const closeWorkModalsRef = useRef<(() => void) | null>(null);

  const setWorkSnapshot = useCallback((next: KioskStepWorkSnapshot | null) => {
    snapshotRef.current = next;
    setSnapshot(next);
  }, []);

  const registerCloseWorkModals = useCallback((fn: (() => void) | null) => {
    closeWorkModalsRef.current = fn;
  }, []);

  const closeWorkModals = useCallback(() => {
    closeWorkModalsRef.current?.();
  }, []);

  const value = useMemo(
    () => ({
      snapshot,
      snapshotRef,
      setWorkSnapshot,
      registerCloseWorkModals,
      closeWorkModals,
    }),
    [snapshot, setWorkSnapshot, registerCloseWorkModals, closeWorkModals]
  );

  return (
    <KioskStepWorkContext.Provider value={value}>
      {children}
    </KioskStepWorkContext.Provider>
  );
}

export function useKioskStepWork(): KioskStepWorkContextValue {
  const ctx = useContext(KioskStepWorkContext);
  if (!ctx) {
    throw new Error(
      "useKioskStepWork must be used within KioskStepWorkProvider"
    );
  }
  return ctx;
}

const STEP_DETAIL_PATH = /^\/kiosk\/steps\/(\d+)\/?$/;

export function stepIdFromKioskPathname(pathname: string): number | null {
  const m = pathname.match(STEP_DETAIL_PATH);
  if (!m?.[1]) return null;
  const n = Number.parseInt(m[1], 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Item work list or cutting work mode modal is open. */
export function isKioskWorkSessionOpen(
  snapshot: KioskStepWorkSnapshot | null | undefined
): boolean {
  return (
    snapshot != null &&
    (snapshot.itemWorkListOpen || snapshot.cuttingWorkModeOpen)
  );
}

/** Step detail route or item/cutting work modal open. */
export function isKioskActivelyWorking(
  pathname: string,
  snapshot: KioskStepWorkSnapshot | null
): boolean {
  if (stepIdFromKioskPathname(pathname) != null) return true;
  return isKioskWorkSessionOpen(snapshot);
}
