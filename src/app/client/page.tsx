"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getClientAccessToken } from "@/lib/auth/clientTokens";

/**
 * `/client` — redirect to factory-status or login based on client token.
 * TEMPORARY: lands on factory-status (not jobs) while the excel-based bridge
 * is the primary source of truth during E2E rollout.
 */
export default function ClientIndexPage() {
  const router = useRouter();

  useEffect(() => {
    if (getClientAccessToken()) {
      router.replace("/client/factory-status");
    } else {
      router.replace("/client/login");
    }
  }, [router]);

  return (
    <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center gap-2 px-4">
      <p className="text-sm text-slate-600">Redirecting…</p>
    </div>
  );
}
