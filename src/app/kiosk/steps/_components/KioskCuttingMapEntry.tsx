"use client";

import { useCallback, useMemo, useState } from "react";
import { Layers, Scissors } from "lucide-react";
import { getKioskCuttingPlan } from "@/lib/api/cuttingPlan";
import {
  cuttingPlanErrorMessage,
  displayCuttingPlanStoredErrorMessage,
  isCuttingPlanNotFound,
} from "@/lib/office/cuttingPlanErrors";
import { CuttingMapFullscreenModal } from "@/components/cutting-plan/CuttingMapFullscreenModal";
import { CuttingPlanPullSummary } from "@/components/cutting-plan/CuttingPlanPullSummary";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";
import { KioskCuttingPlanSectionSummaryModal } from "@/components/cutting-plan/KioskCuttingPlanSectionSummaryModal";
import { buildSectionItemDisplayIndex } from "@/lib/cuttingPlan/cuttingPlanItemLabel";
import type { ItemDetailDto } from "@/types/job";

export function KioskCuttingMapEntry({
  sectionId,
  sectionName,
  sectionItems,
}: {
  sectionId: number;
  sectionName?: string | null;
  sectionItems: ItemDetailDto[];
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<CuttingPlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const sectionDisplayIndexByItemId = useMemo(
    () => buildSectionItemDisplayIndex(sectionItems),
    [sectionItems]
  );

  const sectionLabel = sectionName?.trim() ? sectionName.trim() : "Section";

  const openMap = useCallback(async () => {
    setModalOpen(true);
    setLoading(true);
    setError(null);
    setEmptyMessage(null);
    setPlan(null);

    try {
      const res = await getKioskCuttingPlan(sectionId);
      if (res.status === "COMPLETED" && res.planData) {
        setPlan(res);
      } else if (res.status === "FAILED") {
        setError(
          displayCuttingPlanStoredErrorMessage(
            res.errorMessage,
            "Cutting plan failed. Ask office to recalculate."
          )
        );
      } else {
        setError("Cutting plan is not ready yet. Please try again shortly.");
      }
    } catch (err) {
      if (isCuttingPlanNotFound(err)) {
        setEmptyMessage(
          "Cutting map is not ready yet. Ask office to calculate the cutting plan for this section."
        );
      } else {
        setError(
          cuttingPlanErrorMessage(err, "Could not load cutting map.")
        );
      }
    } finally {
      setLoading(false);
    }
  }, [sectionId]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  return (
    <>
      <section
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 md:px-5 md:py-3.5"
        aria-labelledby="kiosk-cutting-map-heading"
      >
        <div className="min-w-0">
          <h2
            id="kiosk-cutting-map-heading"
            className="text-base font-semibold text-slate-800 md:text-lg"
          >
            Cutting map
          </h2>
          <p className="text-sm text-slate-500">{sectionLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void openMap()}
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50 md:min-h-12 md:px-5 md:text-base"
          >
            <Layers className="size-4 shrink-0 text-slate-500 md:size-5" aria-hidden />
            {loading ? "Loading…" : "Open map"}
          </button>
          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 shadow-sm hover:border-slate-400 hover:bg-slate-50 md:min-h-12 md:min-w-12"
            aria-label="Open cutting plan summary"
            title="Cutting plan summary"
          >
            <Scissors className="size-4 md:size-5" aria-hidden />
          </button>
        </div>
      </section>

      <CuttingMapFullscreenModal
        open={modalOpen}
        title={`Cutting map · ${sectionLabel}`}
        onClose={closeModal}
        loading={loading}
        error={error}
        emptyMessage={emptyMessage}
        planData={plan?.planData ?? null}
        layout="kiosk"
        summary={plan ? <CuttingPlanPullSummary plan={plan} /> : undefined}
        rollWidthAddon={
          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="inline-flex items-center justify-center rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Open cutting plan summary"
            title="Cutting plan summary"
          >
            <Scissors className="size-5" aria-hidden />
          </button>
        }
        sectionDisplayIndexByItemId={sectionDisplayIndexByItemId}
      />
      <KioskCuttingPlanSectionSummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        sectionId={sectionId}
        sectionName={sectionName}
        sectionItems={sectionItems}
      />
    </>
  );
}
