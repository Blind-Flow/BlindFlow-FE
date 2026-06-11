"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  TOAST_DEFAULT_DURATION_MS,
  TOAST_MAX_VISIBLE,
  type ToastContextValue,
  type ToastInput,
  type ToastRecord,
} from "@/lib/notifications/toast/types";

export const ToastContext = createContext<ToastContextValue | null>(null);

let toastIdCounter = 0;

function nextToastId(): string {
  toastIdCounter += 1;
  return `toast-${toastIdCounter}`;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const dismissTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const clearDismissTimer = useCallback((id: string) => {
    const timer = dismissTimersRef.current.get(id);
    if (timer != null) {
      clearTimeout(timer);
      dismissTimersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearDismissTimer(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    },
    [clearDismissTimer]
  );

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number) => {
      clearDismissTimer(id);
      const timer = setTimeout(() => {
        dismissTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
      dismissTimersRef.current.set(id, timer);
    },
    [clearDismissTimer]
  );

  const pushToast = useCallback(
    (input: ToastInput): string => {
      const id = nextToastId();
      const durationMs = input.durationMs ?? TOAST_DEFAULT_DURATION_MS;
      const record: ToastRecord = {
        id,
        title: input.title,
        body: input.body,
        durationMs,
      };

      setToasts((prev) => {
        const next = [...prev, record];
        if (next.length <= TOAST_MAX_VISIBLE) return next;
        const overflow = next.length - TOAST_MAX_VISIBLE;
        const removed = next.slice(0, overflow);
        for (const t of removed) {
          clearDismissTimer(t.id);
        }
        return next.slice(overflow);
      });

      scheduleDismiss(id, durationMs);
      return id;
    },
    [clearDismissTimer, scheduleDismiss]
  );

  useEffect(() => {
    const timers = dismissTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      pushToast,
      dismissToast,
    }),
    [toasts, pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
  );
}
