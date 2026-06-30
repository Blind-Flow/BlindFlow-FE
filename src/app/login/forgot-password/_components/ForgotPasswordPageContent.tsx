"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ForgotPasswordFlow } from "@/components/auth/ForgotPasswordFlow";

export function ForgotPasswordPageContent() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const [logoError, setLogoError] = useState(false);

  return (
    <main className="min-h-screen bg-[#FFFFFF] text-slate-900">
      <div className="flex min-h-screen flex-col items-center justify-center px-6 py-10">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-slate-200 ring-1 ring-slate-200/80">
            {logoError ? (
              <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-slate-500">
                B
              </span>
            ) : (
              <img
                src="/company-logo.png"
                alt=""
                className="h-full w-full object-cover"
                onError={() => setLogoError(true)}
              />
            )}
          </div>
          <span className="text-2xl font-semibold tracking-tight">BlindFlow</span>
        </div>

        <ForgotPasswordFlow
          variant="office"
          loginHref="/login"
          initialEmail={initialEmail}
        />
      </div>
    </main>
  );
}
