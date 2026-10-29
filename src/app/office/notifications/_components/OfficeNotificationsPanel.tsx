"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { NotificationListRow } from "@/components/notifications/NotificationListRow";
import {
  getOfficeNotifications,
  patchOfficeNotificationRead,
  postOfficeNotificationsReadAll,
} from "@/lib/api/officeNotifications";
import { notificationDeepLink } from "@/lib/notifications/notificationDeepLink";
import { notificationErrorMessage } from "@/lib/notifications/notificationErrors";
import { NOTIFICATION_DEFAULT_SIZE } from "@/constants/notificationApi";
import { useOfficeNotifications } from "@/lib/notifications/providers/OfficeNotificationProvider";
import type { NotificationListItemResponse } from "@/types/notification";

function lastPageIndex(totalElements: number, size: number): number {
  if (totalElements <= 0) return 0;
  return Math.max(0, Math.ceil(totalElements / size) - 1);
}

export function OfficeNotificationsPanel() {
  const router = useRouter();
  const { refreshUnread } = useOfficeNotifications();
  const [page, setPage] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<NotificationListItemResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markAllPending, setMarkAllPending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOfficeNotifications({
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
      await postOfficeNotificationsReadAll();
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
      "office",
      item.category,
      item.payload,
      item.jobId
    );
    if (!link) {
      setError("This notification has no linked page.");
      return;
    }
    try {
      if (!item.read) {
        await patchOfficeNotificationRead(item.notificationId);
        await refreshUnread();
      }
    } catch {
      /* navigate anyway */
    }
    router.push(link.href);
  };

  return (
    <div className="animate-fade-in mx-auto max-w-3xl">
      <div className="mb-6">
        <Link
          href="/office/factory-status"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0070ba] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Back to Factory Status
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Office inbox — newest first.
            </p>
          </div>
          <button
            type="button"
            disabled={markAllPending || totalElements === 0}
            onClick={() => void handleMarkAllRead()}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
          >
            {markAllPending ? "Updating…" : "Mark all as read"}
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="rounded border-slate-300 text-[#0070ba] focus:ring-[#0070ba]"
          />
          Unread only
        </label>
        {!loading && !error ? (
          <span className="text-sm text-slate-500">
            {totalElements} notification{totalElements === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            Loading…
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-sm text-rose-700">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-slate-500">
            {unreadOnly ? "No unread notifications." : "No notifications yet."}
          </p>
        ) : (
          <div>
            {items.map((item) => (
              <NotificationListRow
                key={item.notificationId}
                item={item}
                showMeta={false}
                onClick={() => void handleItemClick(item)}
              />
            ))}
          </div>
        )}

        {!loading && !error && totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3">
            <p className="text-sm text-slate-600">
              {totalElements > 0 ? `${start}–${end} / ${totalElements}` : "0"}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page <= 0}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
                Prev
              </button>
              <span className="text-sm text-slate-600">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPage((p) => Math.min(lastPageIndex(totalElements, NOTIFICATION_DEFAULT_SIZE), p + 1))
                }
                disabled={page >= lastPageIndex(totalElements, NOTIFICATION_DEFAULT_SIZE)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
