"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Loader2 } from "lucide-react";

import { NotificationListRow } from "@/components/notifications/NotificationListRow";
import {
  getOfficeNotifications,
  patchOfficeNotificationRead,
  postOfficeNotificationsReadAll,
} from "@/lib/api/officeNotifications";
import { notificationDeepLink } from "@/lib/notifications/notificationDeepLink";
import { notificationErrorMessage } from "@/lib/notifications/notificationErrors";
import { useOfficeNotifications } from "@/lib/notifications/providers/OfficeNotificationProvider";
import type { NotificationListItemResponse } from "@/types/notification";

const DROPDOWN_SIZE = 5;

export function OfficeNotificationBell() {
  const router = useRouter();
  const { unreadCount, unreadLoading, refreshUnread } = useOfficeNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationListItemResponse[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const loadDropdown = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const res = await getOfficeNotifications({
        page: 0,
        size: DROPDOWN_SIZE,
      });
      setItems(res.content);
    } catch (e) {
      setListError(notificationErrorMessage(e));
      setItems([]);
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadDropdown();
    void refreshUnread();
  }, [open, loadDropdown, refreshUnread]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const el = rootRef.current;
      if (el && !el.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const handleMarkAllRead = async () => {
    setActionPending(true);
    try {
      await postOfficeNotificationsReadAll();
      await refreshUnread();
      await loadDropdown();
    } catch (e) {
      setListError(notificationErrorMessage(e));
    } finally {
      setActionPending(false);
    }
  };

  const handleItemClick = async (item: NotificationListItemResponse) => {
    const link = notificationDeepLink(
      "office",
      item.category,
      item.payload,
      item.jobId
    );
    if (!link) return;

    setOpen(false);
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

  const badge =
    unreadCount > 0 ? (unreadCount > 99 ? "99+" : String(unreadCount)) : null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0070ba] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        onClick={() => setOpen((v) => !v)}
      >
        <Bell className="h-5 w-5 shrink-0" aria-hidden />
        {badge ? (
          <span className="absolute -right-0.5 -top-0.5 flex min-h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-[#0070ba] px-1 text-[10px] font-bold leading-none text-white">
            {badge}
          </span>
        ) : null}
        {unreadLoading ? (
          <span className="absolute bottom-0 right-0">
            <Loader2
              className="h-3 w-3 animate-spin text-slate-400"
              aria-hidden
            />
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute right-0 z-50 mt-2 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
          role="dialog"
          aria-label="Recent notifications"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
            <button
              type="button"
              disabled={actionPending || unreadCount === 0}
              onClick={() => void handleMarkAllRead()}
              className="text-xs font-medium text-[#0070ba] hover:underline disabled:pointer-events-none disabled:opacity-50"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
            {listLoading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Loading…
              </div>
            ) : listError ? (
              <p className="px-4 py-6 text-sm text-rose-700">{listError}</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No notifications yet.
              </p>
            ) : (
              items.map((item) => (
                <NotificationListRow
                  key={item.notificationId}
                  item={item}
                  compact
                  onClick={() => void handleItemClick(item)}
                />
              ))
            )}
          </div>

          <div className="border-t border-slate-200 bg-slate-50/80 px-4 py-2.5 text-center">
            <Link
              href="/office/notifications"
              className="text-sm font-medium text-[#0070ba] hover:underline"
              onClick={() => setOpen(false)}
            >
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
