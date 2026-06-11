"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getClientAccessToken } from "@/lib/auth/clientTokens";

/** `/client` — redirect to jobs or login based on client token */
export default function ClientIndexPage() {
  const router = useRouter();

  useEffect(() => {
    if (getClientAccessToken()) {
      router.replace("/client/jobs");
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
