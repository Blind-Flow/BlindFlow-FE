"use client";

import { BlindFlowBrand } from "@/components/brand/BlindFlowBrand";
import { blindflowPageShellClassName } from "@/lib/theme/blindflowTheme";

type LoginExitOverlayProps = {
  message?: string;
  portal?: "client" | "office";
};

const PORTAL_LABEL = {
  client: "Client portal",
  office: "Office portal",
} as const;

export function LoginExitOverlay({
  message = "Signing you in…",
  portal = "office",
}: LoginExitOverlayProps) {
  return (
    <div
      className={`animate-fade-in fixed inset-0 z-50 flex flex-col items-center justify-center px-6 ${blindflowPageShellClassName}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="animate-splash-logo-in flex flex-col items-center">
        <BlindFlowBrand subtitle={PORTAL_LABEL[portal]} />
        <p className="animate-fade-in-up-delay-1 mt-6 text-base text-slate-600">
          {message}
        </p>
      </div>
    </div>
  );
}
