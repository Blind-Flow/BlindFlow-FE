"use client";

import type { ReactNode } from "react";

import { ToastViewport } from "@/components/notifications/ToastViewport";
import { ToastProvider } from "@/lib/notifications/toast/ToastProvider";

/** Wraps app shell with toast queue + corner viewport (Office / Kiosk). */
export function NotificationToastRoot({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      {children}
      <ToastViewport />
    </ToastProvider>
  );
}
