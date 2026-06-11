"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";
import { getOfficeCuttingPlan } from "@/lib/api/cuttingPlan";
import { isCuttingPlanNotFound } from "@/lib/office/cuttingPlanErrors";
import {
  formatCuttingFabricGroupLabelFromGroup,
} from "@/lib/cuttingPlan/formatFabricGroupLabel";
import { segmentCutsByRollWidth } from "@/lib/cuttingPlan/cuttingMapRollWidthBlocks";
import { buildSectionItemDisplayIndex } from "@/lib/cuttingPlan/cuttingPlanItemLabel";
import { formatCutCombination } from "@/lib/cuttingPlan/formatCutCombination";

function isFiniteRollWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function CuttingPlanSectionSummaryModal({
  open,
  onClose,
  onOpenFullCuttingPlan,
  section,
}: {
  open: boolean;
  onClose: () => void;
  onOpenFullCuttingPlan: () => void;
  section: {
    sectionId: number;
    sectionName?: string;
    sectionItems: { itemId: number }[];
  };
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<CuttingPlanResponse | null>(null);

  const displayIndexByItemId = useMemo(
    () => buildSectionItemDisplayIndex(section.sectionItems),
    [section.sectionItems]
  );

  useEffect(() => {
    if (!open) return;

    setLoading(true);
    setError(null);
    setPlan(null);

    const controller = new AbortController();
    void getOfficeCuttingPlan(section.sectionId)
      .then((res) => {
        if (controller.signal.aborted) return;
        setPlan(res);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (isCuttingPlanNotFound(err)) {
          setPlan(null);
          setError(null);
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load cutting plan.");
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
      });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      controller.abort();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, section.sectionId]);

  const renderContent = useMemo(() => {
    if (loading) {
      return (
        <div className="flex items-center justify-center gap-2 py-12 text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          Loading cutting plan…
        </div>
      );
    }

    if (error) {
      return (
        <div className="mx-auto max-w-lg rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center">
          <p className="text-base font-medium text-red-900">{error}</p>
        </div>
      );
    }

    if (!plan) {
      return (
        <p className="text-sm text-slate-500">
          No cutting plan exists for this section.
        </p>
      );
    }

    const fabricGroups = plan.planData?.fabric_groups ?? [];
    if (!fabricGroups.length) {
      return (
        <p className="text-sm text-slate-500">
          No fabric group details available in this cutting plan.
        </p>
      );
    }

    return (
      <div className="space-y-4">
        {fabricGroups.map((group, groupIndex) => {
          const groupLabel = formatCuttingFabricGroupLabelFromGroup(group);
          const items = group.items ?? [];
          const widthBlocks = segmentCutsByRollWidth(
            group.cuts ?? [],
            "asc"
          );

          return (
            <div
              key={groupLabel + "-" + groupIndex}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
            >
              <p className="mb-2 text-xs font-semibold text-slate-800">
                {groupLabel}
              </p>

              {widthBlocks.length === 0 ? (
                <p className="text-sm text-slate-500">No cuts.</p>
              ) : (
                <div className="space-y-3">
                  {widthBlocks.map((block, blockIndex) => {
                    const rollLabel = isFiniteRollWidth(block.rollWidthMm)
                      ? `${block.rollWidthMm} mm`
                      : "— mm";
                    return (
                      <section
                        key={`${rollLabel}-${blockIndex}`}
                        className="rounded-md border border-slate-200 bg-white p-3"
                      >
                        <h4 className="text-[11px] font-semibold text-slate-700">
                          Roll {rollLabel} ({block.cuts.length} cuts)
                        </h4>
                        <div className="mt-2 space-y-2">
                          {block.cuts
                            .slice()
                            .sort((a, b) => a.cut_sequence - b.cut_sequence)
                            .map((cut) => (
                              <p
                                key={`${cut.roll_width_mm}-${cut.cut_sequence}`}
                                className="text-[11px] leading-relaxed text-slate-900"
                                title={`Cut #${cut.cut_sequence}`}
                              >
                                <span className="font-semibold">Cut #{cut.cut_sequence}</span>
                                {" · "}
                                Pull {cut.pull_length_mm} mm ·{" "}
                                {formatCutCombination(
                                  cut,
                                  displayIndexByItemId,
                                  items
                                )}
                              </p>
                            ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }, [loading, error, plan, displayIndexByItemId]);

  if (!open) return null;

  const title = `${section.sectionName?.trim() || `Section #${section.sectionId}`} · Cutting plan`;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cutting-plan-section-summary-title"
        className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2
            id="cutting-plan-section-summary-title"
            className="text-sm font-semibold uppercase tracking-wide text-slate-600"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[calc(90vh-3.5rem)] overflow-y-auto p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              Waste is hidden in this summary.
            </p>
            <button
              type="button"
              className="shrink-0 text-[11px] font-medium text-[#0070ba] hover:text-[#005ea6]"
              onClick={onOpenFullCuttingPlan}
            >
              Open full cutting plan
            </button>
          </div>

          {renderContent}
        </div>
      </div>
    </div>
  );
}

