"use client";

import { RefreshCw } from "lucide-react";

export const kioskToolbarIconButtonClassName =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-white hover:text-[#0070ba] disabled:cursor-not-allowed disabled:opacity-50 md:h-12 md:w-12";

export const kioskToolbarIconClassName = "size-6 md:size-7";

type KioskRefreshIconButtonProps = {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** Accessible name and tooltip */
  label?: string;
  className?: string;
};

export function KioskRefreshIconButton({
  onClick,
  disabled = false,
  loading = false,
  label = "Refresh",
  className,
}: KioskRefreshIconButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={
        className
          ? `${kioskToolbarIconButtonClassName} ${className}`
          : kioskToolbarIconButtonClassName
      }
    >
      <RefreshCw
        className={`${kioskToolbarIconClassName} ${loading ? "animate-spin" : ""}`}
        aria-hidden
      />
    </button>
  );
}
