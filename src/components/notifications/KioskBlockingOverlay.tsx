"use client";

import { AlertOctagon } from "lucide-react";
import Link from "next/link";

import { useKioskBlocking } from "@/lib/notifications/kioskBlockingContext";

export function KioskBlockingOverlay() {
  const { blocking, isFullscreenBlocking, clearBlocking } = useKioskBlocking();

  if (!isFullscreenBlocking || blocking == null) return null;

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-rose-950/80 p-6"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="kiosk-blocking-title"
      aria-describedby="kiosk-blocking-body"
    >
      <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8 shadow-2xl">
        <div className="flex flex-col items-center gap-4 text-center">
          <AlertOctagon
            className="size-14 text-rose-700 md:size-16"
            aria-hidden
          />
          <h2
            id="kiosk-blocking-title"
            className="text-2xl font-bold text-rose-950 md:text-3xl"
          >
            {blocking.title}
          </h2>
          {blocking.body.trim() !== "" ? (
            <p
              id="kiosk-blocking-body"
              className="text-lg leading-relaxed text-slate-700 md:text-xl"
            >
              {blocking.body}
            </p>
          ) : null}
          <p className="text-base font-medium text-rose-900 md:text-lg">
            You can no longer work on this task.
          </p>
          <Link
            href="/kiosk"
            onClick={() => clearBlocking()}
            className="mt-2 inline-flex min-h-14 w-full items-center justify-center rounded-lg bg-slate-900 px-8 text-lg font-semibold text-white hover:bg-slate-800 md:min-h-16 md:text-xl"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
