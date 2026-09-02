"use client";

import { useState, type ReactNode } from "react";
import { CuttingMapCutCanvas } from "./CuttingMapCutCanvas";
import {
  planDataNeedsRollWidthSort,
  RollWidthSortControl,
} from "./RollWidthSortControl";
import {
  cuttingFabricGroupKey,
  formatCuttingFabricGroupLabelFromGroup,
} from "@/lib/cuttingPlan/formatFabricGroupLabel";
import { formatCuttingLengthM } from "@/lib/cuttingPlan/formatCuttingPlan";
import {
  formatGroupRollWidthsSummary,
  resolveGroupPullMm,
} from "@/lib/cuttingPlan/buildCuttingPlanSummaries";
import {
  cuttingCutReactKey,
  segmentCutsByRollWidth,
  type RollWidthSortOrder,
} from "@/lib/cuttingPlan/cuttingMapRollWidthBlocks";
import type { CuttingPlanCut, CuttingPlanData, CuttingPlanFabricGroup } from "@/types/cuttingPlan";

export type CuttingMapLayout = "default" | "office" | "kiosk";

export type { RollWidthSortOrder } from "./RollWidthSortControl";

function formatRollWidthSectionTitle(rollWidthMm: number, cutCount: number): string {
  const widthLabel = Number.isFinite(rollWidthMm)
    ? `${Math.round(rollWidthMm)} mm`
    : "— mm";
  return `${widthLabel} roll · ${cutCount} cut${cutCount === 1 ? "" : "s"}`;
}

export function CuttingMapView({
  planData,
  compact = false,
  maxCutWidthPx,
  layout = "default",
  rollWidthSort: rollWidthSortProp,
  onRollWidthSortChange,
  hideRollWidthSort = false,
  rollWidthAddon,
  sectionDisplayIndexByItemId = null,
}: {
  planData: CuttingPlanData;
  compact?: boolean;
  maxCutWidthPx?: number;
  /** Office/Kiosk: denser grid and plan item indices on map */
  layout?: CuttingMapLayout;
  rollWidthSort?: RollWidthSortOrder;
  onRollWidthSortChange?: (order: RollWidthSortOrder) => void;
  hideRollWidthSort?: boolean;
  /** Optional: DESC/ASC 버튼 왼쪽에 렌더할 요소 (예: 요약 아이콘) */
  rollWidthAddon?: ReactNode;
  /** Section items table order → map/summary item numbers */
  sectionDisplayIndexByItemId?: Map<number, number> | null;
}) {
  const isOfficeLayout = layout === "office";
  /** Office and Kiosk share the dense grid + fixed-card treatment; only the map's waste display differs. */
  const isDenseLayout = isOfficeLayout || layout === "kiosk";
  const resolvedMaxCutWidthPx = maxCutWidthPx ?? 720;
  const cutsGridClass = isDenseLayout
    ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    : "grid gap-6 lg:grid-cols-2";
  const groups = planData.fabric_groups ?? [];

  const [internalSort, setInternalSort] = useState<RollWidthSortOrder>("desc");
  const rollWidthSort = rollWidthSortProp ?? internalSort;
  const setRollWidthSort = onRollWidthSortChange ?? setInternalSort;

  const showRollWidthSort =
    !hideRollWidthSort && planDataNeedsRollWidthSort(planData);

  if (groups.length === 0) {
    return (
      <p className="text-sm text-slate-500">No fabric groups in plan data.</p>
    );
  }

  function renderCutCard(
    cut: CuttingPlanCut,
    cutIndex: number,
    items: CuttingPlanFabricGroup["items"]
  ) {
    const key = cuttingCutReactKey(cut, cutIndex);
    if (isDenseLayout) {
      return (
        <div key={key} className="aspect-[4/3] w-full min-h-0 overflow-visible">
          <CuttingMapCutCanvas
            cut={cut}
            items={items}
            compact={compact}
            display={layout === "kiosk" ? "kiosk" : "office"}
            sectionDisplayIndexByItemId={sectionDisplayIndexByItemId}
          />
        </div>
      );
    }
    return (
      <CuttingMapCutCanvas
        key={key}
        cut={cut}
        items={items}
        maxWidthPx={resolvedMaxCutWidthPx}
        compact={compact}
        display="default"
      />
    );
  }

  return (
    <div className="space-y-6">
      {showRollWidthSort ? (
        <div className="flex items-center justify-end gap-2">
          {rollWidthAddon}
          <RollWidthSortControl
            value={rollWidthSort}
            onChange={setRollWidthSort}
            compact={compact}
          />
        </div>
      ) : null}

      {groups.map((group) => {
        const pullMm = resolveGroupPullMm(group);
        const pullText = formatCuttingLengthM(pullMm);
        const rollsSummary = formatGroupRollWidthsSummary(group);
        const groupLabel = formatCuttingFabricGroupLabelFromGroup(group);
        const widthBlocks = segmentCutsByRollWidth(
          group.cuts ?? [],
          rollWidthSort
        );

        return (
          <div
            key={cuttingFabricGroupKey(group)}
            className="rounded-lg border border-slate-200 bg-white p-3 md:p-4"
          >
            <h3 className="text-sm font-semibold text-slate-900 md:text-base">
              {groupLabel}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {pullText !== "—" ? (
                <>
                  Pull <span className="font-medium text-slate-800">{pullText}</span>
                  {" · "}
                </>
              ) : null}
              {group.total_cuts} cut{group.total_cuts === 1 ? "" : "s"}
              {rollsSummary ? ` · rolls: ${rollsSummary}` : ""}
            </p>

            {group.cuts.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No cuts in this group.</p>
            ) : (
              <div>
                {widthBlocks.map((block, blockIndex) => (
                  <section
                    key={`${block.rollWidthMm}-${blockIndex}`}
                    className={
                      blockIndex === 0
                        ? "mt-4"
                        : "mt-6 border-t border-slate-200 pt-4"
                    }
                    aria-label={formatRollWidthSectionTitle(
                      block.rollWidthMm,
                      block.cuts.length
                    )}
                  >
                    <h4 className="text-xs font-semibold text-slate-800 md:text-sm">
                      {formatRollWidthSectionTitle(
                        block.rollWidthMm,
                        block.cuts.length
                      )}
                    </h4>
                    <div className={`mt-3 ${cutsGridClass}`}>
                      {block.cuts.map((cut, cutIndex) =>
                        renderCutCard(cut, cutIndex, group.items)
                      )}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
