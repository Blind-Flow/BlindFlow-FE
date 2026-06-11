"use client";

import { Megaphone, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { KioskNotificationBell } from "@/app/kiosk/_components/KioskNotificationBell";
import { KioskNotificationMenuLink } from "@/app/kiosk/_components/KioskNotificationMenuLink";

const navLinkClass =
  "inline-flex min-h-12 w-[7.25rem] shrink-0 flex-none items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-semibold leading-snug text-slate-800 hover:bg-slate-50 sm:w-[8.5rem] sm:px-2.5 sm:text-sm md:min-h-14 md:w-[9.75rem] md:text-base";

export function KioskMenuBar() {
  const pathname = usePathname();
  const onNotices = pathname.startsWith("/kiosk/notices");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    close();
  }, [pathname, close]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      const el = containerRef.current;
      if (!el || !(event.target instanceof Node)) return;
      if (!el.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  return (
    <div ref={containerRef} className="relative z-40 mb-4 md:mb-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 md:gap-4 md:pb-4">
        <div className="relative inline-flex min-w-0 max-w-full items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
          <button
            type="button"
            className="inline-flex min-h-11 shrink-0 items-center justify-center border-r border-slate-200 bg-white px-3 py-2 text-slate-800 hover:bg-slate-50 md:min-h-12 md:px-4"
            aria-expanded={open}
            aria-controls="kiosk-menu-panel"
            id="kiosk-menu-trigger"
            aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
            title="Menu"
            onClick={() => setOpen((v) => !v)}
          >
            <Menu className="size-5 shrink-0 md:size-6" strokeWidth={2} aria-hidden />
          </button>

          {open ? (
            <div
              id="kiosk-menu-panel"
              role="region"
              aria-labelledby="kiosk-menu-trigger"
              className="flex max-w-[calc(100vw-2rem)] flex-nowrap items-stretch gap-2 overflow-x-auto border-r border-slate-200 bg-white p-2 sm:gap-2.5 sm:p-3 md:gap-3"
            >
              <Link href="/kiosk" className={navLinkClass} onClick={close}>
                Tasks
              </Link>
              <Link href="/kiosk/issues" className={navLinkClass} onClick={close}>
                Issues
              </Link>
              <Link href="/kiosk/job-bay-assignments" className={navLinkClass} onClick={close}>
                Bay assignments
              </Link>
              <KioskNotificationMenuLink className={navLinkClass} onNavigate={close} />
              <Link href="/kiosk/setup" className={navLinkClass} onClick={close}>
                Setup
              </Link>
            </div>
          ) : null}

          <button
            type="button"
            className="inline-flex min-h-11 items-center whitespace-nowrap border-0 bg-white px-3 py-2 text-base font-semibold text-slate-800 hover:bg-slate-50 md:min-h-12 md:px-4 md:text-lg"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="kiosk-menu-panel"
          >
            Menu
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/kiosk/notices"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors md:h-12 md:w-12 ${
              onNotices
                ? "bg-[#0070ba]/10 text-[#0070ba]"
                : "text-slate-700 hover:bg-white hover:text-[#0070ba]"
            }`}
            aria-label="Notices"
            aria-current={onNotices ? "page" : undefined}
            title="Notices"
          >
            <Megaphone className="size-6 md:size-7" aria-hidden />
          </Link>
          <KioskNotificationBell />
        </div>
      </div>
    </div>
  );
}
