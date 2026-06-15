"use client";

import { useState } from "react";

type LoginSplashProps = {
  portal: "client" | "office";
  onContinue: () => void;
};

const SPLASH_COPY = {
  client: {
    portalLabel: "Client portal",
    tagline: "Track your orders from registration to pickup.",
    cta: "Let's get started",
  },
  office: {
    portalLabel: "Office portal",
    tagline: "Connect your factory floor to one digital workspace.",
    cta: "Let's get started",
  },
} as const;

export function LoginSplash({ portal, onContinue }: LoginSplashProps) {
  const [logoError, setLogoError] = useState(false);
  const copy = SPLASH_COPY[portal];

  return (
    <div className="flex min-h-dvh min-h-screen flex-col items-center justify-center px-6 py-10 text-center">
      <div className="flex w-full max-w-sm flex-col items-center">
        <div className="animate-splash-logo-in flex h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-slate-200 ring-1 ring-slate-200/80">
          {logoError ? (
            <span className="flex h-full w-full items-center justify-center text-xl font-semibold text-slate-500">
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

        <p className="animate-fade-in-up mt-6 text-sm font-medium tracking-wide text-slate-500">
          World Blinds
        </p>
        <h1 className="animate-fade-in-up-delay-1 mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          BlindFlow
        </h1>
        <p className="animate-fade-in-up-delay-2 mt-1 text-sm text-slate-600">
          {copy.portalLabel}
        </p>
        <p className="animate-fade-in-up-delay-3 mt-5 whitespace-nowrap text-[13px] text-slate-600 sm:text-[15px]">
          {copy.tagline}
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="animate-fade-in-up-delay-4 mt-10 min-h-[48px] w-full max-w-xs rounded-full bg-[#0070ba] px-8 py-3 text-base font-medium text-white transition-colors hover:bg-[#005ea6] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          {copy.cta}
        </button>
      </div>
    </div>
  );
}
