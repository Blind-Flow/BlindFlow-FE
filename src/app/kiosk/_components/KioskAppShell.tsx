"use client";

import { Loader2 } from "lucide-react";
import { usePathname } from "next/navigation";

import { KioskClockInScreen } from "@/app/kiosk/_components/KioskClockInScreen";
import { KioskMenuBar } from "@/app/kiosk/_components/KioskMenuBar";
import { KioskTopBar } from "@/app/kiosk/_components/KioskTopBar";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import { useHasKioskCredentials } from "@/lib/kiosk/useHasKioskCredentials";

export function KioskAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hasKioskCreds = useHasKioskCredentials();
  const { isClockedIn, sessionHydrated } = useKioskWorker();

  const isSetup = pathname.startsWith("/kiosk/setup");

  if (isSetup) {
    return (
      <>
        <KioskMenuBar />
        {children}
      </>
    );
  }

  if (!hasKioskCreds) {
    return <>{children}</>;
  }

  if (!sessionHydrated) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24">
        <Loader2
          className="size-12 animate-spin text-slate-500 md:size-14"
          aria-hidden
        />
        <p className="text-lg text-slate-600 md:text-xl">Loading session…</p>
      </div>
    );
  }

  if (!isClockedIn) {
    return (
      <>
        <KioskMenuBar />
        <KioskClockInScreen />
      </>
    );
  }

  return (
    <>
      <KioskTopBar showSession />
      {children}
    </>
  );
}
