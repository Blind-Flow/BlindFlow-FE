"use client";

import { AlertTriangle, X } from "lucide-react";

/** Informational only — does not block "Mark done"/"Complete" actions. */
export function KioskCuttingPlanStaleBanner({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-lg border border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-950 md:text-base"
    >
      <div className="flex min-w-0 flex-1 gap-2">
        <AlertTriangle
          className="mt-0.5 size-5 shrink-0 text-orange-700"
          aria-hidden
        />
        <p className="min-w-0">
          Job items changed. The cutting plan shown here may be out of date —
          ask Office to recalculate it if the layout doesn&apos;t match.
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-md p-1 text-orange-700 hover:bg-orange-100"
        aria-label="Dismiss"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
