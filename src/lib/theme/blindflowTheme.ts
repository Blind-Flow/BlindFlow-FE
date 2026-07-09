/**
 * Shared BlindFlow visual theme — Clean Factory (brand blue + calm slate).
 */

export const BLINDFLOW_BRAND = {
  blue: "#0070ba",
  blueDark: "#005ea6",
} as const;

export const blindflowPrimaryButtonClassName =
  "inline-flex items-center justify-center rounded-lg bg-[#0070ba] font-semibold text-white hover:bg-[#005ea6] disabled:cursor-not-allowed disabled:opacity-50";

export const blindflowInputClassName =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none ring-slate-900/10 placeholder:text-slate-400 focus:ring-4 md:min-h-11 md:px-3.5 md:py-3";

export const blindflowPageShellClassName =
  "flex min-h-dvh flex-col bg-gradient-to-b from-slate-50 to-slate-100 text-slate-900 antialiased selection:bg-[#0070ba]/20";

export const blindflowCardClassName =
  "overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm";

export const blindflowCardHeaderClassName =
  "bg-gradient-to-r from-[#0070ba]/10 via-[#0070ba]/5 to-transparent px-6 py-5 md:px-8 md:py-6";
