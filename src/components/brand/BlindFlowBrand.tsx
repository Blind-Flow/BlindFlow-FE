"use client";

import { useState } from "react";

type BlindFlowBrandProps = {
  subtitle?: string | null;
  className?: string;
};

export function BlindFlowBrand({ subtitle, className = "" }: BlindFlowBrandProps) {
  const [logoError, setLogoError] = useState(false);

  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${className}`}>
      <div className="flex h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200/80 md:h-10 md:w-10">
        {logoError ? (
          <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-[#0070ba] md:text-base">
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
      <div className="min-w-0 text-left leading-tight">
        <span className="block truncate text-sm font-semibold tracking-tight text-slate-900 md:text-base">
          BlindFlow
        </span>
        {subtitle ? (
          <span className="block truncate text-xs text-slate-600 md:text-sm">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
