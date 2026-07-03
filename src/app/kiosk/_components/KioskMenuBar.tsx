"use client";

import { KioskTopBar } from "@/app/kiosk/_components/KioskTopBar";

/** Setup and other pre-session screens: menu + notices only */
export function KioskMenuBar() {
  return <KioskTopBar showSession={false} />;
}
