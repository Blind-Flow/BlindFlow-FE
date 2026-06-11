"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { NotificationListRow } from "@/components/notifications/NotificationListRow";
import {
  getKioskNotifications,
  patchKioskNotificationRead,
  postKioskNotificationsReadAll,
} from "@/lib/api/kioskNotifications";
import { notificationDeepLink } from "@/lib/notifications/notificationDeepLink";
import { notificationErrorMessage } from "@/lib/notifications/notificationErrors";
import { NOTIFICATION_DEFAULT_SIZE } from "@/constants/notificationApi";
import { useKioskNotifications } from "@/lib/notifications/providers/KioskNotificationProvider";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { useHasKioskCredentials } from "@/lib/kiosk/useHasKioskCredentials";
import type { NotificationListItemResponse } from "@/types/notification";

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

export function KioskNotificationsPanel() {
  const router = useRouter();
  const hasKioskCreds = useHasKioskCredentials();
  const { refreshUnread } = useKioskNotifications();
  const [page, setPage] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<NotificationListItemResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markAllPending, setMarkAllPending] = useState(false);

  const load = useCallback(async () => {
    if (!hasKioskCredentials()) {
      setItems([]);
      setTotalElements(0);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getKioskNotifications({
        page,
        size: NOTIFICATION_DEFAULT_SIZE,
        unreadOnly: unreadOnly || undefined,
      });
      setItems(res.content);
      setTotalElements(res.totalElements);
    } catch (e) {
      setError(notificationErrorMessage(e));
      setItems([]);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(0);
  }, [unreadOnly]);

  const totalPages = lastPageIndex(totalElements, NOTIFICATION_DEFAULT_SIZE) + 1;
  const start = totalElements === 0 ? 0 : page * NOTIFICATION_DEFAULT_SIZE + 1;
  const end = Math.min((page + 1) * NOTIFICATION_DEFAULT_SIZE, totalElements);

  const handleMarkAllRead = async () => {
    setMarkAllPending(true);
    try {
      await postKioskNotificationsReadAll();
      await refreshUnread();
      await load();
    } catch (e) {
      setError(notificationErrorMessage(e));
    } finally {
      setMarkAllPending(false);
    }
  };

  const handleItemClick = async (item: NotificationListItemResponse) => {
    const link = notificationDeepLink(
      "kiosk",
      item.category,
      item.payload,
      item.jobId
    );
    if (!link) {
      setError("This notification has no linked screen.");
      return;
    }
    try {
      if (!item.read) {
        await patchKioskNotificationRead(item.notificationId);
        await refreshUnread();
      }
    } catch {
      /* navigate anyway */
    }
    router.push(link.href);
  };

  if (!hasKioskCreds) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="max-w-lg text-lg text-slate-700 md:text-xl">
          Configure device credentials in Setup to view notifications.
        </p>
        <Link
          href="/kiosk/setup"
          className="rounded-lg border border-[#0070ba] bg-white px-5 py-2.5 text-base font-semibold text-[#0070ba] hover:bg-slate-50"
        >
          Open Setup
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <Link
          href="/kiosk"
          className="mb-4 inline-flex min-h-12 items-center gap-2 text-base font-medium text-[#0070ba] hover:underline md:text-lg"
        >
          <ChevronLeft className="size-5 shrink-0" aria-hidden />
          Back to tasks
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
              Notifications
            </h1>
            <p className="mt-2 text-base text-slate-600 md:text-lg">
              Device inbox — newest first.
            </p>
          </div>
          <button
            type="button"
            disabled={markAllPending || totalElements === 0}
            onClick={() => void handleMarkAllRead()}
            className="min-h-12 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50 md:text-lg"
          >
            {markAllPending ? "Updating…" : "Mark all as read"}
          </button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <label className="inline-flex min-h-12 cursor-pointer items-center gap-3 text-base text-slate-800 md:text-lg">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="size-5 rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
          />
          Unread only
        </label>
        {!loading && !error ? (
          <span className="text-base text-slate-600 md:text-lg">
            {totalElements} notification{totalElements === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-3 px-4 py-16 text-base text-slate-500 md:text-lg">
            <Loader2 className="size-6 animate-spin" aria-hidden />
            Loading…
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-base text-rose-800 md:text-lg">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-4 py-16 text-center text-base text-slate-500 md:text-lg">
            {unreadOnly ? "No unread notifications." : "No notifications yet."}
          </p>
        ) : (
          <div>
            {items.map((item) => (
              <NotificationListRow
                key={item.notificationId}
                item={item}
                onClick={() => void handleItemClick(item)}
              />
            ))}
          </div>
        )}

        {!loading && !error && totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-4">
            <p className="text-base text-slate-600 md:text-lg">
              {totalElements > 0 ? `${start}–${end} / ${totalElements}` : "0"}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page <= 0}
                className="inline-flex min-h-12 items-center gap-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
              >
                <ChevronLeft className="size-5" aria-hidden />
                Prev
              </button>
              <span className="text-base text-slate-600 md:text-lg">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPage((p) =>
                    Math.min(
                      lastPageIndex(totalElements, NOTIFICATION_DEFAULT_SIZE),
                      p + 1
                    )
                  )
                }
                disabled={
                  page >= lastPageIndex(totalElements, NOTIFICATION_DEFAULT_SIZE)
                }
                className="inline-flex min-h-12 items-center gap-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-semibold text-slate-800 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
              >
                Next
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
