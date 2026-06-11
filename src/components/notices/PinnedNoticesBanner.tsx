"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Pin } from "lucide-react";

export type PinnedNoticeRow = {
  noticeId: number;
  title: string;
};

type Props = {
  portalPath: "/client" | "/kiosk";
  fetchPinned: () => Promise<PinnedNoticeRow[]>;
  variant?: "client" | "kiosk";
};

export function PinnedNoticesBanner({
  portalPath,
  fetchPinned,
  variant = "client",
}: Props) {
  const [pinned, setPinned] = useState<PinnedNoticeRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchPinned()
      .then((items) => {
        if (!cancelled) setPinned(items);
      })
      .catch(() => {
        if (!cancelled) setPinned([]);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPinned]);

  if (pinned.length === 0) return null;

  const isKiosk = variant === "kiosk";

  return (
    <div
      className={`space-y-2 ${isKiosk ? "mb-2" : "mb-4"}`}
      role="region"
      aria-label="Pinned notices"
    >
      {pinned.map((row) => (
        <Link
          key={row.noticeId}
          href={`${portalPath}/notices/${row.noticeId}`}
          className={`flex items-center gap-2.5 rounded-xl border border-amber-200/90 bg-gradient-to-r from-amber-50 to-amber-50/40 shadow-sm ring-1 ring-amber-100 transition-colors hover:border-amber-300 hover:from-amber-50/90 ${
            isKiosk
              ? "min-h-12 gap-3 px-4 py-3 md:min-h-14 md:px-5"
              : "px-3 py-3"
          }`}
        >
          <Pin
            className={`shrink-0 text-amber-600 ${isKiosk ? "size-5 md:size-6" : "h-4 w-4"}`}
            aria-hidden
          />
          <span
            className={`min-w-0 flex-1 truncate font-semibold text-amber-950 ${
              isKiosk ? "text-base md:text-lg" : "text-sm"
            }`}
          >
            {row.title?.trim() || "Notice"}
          </span>
        </Link>
      ))}
    </div>
  );
}
