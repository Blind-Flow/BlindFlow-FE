import type { Metadata } from "next";

import { KioskAppShell } from "@/app/kiosk/_components/KioskAppShell";
import { KioskNotificationProviderRoot } from "@/app/kiosk/_components/KioskNotificationProviderRoot";
import { KioskQueueProvider } from "@/lib/kiosk/KioskQueueContext";
import { KioskWorkerProvider } from "@/lib/kiosk/KioskWorkerContext";

export const metadata: Metadata = {
  title: "Kiosk — BlindFlow",
};

export default function KioskLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      lang="en"
      className="flex min-h-dvh flex-col bg-slate-100 text-slate-900 antialiased selection:bg-slate-300/60"
    >
      <div className="flex min-h-0 flex-1 flex-col px-5 py-6 text-lg leading-relaxed sm:px-7 sm:py-7 md:px-10 md:py-8 md:text-xl md:leading-relaxed">
        <KioskNotificationProviderRoot>
          <KioskWorkerProvider>
            <KioskAppShell>
              <KioskQueueProvider>{children}</KioskQueueProvider>
            </KioskAppShell>
          </KioskWorkerProvider>
        </KioskNotificationProviderRoot>
      </div>
    </div>
  );
}
