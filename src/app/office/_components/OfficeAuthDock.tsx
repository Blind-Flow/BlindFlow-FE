"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logout as logoutApi } from "@/lib/api/auth";
import { clearAuthTokens, getAccessToken } from "@/lib/auth/tokens";

/**
 * Office 좌하단 고정 영역. 현재는 로그아웃만 (추후 마이페이지 등 확장).
 */
export function OfficeAuthDock() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      if (getAccessToken()) {
        await logoutApi().catch(() => {
          /* 서버 오류여도 클라이언트 세션은 정리 */
        });
      }
    } finally {
      clearAuthTokens();
      setPending(false);
      router.push("/login");
    }
  }

  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-50 flex flex-col gap-1">
      <div className="pointer-events-auto flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white/95 shadow-md shadow-slate-900/10 backdrop-blur-sm ring-1 ring-slate-900/5">
        <button
          type="button"
          onClick={handleLogout}
          disabled={pending}
          className="flex h-11 w-11 items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0070ba] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden />
        </button>
      </div>
    </div>
  );
}
