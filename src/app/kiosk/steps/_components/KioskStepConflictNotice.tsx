"use client";

import { AlertTriangle, X } from "lucide-react";
import Link from "next/link";

import { kioskPrimaryButtonClassName } from "@/app/kiosk/_constants/kioskTheme";

/**
 * Safety net (#337): a step action was rejected because the task changed elsewhere
 * (another kiosk / Office) and the WS signal was missed. The screen is already reloaded.
 */
export function KioskStepConflictNotice({
  title,
  body,
  onDismiss,
}: {
  title: string;
  body: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-xl border-2 border-amber-400 bg-amber-50 px-5 py-5 md:px-6 md:py-6"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 size-8 shrink-0 text-amber-700 md:size-9"
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-xl font-semibold text-amber-950 md:text-2xl">{title}</p>
          <p className="mt-2 text-base leading-relaxed text-amber-900 md:text-lg">
            {body}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md p-2 text-amber-800 hover:bg-amber-100"
          aria-label="Dismiss"
        >
          <X className="size-6" aria-hidden />
        </button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/kiosk"
          className={`${kioskPrimaryButtonClassName} min-h-14 min-w-[12rem] px-8 text-lg md:min-h-16 md:text-xl`}
        >
          Back to tasks
        </Link>
      </div>
    </div>
  );
}
