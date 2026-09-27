"use client";

import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";
import {
  blindflowPageShellClassName,
  blindflowPrimaryButtonClassName,
} from "@/lib/theme/blindflowTheme";

type LoginSplashProps = {
  portal: "client" | "office";
  onContinue: () => void;
};

const SPLASH_COPY = {
  // TEMPORARY: matches the status-only client portal (factory-status). Previous copy:
  // "Track your orders from registration to pickup." / View your jobs, Follow progress, Manage pickups.
  client: {
    portalLabel: "Client portal",
    pitch: "Check the status of your orders.",
    points: [
      "Search by order number",
      "See what's in progress",
      "Know when it's ready for pickup",
    ] as const,
    cta: "Get started",
  },
  office: {
    portalLabel: "Office portal",
    pitch: "Connect your factory floor to one digital workspace.",
    points: ["Run the floor", "Track every job", "Ship with confidence"] as const,
    cta: "Get started",
  },
} as const;

export function LoginSplash({ portal, onContinue }: LoginSplashProps) {
  const copy = SPLASH_COPY[portal];

  return (
    <main className={blindflowPageShellClassName}>
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <BlindFlowBrand
            subtitle={copy.portalLabel}
            size="xl"
            layout="stack"
            logoClassName="animate-splash-logo-in"
            textClassName="animate-fade-in-up-delay-1"
          />

          <p className="animate-fade-in-up-delay-2 mt-8 max-w-sm text-base leading-relaxed text-slate-600">
            {copy.pitch}
          </p>

          <ul className="mt-8 flex w-full max-w-xs flex-col gap-2.5 text-sm font-medium text-slate-800">
            {copy.points.map((point, index) => (
              <li
                key={point}
                className={
                  index === 0
                    ? "animate-fade-in-up-delay-3"
                    : index === 1
                      ? "animate-fade-in-up-delay-4"
                      : "animate-fade-in-up-delay-5"
                }
              >
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-fade-in-up-delay-6 flex shrink-0 flex-col gap-3">
          <button
            type="button"
            onClick={onContinue}
            className={`${blindflowPrimaryButtonClassName} min-h-12 w-full px-6 text-base`}
          >
            {copy.cta}
          </button>
        </div>
      </div>
    </main>
  );
}
