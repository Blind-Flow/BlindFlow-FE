"use client";

import { useEffect } from "react";

/**
 * Kiosk refetch when the user comes back to the app or restores from bfcache:
 * - After the tab was **hidden** and becomes **visible** again, calls `onResume`
 *   (not on the first visible paint of a cold load).
 * - On `pageshow` with **`event.persisted`** (back/forward cache), calls `onResume`.
 *
 * A **full browser reload** already remounts React; pair this hook with initial
 * `page === 0` on the task list for a consistent “fresh first page” story.
 */
export function useKioskResumeRefetch(
  onResume: () => void,
  enabled = true
): void {
  useEffect(() => {
    if (!enabled) return;
    let wentHidden = false;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        wentHidden = true;
        return;
      }
      if (document.visibilityState !== "visible") return;
      if (!wentHidden) return;
      wentHidden = false;
      onResume();
    };
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) onResume();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [enabled, onResume]);
}
