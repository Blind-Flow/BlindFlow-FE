"use client";

import type { ReactNode } from "react";

import { KioskRefreshIconButton } from "@/app/kiosk/_components/KioskRefreshIconButton";

type KioskPageHeaderProps = {
  title: string;
  onRefresh?: () => void;
  refreshDisabled?: boolean;
  refreshLoading?: boolean;
  refreshLabel?: string;
  /** Extra actions beside refresh (optional) */
  trailing?: ReactNode;
};

export function KioskPageHeader({
  title,
  onRefresh,
  refreshDisabled = false,
  refreshLoading = false,
  refreshLabel = "Refresh",
  trailing,
}: KioskPageHeaderProps) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4 md:mb-5">
      <h1 className="min-w-0 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
        {title}
      </h1>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        {onRefresh ? (
          <KioskRefreshIconButton
            onClick={onRefresh}
            disabled={refreshDisabled}
            loading={refreshLoading}
            label={refreshLabel}
          />
        ) : null}
      </div>
    </div>
  );
}
