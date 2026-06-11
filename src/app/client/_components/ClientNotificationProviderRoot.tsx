"use client";

import type { ReactNode } from "react";

import { ClientNotificationProvider } from "@/lib/notifications/providers/ClientNotificationProvider";

export function ClientNotificationProviderRoot({
  children,
}: {
  children: ReactNode;
}) {
  return <ClientNotificationProvider>{children}</ClientNotificationProvider>;
}
