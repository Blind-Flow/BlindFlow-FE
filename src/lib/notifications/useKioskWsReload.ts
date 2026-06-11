"use client";

import { useEffect } from "react";

import {
  KIOSK_WS_RELOAD_EVENT,
  type KioskWsReloadEventDetail,
} from "@/lib/notifications/kioskWsReloadMatch";

/**
 * Subscribe to Kiosk WS reload signals (Phase 4 panels call existing load() here).
 */
export function useKioskWsReload(
  onReload: (detail: KioskWsReloadEventDetail) => void,
  enabled = true
): void {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: Event) => {
      const ce = e as CustomEvent<KioskWsReloadEventDetail>;
      if (ce.detail) onReload(ce.detail);
    };
    window.addEventListener(KIOSK_WS_RELOAD_EVENT, handler);
    return () => window.removeEventListener(KIOSK_WS_RELOAD_EVENT, handler);
  }, [enabled, onReload]);
}
