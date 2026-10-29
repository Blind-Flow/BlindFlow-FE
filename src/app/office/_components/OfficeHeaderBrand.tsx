"use client";

import Link from "next/link";
import { useState } from "react";

export function OfficeHeaderBrand() {
  const [logoError, setLogoError] = useState(false);

  return (
    <Link
      href="/office/factory-status"
      className="flex items-center gap-3 text-lg font-semibold tracking-tight text-slate-900 hover:text-[#0070ba]"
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
      <span>BlindFlow Office</span>
    </Link>
  );
}
