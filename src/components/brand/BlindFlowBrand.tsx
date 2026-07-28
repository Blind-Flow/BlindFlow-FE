"use client";

import { useState } from "react";

type BlindFlowBrandProps = {
  subtitle?: string | null;
  className?: string;
  /** Larger mark for splash / welcome screens. */
  size?: "default" | "lg" | "xl";
  /** Vertical stack for centered splash intros. */
  layout?: "inline" | "stack";
  logoClassName?: string;
  textClassName?: string;
};

export function BlindFlowBrand({
  subtitle,
  className = "",
  size = "default",
  layout = "inline",
  logoClassName = "",
  textClassName = "",
}: BlindFlowBrandProps) {
  const [logoError, setLogoError] = useState(false);
  const isStack = layout === "stack";
  const logoClass =
    size === "xl"
      ? "h-16 w-16"
      : size === "lg"
        ? "h-12 w-12"
        : "h-9 w-9 md:h-10 md:w-10";
  const titleClass =
    size === "xl"
      ? "text-xl"
      : size === "lg"
        ? "text-base"
        : "text-sm md:text-base";
  const subtitleClass =
    size === "xl"
      ? "text-sm"
      : size === "lg"
        ? "text-sm"
        : "text-xs md:text-sm";
  const fallbackClass =
    size === "xl"
      ? "text-lg"
      : size === "lg"
        ? "text-base"
        : "text-sm md:text-base";

  return (
    <div
      className={`flex min-w-0 ${
        isStack
          ? "flex-col items-center gap-4 text-center"
          : `items-center ${size === "default" ? "gap-2.5" : "gap-3"}`
      } ${className}`}
    >
      <div
        className={`flex shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/80 ${logoClass} ${logoClassName}`}
      >
        {logoError ? (
          <span
            className={`flex h-full w-full items-center justify-center font-semibold text-[#0070ba] ${fallbackClass}`}
          >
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
      <div
        className={`min-w-0 leading-tight ${isStack ? "text-center" : "text-left"} ${textClassName}`}
      >
        <span
          className={`block truncate font-semibold tracking-tight text-slate-900 ${titleClass}`}
        >
          BlindFlow
        </span>
        {subtitle ? (
          <span
            className={`mt-0.5 block truncate text-slate-600 ${subtitleClass}`}
          >
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
