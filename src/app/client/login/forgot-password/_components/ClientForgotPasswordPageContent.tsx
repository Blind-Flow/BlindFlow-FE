"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ForgotPasswordFlow } from "@/components/auth/ForgotPasswordFlow";
import { ClientSupportContact } from "../../../_components/ClientSupportContact";

type Props = {
  /** "activate" is used by /client/activate (first-time password setup, #325). */
  mode?: "reset" | "activate";
};

export function ClientForgotPasswordPageContent({ mode = "reset" }: Props) {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const [logoError, setLogoError] = useState(false);

  return (
    <main className="relative flex min-h-dvh min-h-screen flex-col bg-[#FFFFFF] px-4 py-8 text-slate-900">
      <div className="mx-auto flex w-full max-w-[min(100%,24rem)] flex-1 flex-col justify-center">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex items-center justify-center gap-3">
            <div className="flex h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-200 ring-1 ring-slate-200/80">
              {logoError ? (
                <span className="flex h-full w-full items-center justify-center text-base font-semibold text-slate-500">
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
            <div className="text-left">
              <h1 className="text-xl font-semibold tracking-tight">BlindFlow</h1>
              <p className="text-sm text-slate-600">Client portal</p>
            </div>
          </div>
        </div>

        <ForgotPasswordFlow
          loginHref="/client/login"
          initialEmail={initialEmail}
          mode={mode}
        />

        <ClientSupportContact className="mt-8" />
      </div>
    </main>
  );
}
