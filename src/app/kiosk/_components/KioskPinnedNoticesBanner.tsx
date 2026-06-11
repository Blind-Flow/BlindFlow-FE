"use client";

import { useCallback } from "react";
import { PinnedNoticesBanner } from "@/components/notices/PinnedNoticesBanner";
import { getKioskNotices } from "@/lib/api/kioskNotices";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";

const PINNED_FETCH_SIZE = 20;
const PINNED_DISPLAY_MAX = 2;

export function KioskPinnedNoticesBanner() {
  const fetchPinned = useCallback(async () => {
    if (!hasKioskCredentials()) return [];
    const res = await getKioskNotices({ page: 0, size: PINNED_FETCH_SIZE });
    return (res.content ?? [])
      .filter((row) => row.isPinned)
      .slice(0, PINNED_DISPLAY_MAX)
      .map((row) => ({
        noticeId: row.noticeId,
        title: row.title,
      }));
  }, []);

  return (
    <PinnedNoticesBanner
      portalPath="/kiosk"
      fetchPinned={fetchPinned}
      variant="kiosk"
    />
  );
}
