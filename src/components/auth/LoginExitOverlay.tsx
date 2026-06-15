"use client";

import { useState } from "react";

type LoginExitOverlayProps = {
  message?: string;
};

export function LoginExitOverlay({
  message = "Signing you in…",
}: LoginExitOverlayProps) {
  const [logoError, setLogoError] = useState(false);

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="animate-splash-logo-in flex h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-200 ring-1 ring-slate-200/80">
        {logoError ? (
          <span className="flex h-full w-full items-center justify-center text-lg font-semibold text-slate-500">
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
      <p className="animate-fade-in-up-delay-1 mt-5 text-sm text-slate-600">
        {message}
      </p>
    </div>
  );
}
