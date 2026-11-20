"use client";

import { useCallback, useMemo, useState } from "react";
import { Scissors } from "lucide-react";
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

/**
 * Cutting map(전체 화면) + Cutting plan 요약 모달 상태/로딩을 묶은 hook.
 * 진입 버튼은 호출하는 쪽(Job info 모달)이 그리고, `modals`는 항상 마운트해 둔다.
 */
export function useKioskCuttingMap({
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

  const openSummary = useCallback(() => setSummaryOpen(true), []);

  const modals = (
    <>
      <CuttingMapFullscreenModal
        open={modalOpen}
        title={`Cutting map · ${sectionLabel}`}
        onClose={() => setModalOpen(false)}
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

  return { openMap, openSummary, loading, sectionLabel, modals };
}
