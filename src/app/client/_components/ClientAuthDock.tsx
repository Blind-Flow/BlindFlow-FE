"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { CircleUser, LogOut } from "lucide-react";
import { logoutClientPortal } from "@/lib/api/auth";

const dockButtonClass =
  "flex h-11 w-11 items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0070ba] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

export function ClientAuthDock() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, setPending] = useState(false);

  const onAccount = pathname.startsWith("/client/account");
  // 대화창 입력줄(+ JOB# 버튼)과 겹쳐서 Messages 화면에서는 숨김
  const hidden = pathname.startsWith("/client/messages");

  async function handleLogout() {
    setPending(true);
    try {
      await logoutClientPortal();
    } finally {
      setPending(false);
      router.replace("/client/login");
    }
  }

  if (hidden) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-50 flex flex-col gap-1">
      <div className="pointer-events-auto flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white/95 shadow-md shadow-slate-900/10 backdrop-blur-sm ring-1 ring-slate-900/5">
        <Link
          href="/client/account"
          className={`${dockButtonClass} ${
            onAccount ? "bg-[#0070ba]/10 text-[#0070ba]" : ""
          }`}
          aria-label="Account"
          aria-current={onAccount ? "page" : undefined}
          title="Account"
        >
          <CircleUser className="h-5 w-5 shrink-0" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={pending}
          className={`${dockButtonClass} border-t border-slate-200`}
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden />
        </button>
      </div>
    </div>
  );
}
