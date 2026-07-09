"use client";

import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";
import {
  blindflowCardClassName,
  blindflowCardHeaderClassName,
  blindflowPageShellClassName,
  blindflowPrimaryButtonClassName,
} from "@/lib/theme/blindflowTheme";

type LoginSplashProps = {
  portal: "client" | "office";
  onContinue: () => void;
};

const SPLASH_COPY = {
  client: {
    portalLabel: "Client portal",
    tagline: "Track your orders from registration to pickup.",
    cta: "Continue to sign in",
  },
  office: {
    portalLabel: "Office portal",
    tagline: "Connect your factory floor to one digital workspace.",
    cta: "Continue to sign in",
  },
} as const;

export function LoginSplash({ portal, onContinue }: LoginSplashProps) {
  const copy = SPLASH_COPY[portal];

  return (
    <div
      className={`flex min-h-dvh flex-col items-center justify-center px-5 py-8 sm:px-6 md:py-10 ${blindflowPageShellClassName}`}
    >
      <div className="animate-fade-in-up mx-auto flex w-full max-w-xl flex-col gap-6 md:max-w-2xl md:gap-8">
        <div className={blindflowCardClassName}>
          <div className={`${blindflowCardHeaderClassName} text-center sm:text-left`}>
            <div className="flex justify-center sm:justify-start">
              <BlindFlowBrand subtitle={copy.portalLabel} />
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
              Welcome
            </h1>
            <p className="mt-1 text-base text-slate-600">{copy.tagline}</p>
          </div>
        </div>

        <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:gap-6 md:p-8">
          <p className="text-center text-sm text-slate-600 md:text-base">
            Sign in to view jobs, track progress, and manage your orders.
          </p>
          <button
            type="button"
            onClick={onContinue}
            className={`${blindflowPrimaryButtonClassName} min-h-12 w-full px-6 text-base md:min-h-14 md:text-lg`}
          >
            {copy.cta}
          </button>
        </div>

        <p className="text-center text-xs text-slate-500 md:text-sm">
          Digital manufacturing management for World Blinds
        </p>
      </div>
    </div>
  );
}
