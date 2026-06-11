"use client";

import {
  formatNotificationCategoryLabel,
  formatNotificationDateTime,
} from "@/lib/notifications/formatNotificationDisplay";
import type { NotificationListItemResponse } from "@/types/notification";

function formatNotificationSummary(item: NotificationListItemResponse): string {
  const title = item.title?.trim();
  const body = item.body?.trim();
  if (title && body) return `${title}: ${body}`;
  return title || body || "";
}

export function NotificationListRow({
  item,
  onClick,
  compact = false,
  showMeta = true,
}: {
  item: NotificationListItemResponse;
  onClick: () => void;
  compact?: boolean;
  showMeta?: boolean;
}) {
  const meta = [
    item.jobId != null ? `Job ${item.payload?.jobNo ?? item.jobId}` : null,
    item.payload?.issueId != null ? `Issue #${item.payload.issueId}` : null,
    item.payload?.pickupRequestId != null
      ? `Pickup #${item.payload.pickupRequestId}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const summaryLine = formatNotificationSummary(item);
  const isUnread = !item.read;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full border-b border-slate-100 border-l-[3px] px-4 text-left transition-colors last:border-b-0 ${
        compact ? "py-3" : "py-4"
      } ${
        isUnread
          ? "border-l-[#0070ba] bg-sky-50 hover:bg-sky-100/80"
          : "border-l-transparent bg-white hover:bg-slate-50"
      }`}
    >
      {compact ? (
        <>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {isUnread ? (
              <span
                className="size-1.5 shrink-0 rounded-full bg-[#0070ba]"
                aria-hidden
              />
            ) : null}
            <span
              className={`text-xs font-medium uppercase tracking-wide ${
                isUnread ? "text-[#0070ba]" : "text-slate-400"
              }`}
            >
              {formatNotificationCategoryLabel(item.category)}
            </span>
          </span>
          <p
            className={`mt-1 line-clamp-2 text-sm ${
              isUnread ? "font-semibold text-slate-900" : "text-slate-700"
            }`}
          >
            {summaryLine}
          </p>
          <div className="mt-1 flex justify-end">
            <time
              className={`text-xs ${
                isUnread ? "font-medium text-slate-700" : "text-slate-500"
              }`}
              dateTime={item.createdAt}
            >
              {formatNotificationDateTime(item.createdAt)}
            </time>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              {isUnread ? (
                <span
                  className="size-1.5 shrink-0 rounded-full bg-[#0070ba]"
                  aria-hidden
                />
              ) : null}
              <span
                className={`text-xs font-medium uppercase tracking-wide ${
                  isUnread ? "text-[#0070ba]" : "text-slate-400"
                }`}
              >
                {formatNotificationCategoryLabel(item.category)}
              </span>
            </span>
            <time
              className={`shrink-0 text-xs ${
                isUnread ? "font-medium text-slate-700" : "text-slate-500"
              }`}
              dateTime={item.createdAt}
            >
              {formatNotificationDateTime(item.createdAt)}
            </time>
          </div>
          <p
            className={`mt-1 text-sm ${
              isUnread ? "font-semibold text-slate-900" : "font-medium text-slate-800"
            }`}
          >
            {item.title}
          </p>
          <p
            className={`mt-0.5 line-clamp-3 text-sm ${
              isUnread ? "text-slate-700" : "text-slate-600"
            }`}
          >
            {item.body}
          </p>
        </>
      )}
      {!compact && showMeta && meta ? (
        <p className="mt-1 text-xs text-slate-500">{meta}</p>
      ) : null}
    </button>
  );
}
