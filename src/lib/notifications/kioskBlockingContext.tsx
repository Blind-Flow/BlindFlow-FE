"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { KioskWsUxLevel } from "@/lib/notifications/kioskWsUxPolicy";

export type KioskWsBlockingState = {
  level: Extract<KioskWsUxLevel, "B" | "C">;
  title: string;
  body: string;
  stepId: number | null;
};

export type KioskBlockingContextValue = {
  blocking: KioskWsBlockingState | null;
  setBlocking: (state: KioskWsBlockingState) => void;
  clearBlocking: () => void;
  isStepBannerActive: (stepId: number) => boolean;
  isStepActionBlocked: (stepId: number) => boolean;
  isFullscreenBlocking: boolean;
};

const KioskBlockingContext = createContext<KioskBlockingContextValue | null>(
  null
);

export function KioskBlockingProvider({ children }: { children: ReactNode }) {
  const [blocking, setBlockingState] = useState<KioskWsBlockingState | null>(
    null
  );

  const setBlocking = useCallback((state: KioskWsBlockingState) => {
    setBlockingState(state);
  }, []);

  const clearBlocking = useCallback(() => {
    setBlockingState(null);
  }, []);

  const isStepBannerActive = useCallback(
    (stepId: number) =>
      blocking?.level === "B" &&
      blocking.stepId != null &&
      blocking.stepId === stepId,
    [blocking]
  );

  const isStepActionBlocked = useCallback(
    (stepId: number) => isStepBannerActive(stepId),
    [isStepBannerActive]
  );

  const isFullscreenBlocking = blocking?.level === "C";

  const value = useMemo(
    () => ({
      blocking,
      setBlocking,
      clearBlocking,
      isStepBannerActive,
      isStepActionBlocked,
      isFullscreenBlocking,
    }),
    [
      blocking,
      setBlocking,
      clearBlocking,
      isStepBannerActive,
      isStepActionBlocked,
      isFullscreenBlocking,
    ]
  );

  return (
    <KioskBlockingContext.Provider value={value}>
      {children}
    </KioskBlockingContext.Provider>
  );
}

export function useKioskBlocking(): KioskBlockingContextValue {
  const ctx = useContext(KioskBlockingContext);
  if (!ctx) {
    throw new Error("useKioskBlocking must be used within KioskBlockingProvider");
  }
  return ctx;
}
