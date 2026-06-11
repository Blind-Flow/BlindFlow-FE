"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Loader2 } from "lucide-react";

import { NotificationListRow } from "@/components/notifications/NotificationListRow";
import {
  getKioskNotifications,
  patchKioskNotificationRead,
  postKioskNotificationsReadAll,
} from "@/lib/api/kioskNotifications";
import { notificationDeepLink } from "@/lib/notifications/notificationDeepLink";
import { notificationErrorMessage } from "@/lib/notifications/notificationErrors";
import { useKioskNotifications } from "@/lib/notifications/providers/KioskNotificationProvider";
import { useHasKioskCredentials } from "@/lib/kiosk/useHasKioskCredentials";
import type { NotificationListItemResponse } from "@/types/notification";

const DROPDOWN_SIZE = 5;

export function KioskNotificationBell() {
  const router = useRouter();
  const hasKioskCreds = useHasKioskCredentials();
  const { unreadCount, unreadLoading, refreshUnread } = useKioskNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationListItemResponse[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const loadDropdown = useCallback(async () => {
    if (!hasKioskCreds) {
      setItems([]);
      setListError(null);
      return;
    }
    setListLoading(true);
    setListError(null);
    try {
      const res = await getKioskNotifications({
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
  }, [hasKioskCreds]);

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
      await postKioskNotificationsReadAll();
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
      "kiosk",
      item.category,
      item.payload,
      item.jobId
    );
    if (!link) return;

    setOpen(false);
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

  const badge =
    hasKioskCreds && unreadCount > 0
      ? unreadCount > 99
        ? "99+"
        : String(unreadCount)
      : null;

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <button
        type="button"
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-white hover:text-[#0070ba] md:h-12 md:w-12"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          badge
            ? `Notifications, ${badge} unread`
            : "Notifications"
        }
        onClick={() => setOpen((v) => !v)}
      >
        <Bell className="size-6 md:size-7" aria-hidden />
        {badge ? (
          <span className="absolute -right-0.5 -top-0.5 flex min-h-[1.25rem] min-w-[1.25rem] items-center justify-center rounded-full bg-[#0070ba] px-1 text-[11px] font-bold leading-none text-white">
            {badge}
          </span>
        ) : null}
        {unreadLoading && hasKioskCreds ? (
          <span className="absolute bottom-0 right-0">
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-slate-400"
              aria-hidden
            />
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute right-0 z-50 mt-2 w-[min(100vw-2.5rem,24rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
          role="dialog"
          aria-label="Recent notifications"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-base font-semibold text-slate-900">
              Notifications
            </h2>
            <button
              type="button"
              disabled={actionPending || !hasKioskCreds || unreadCount === 0}
              onClick={() => void handleMarkAllRead()}
              className="text-sm font-medium text-[#0070ba] hover:underline disabled:pointer-events-none disabled:opacity-50"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-[min(28rem,60vh)] overflow-y-auto">
            {!hasKioskCreds ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-slate-600">
                  Configure device credentials in Setup to view notifications.
                </p>
                <Link
                  href="/kiosk/setup"
                  className="mt-3 inline-block text-sm font-medium text-[#0070ba] hover:underline"
                  onClick={() => setOpen(false)}
                >
                  Open Setup
                </Link>
              </div>
            ) : listLoading ? (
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

          <div className="border-t border-slate-200 bg-slate-50/80 px-4 py-3 text-center">
            <Link
              href="/kiosk/notifications"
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
