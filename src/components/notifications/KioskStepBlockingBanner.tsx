"use client";

import { AlertTriangle } from "lucide-react";

export function KioskStepBlockingBanner({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 md:px-5 md:py-5"
    >
      <AlertTriangle
        className="mt-0.5 size-6 shrink-0 text-amber-800 md:size-7"
        aria-hidden
      />
      <div className="min-w-0">
        <p className="text-lg font-semibold text-amber-950 md:text-xl">
          {title}
        </p>
        {body.trim() !== "" ? (
          <p className="mt-1 text-base leading-relaxed text-amber-900 md:text-lg">
            {body}
          </p>
        ) : null}
        <p className="mt-2 text-base font-medium text-amber-950 md:text-lg">
          Step actions are disabled until you refresh or leave this page.
        </p>
      </div>
    </div>
  );
}
