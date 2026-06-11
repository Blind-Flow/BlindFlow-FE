"use client";

import type { ReactNode } from "react";

import { KioskBlockingOverlay } from "@/components/notifications/KioskBlockingOverlay";
import { NotificationToastRoot } from "@/components/notifications/NotificationToastRoot";
import { KioskBlockingProvider } from "@/lib/notifications/kioskBlockingContext";
import { KioskStepWorkProvider } from "@/lib/notifications/kioskStepWorkContext";
import { KioskNotificationProvider } from "@/lib/notifications/providers/KioskNotificationProvider";

export function KioskNotificationProviderRoot({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <NotificationToastRoot>
      <KioskStepWorkProvider>
        <KioskBlockingProvider>
          <KioskNotificationProvider>
            {children}
            <KioskBlockingOverlay />
          </KioskNotificationProvider>
        </KioskBlockingProvider>
      </KioskStepWorkProvider>
    </NotificationToastRoot>
  );
}
