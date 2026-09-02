"use client";

import { useEffect, type ReactNode } from "react";
import { Loader2, X } from "lucide-react";
import { CuttingMapView, type CuttingMapLayout } from "./CuttingMapView";
import type { CuttingPlanData } from "@/types/cuttingPlan";

export function CuttingMapFullscreenModal({
  open,
  title,
  onClose,
  loading,
  error,
  emptyMessage,
  planData,
  summary,
  rollWidthAddon,
  sectionDisplayIndexByItemId = null,
  layout = "office",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string | null;
  planData?: CuttingPlanData | null;
  summary?: ReactNode;
  /** Optional: kiosk 등에서 DESC/ASC 왼쪽에 붙일 추가 요소 */
  rollWidthAddon?: ReactNode;
  sectionDisplayIndexByItemId?: Map<number, number> | null;
  /** Office (default) always shows waste; Kiosk hides waste ≤800mm */
  layout?: CuttingMapLayout;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cutting-map-modal-title"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-6 md:py-4">
        <h2
          id="cutting-map-modal-title"
          className="text-lg font-semibold text-slate-900 md:text-xl"
        >
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          aria-label="Close cutting map"
        >
          <X className="size-6" aria-hidden />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
        {loading ? (
          <p className="flex items-center justify-center gap-2 py-16 text-lg text-slate-600">
            <Loader2 className="size-6 animate-spin" aria-hidden />
            Loading cutting map…
          </p>
        ) : error ? (
          <div className="mx-auto max-w-lg rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
            <p className="text-lg text-red-900">{error}</p>
          </div>
        ) : emptyMessage ? (
          <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 px-6 py-10 text-center">
            <p className="text-lg text-amber-950">{emptyMessage}</p>
          </div>
        ) : planData ? (
          <>
            {summary}
            <CuttingMapView
              planData={planData}
              compact
              layout={layout}
              rollWidthAddon={rollWidthAddon}
              sectionDisplayIndexByItemId={sectionDisplayIndexByItemId}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
