"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Megaphone, MessageCircle, PackageCheck } from "lucide-react";
import { ClientPortalBrand } from "@/app/client/_components/ClientPortalBrand";
import { useClientConversationBadge } from "@/app/client/_components/ClientConversationBadgeProvider";
import { CONVERSATION_ENABLED } from "@/constants/conversation";

export function ClientPortalHeader() {
  const pathname = usePathname();
  const onNotices = pathname.startsWith("/client/notices");
  const onFactoryStatus = pathname.startsWith("/client/factory-status");
  const onMessages = pathname.startsWith("/client/messages");
  const { count: unreadMessages } = useClientConversationBadge();
  const messagesBadge =
    unreadMessages > 0 ? (unreadMessages > 99 ? "99+" : String(unreadMessages)) : null;

  return (
    <header
      id="client-portal-header"
      className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-2.5 shadow-sm"
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
        <ClientPortalBrand />
        <div className="flex shrink-0 items-center gap-0.5">
          <Link
            href="/client/factory-status"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2 ${
              onFactoryStatus
                ? "bg-[#0070ba]/10 text-[#0070ba]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            aria-label="Job Status"
            aria-current={onFactoryStatus ? "page" : undefined}
            title="Job Status"
          >
            <PackageCheck className="h-5 w-5" aria-hidden />
          </Link>
          {CONVERSATION_ENABLED ? (
            <Link
              href="/client/messages"
              className={`relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2 ${
                onMessages
                  ? "bg-[#0070ba]/10 text-[#0070ba]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
              aria-label={messagesBadge ? `Messages, ${unreadMessages} unread` : "Messages"}
              aria-current={onMessages ? "page" : undefined}
              title="Messages"
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              {messagesBadge ? (
                <span className="absolute right-0.5 top-0.5 flex min-h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-[#0070ba] px-1 text-[10px] font-bold leading-none text-white">
                  {messagesBadge}
                </span>
              ) : null}
            </Link>
          ) : null}
          <Link
            href="/client/notices"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2 ${
              onNotices
                ? "bg-[#0070ba]/10 text-[#0070ba]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            aria-label="Notices"
            aria-current={onNotices ? "page" : undefined}
            title="Notices"
          >
            <Megaphone className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}
