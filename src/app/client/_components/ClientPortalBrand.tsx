"use client";

import Link from "next/link";
import { useState } from "react";

export function ClientPortalBrand({
  homeHref = "/client/factory-status",
}: {
  homeHref?: string;
}) {
  const [logoError, setLogoError] = useState(false);

  return (
    <Link
      href={homeHref}
      className="flex min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#0070ba] focus-visible:ring-offset-2"
    >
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
      <div className="min-w-0 text-left leading-tight">
        <span className="block truncate text-sm font-semibold tracking-tight text-slate-900">
          BlindFlow
        </span>
        <span className="block truncate text-xs text-slate-600">Client portal</span>
      </div>
    </Link>
  );
}
