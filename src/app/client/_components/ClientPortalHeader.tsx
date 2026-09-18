"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Megaphone, PackageCheck } from "lucide-react";
import { ClientNotificationBell } from "@/app/client/_components/ClientNotificationBell";
import { ClientPortalBrand } from "@/app/client/_components/ClientPortalBrand";

export function ClientPortalHeader() {
  const pathname = usePathname();
  const onNotices = pathname.startsWith("/client/notices");
  const onFactoryStatus = pathname.startsWith("/client/factory-status");

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-2.5 shadow-sm">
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
          {onFactoryStatus || onNotices ? null : <ClientNotificationBell />}
        </div>
      </div>
    </header>
  );
}
