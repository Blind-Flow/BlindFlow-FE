"use client";

import { useContext } from "react";

import { ToastContext } from "@/lib/notifications/toast/ToastProvider";
import type { ToastContextValue } from "@/lib/notifications/toast/types";

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
