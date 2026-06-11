"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getClientAccessToken } from "@/lib/auth/clientTokens";

type GuardState = "checking" | "authed";

/**
 * Protected `/client` routes — redirect to `/client/login` without client access token.
 */
export function ClientAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<GuardState>("checking");

  useEffect(() => {
    if (!getClientAccessToken()) {
      router.replace("/client/login");
      return;
    }
    setState("authed");
  }, [router]);

  if (state !== "authed") {
    return (
      <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center gap-2 px-4">
        <p className="text-sm text-slate-600">Checking session…</p>
      </div>
    );
  }

  return <>{children}</>;
}
