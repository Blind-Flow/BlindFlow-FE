"use client";

import { useCallback } from "react";
import { PinnedNoticesBanner } from "@/components/notices/PinnedNoticesBanner";
import { getClientNotices } from "@/lib/api/clientNotices";

const PINNED_FETCH_SIZE = 20;
const PINNED_DISPLAY_MAX = 2;

export function ClientPinnedNoticesBanner() {
  const fetchPinned = useCallback(async () => {
    const res = await getClientNotices({ page: 0, size: PINNED_FETCH_SIZE });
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
      portalPath="/client"
      fetchPinned={fetchPinned}
      variant="client"
    />
  );
}
