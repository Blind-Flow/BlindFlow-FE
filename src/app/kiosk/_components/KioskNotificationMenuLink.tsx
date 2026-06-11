"use client";

import Link from "next/link";

export function KioskNotificationMenuLink({
  className,
  onNavigate,
}: {
  className: string;
  onNavigate?: () => void;
}) {
  return (
    <Link href="/kiosk/notifications" className={className} onClick={onNavigate}>
      Notifications
    </Link>
  );
}
