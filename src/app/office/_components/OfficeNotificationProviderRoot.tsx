"use client";

import type { ReactNode } from "react";

import { NotificationToastRoot } from "@/components/notifications/NotificationToastRoot";
import { OfficeNotificationProvider } from "@/lib/notifications/providers/OfficeNotificationProvider";

export function OfficeNotificationProviderRoot({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <NotificationToastRoot>
      <OfficeNotificationProvider>{children}</OfficeNotificationProvider>
    </NotificationToastRoot>
  );
}
