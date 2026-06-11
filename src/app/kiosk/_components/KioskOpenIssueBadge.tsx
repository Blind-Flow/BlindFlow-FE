"use client";

import { Flag } from "lucide-react";

export function KioskOpenIssueBadge({
  count,
  className = "",
  onClick,
  size = "md",
}: {
  count: number;
  className?: string;
  onClick?: () => void;
  size?: "sm" | "md";
}) {
  if (!Number.isFinite(count) || count <= 0) return null;

  const iconClass = size === "sm" ? "size-4" : "size-5 md:size-6";
  const textClass =
    size === "sm"
      ? "text-sm font-semibold tabular-nums"
      : "text-base font-semibold tabular-nums md:text-lg";
  const padClass =
    size === "sm" ? "gap-1 px-2 py-0.5" : "gap-1.5 px-2.5 py-1 md:px-3 md:py-1.5";

  const label = `Open issues (${count})`;
  const inner = (
    <>
      <Flag className={`${iconClass} shrink-0 text-amber-700`} aria-hidden />
      <span className={`${textClass} text-amber-900`}>({count})</span>
    </>
  );

  const sharedClass = `inline-flex items-center rounded-md bg-amber-100 ${padClass} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${sharedClass} hover:bg-amber-200/90`}
        aria-label={label}
        title={label}
      >
        {inner}
      </button>
    );
  }

  return (
    <span className={sharedClass} aria-label={label} title={label}>
      {inner}
    </span>
  );
}
