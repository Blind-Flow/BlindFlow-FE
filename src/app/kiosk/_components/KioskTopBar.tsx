"use client";

import { Loader2, LogOut, Megaphone, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { KioskNotificationBell } from "@/app/kiosk/_components/KioskNotificationBell";
import { KioskNotificationMenuLink } from "@/app/kiosk/_components/KioskNotificationMenuLink";
import {
  kioskToolbarIconButtonClassName,
  kioskToolbarIconClassName,
} from "@/app/kiosk/_components/KioskRefreshIconButton";
import { getKioskMe } from "@/lib/api/kioskMe";
import { hasKioskCredentials } from "@/lib/kiosk/kioskCredentials";
import { useKioskWorker } from "@/lib/kiosk/KioskWorkerContext";
import { useKioskResumeRefetch } from "@/lib/kiosk/useKioskResumeRefetch";

const navLinkClass =
  "inline-flex min-h-12 w-[7.25rem] shrink-0 flex-none items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-semibold leading-snug text-slate-800 hover:bg-slate-50 sm:w-[8.5rem] sm:px-2.5 sm:text-sm md:min-h-14 md:w-[9.75rem] md:text-base";

const pageTitleClassName =
  "text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl";

type KioskTopBarProps = {
  /** When false (e.g. setup), hide workstation · worker and clock-out */
  showSession?: boolean;
};

export function KioskTopBar({ showSession = true }: KioskTopBarProps) {
  const pathname = usePathname();
  const onNotices = pathname.startsWith("/kiosk/notices");
  const [open, setOpen] = useState(false);
  const [workstationName, setWorkstationName] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    sessionWorkerName,
    isClockingOut,
    clockOut,
    clockOutError,
  } = useKioskWorker();

  const close = useCallback(() => setOpen(false), []);

  const loadWorkstationName = useCallback(async () => {
    if (!showSession || !hasKioskCredentials()) {
      setWorkstationName(null);
      return;
    }
    try {
      const me = await getKioskMe();
      setWorkstationName(me.workstationName?.trim() || null);
    } catch {
      setWorkstationName(null);
    }
  }, [showSession]);

  useEffect(() => {
    void loadWorkstationName();
  }, [loadWorkstationName]);

  useKioskResumeRefetch(
    useCallback(() => {
      void loadWorkstationName();
    }, [loadWorkstationName]),
    showSession && hasKioskCredentials()
  );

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

  const contextLabel = useMemo(() => {
    if (!showSession) return null;
    const parts: string[] = [];
    if (workstationName) parts.push(workstationName);
    if (sessionWorkerName) parts.push(sessionWorkerName);
    return parts.length > 0 ? parts.join(" · ") : null;
  }, [showSession, sessionWorkerName, workstationName]);

  const showContext = showSession && !open && contextLabel != null;

  return (
    <div ref={containerRef} className="relative z-40 mb-4 md:mb-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 md:gap-4 md:pb-4">
        <div className="relative inline-flex min-w-0 max-w-full shrink items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
          <button
            type="button"
            className="inline-flex min-h-11 shrink-0 items-center justify-center border-r border-slate-200 bg-white px-3 py-2 text-slate-800 hover:bg-slate-50 md:min-h-12 md:px-4"
            aria-expanded={open}
            aria-controls="kiosk-menu-panel"
            id="kiosk-menu-trigger"
            aria-label={open ? "Close menu" : "Open menu"}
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
              <Link
                href="/kiosk/job-bay-assignments"
                className={navLinkClass}
                onClick={close}
              >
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

        {showContext ? (
          <p
            className={`min-w-0 flex-1 truncate px-2 text-center ${pageTitleClassName}`}
            title={contextLabel ?? undefined}
          >
            {contextLabel}
          </p>
        ) : (
          <div className="min-w-0 flex-1" aria-hidden />
        )}

        <div className="flex shrink-0 items-center gap-1">
          {showSession ? (
            <button
              type="button"
              disabled={isClockingOut}
              onClick={() => void clockOut()}
              aria-label={isClockingOut ? "Clocking out" : "Clock out"}
              title="Clock out"
              className={kioskToolbarIconButtonClassName}
            >
              {isClockingOut ? (
                <Loader2
                  className={`${kioskToolbarIconClassName} animate-spin`}
                  aria-hidden
                />
              ) : (
                <LogOut className={kioskToolbarIconClassName} aria-hidden />
              )}
            </button>
          ) : null}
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
      {showSession && clockOutError ? (
        <p className="mt-1 text-right text-xs text-red-700 md:text-sm">
          {clockOutError}
        </p>
      ) : null}
    </div>
  );
}
