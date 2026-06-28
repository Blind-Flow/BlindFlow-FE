"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { parseSafeClientReturnUrl } from "@/lib/client/clientPortalUrl";
import { getClientAccessToken } from "@/lib/auth/clientTokens";

type GuardState = "checking" | "authed";

/**
 * Protected `/client` routes — redirect to `/client/login` without client access token.
 */
export function ClientAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [state, setState] = useState<GuardState>("checking");

  useEffect(() => {
    if (!getClientAccessToken()) {
      const query = searchParams.toString();
      const returnPath = `${pathname}${query ? `?${query}` : ""}`;
      const safeReturn = parseSafeClientReturnUrl(returnPath);
      const loginUrl = safeReturn
        ? `/client/login?returnUrl=${encodeURIComponent(safeReturn)}`
        : "/client/login";
      router.replace(loginUrl);
      return;
    }
    setState("authed");
  }, [pathname, router, searchParams]);

  if (state !== "authed") {
    return (
      <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center gap-2 px-4">
        <p className="text-sm text-slate-600">Checking session…</p>
      </div>
    );
  }

  return <>{children}</>;
}
