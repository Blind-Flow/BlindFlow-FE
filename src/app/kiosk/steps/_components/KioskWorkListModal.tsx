"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";

import { kioskSelectedChipClassName } from "@/app/kiosk/_constants/kioskTheme";

import { KioskCuttingWorkModePanel } from "./KioskCuttingWorkModeModal";
import { KioskItemWorkListPanel } from "./KioskItemWorkListModal";
import { KioskWorkListJobFilesButton } from "./KioskWorkListJobFilesButton";
import {
  CUT_WIDTH_FILTER_ALL,
  CUT_WIDTH_FILTER_STORAGE_KEY,
  collectRollWidthFilterOptions,
  flattenCuttingPlanCuts,
  formatRollWidthFilterLabel,
  readCutWidthFilterMap,
} from "@/lib/kiosk/cutWorkList";
import {
  readKioskWorkListTab,
  writeKioskWorkListTab,
  type KioskWorkListTab,
} from "@/lib/kiosk/kioskStepLocalStorage";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";
import type { ItemDetailDto } from "@/types/job";
import type { KioskFieldSchemaItem } from "@/types/kioskSteps";
import type { ItemWorkListSectionInput } from "@/lib/kiosk/itemWorkList";

const WORK_LIST_TABS: { id: KioskWorkListTab; label: string }[] = [
  { id: "cutting", label: "Cutting" },
  { id: "items", label: "Items" },
];

export function KioskWorkListModal({
  open,
  onClose,
  stepId,
  jobId,
  hasCuttingPlan,
  cuttingPlan,
  sectionItems,
  completedCutKeys,
  cutProgressDoneCount,
  cutProgressTotalCount,
  onToggleCutDone,
  itemSection,
  visibleFieldKeys,
  fieldsSchema,
  completedItemIds,
  itemProgressDoneCount,
  itemProgressTotalCount,
  onToggleItemDone,
  actionError = null,
}: {
  open: boolean;
  onClose: () => void;
  stepId: number;
  jobId: number;
  hasCuttingPlan: boolean;
  cuttingPlan: CuttingPlanResponse | null;
  sectionItems: ItemDetailDto[];
  completedCutKeys: readonly string[];
  cutProgressDoneCount: number;
  cutProgressTotalCount: number;
  onToggleCutDone: (cutKey: string) => void;
  itemSection: ItemWorkListSectionInput | null;
  visibleFieldKeys: string[];
  fieldsSchema: KioskFieldSchemaItem[] | null | undefined;
  completedItemIds: readonly number[];
  itemProgressDoneCount: number;
  itemProgressTotalCount: number;
  onToggleItemDone: (itemId: number) => void;
  /** Inline error from item/cut toggles — the page-level message is hidden behind this full-screen modal. */
  actionError?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<KioskWorkListTab>("cutting");
  const [hasHydratedTab, setHasHydratedTab] = useState(false);
  const [widthFilter, setWidthFilter] = useState(CUT_WIDTH_FILTER_ALL);
  const [hasHydratedWidthFilter, setHasHydratedWidthFilter] = useState(false);

  const showCuttingTab = hasCuttingPlan && cuttingPlan != null;
  const resolvedTab: KioskWorkListTab = showCuttingTab ? activeTab : "items";
  const showWidthFilter = showCuttingTab && resolvedTab === "cutting";

  const rollWidthOptions = useMemo(() => {
    if (!cuttingPlan?.planData) return [];
    return collectRollWidthFilterOptions(flattenCuttingPlanCuts(cuttingPlan.planData));
  }, [cuttingPlan]);
  const progressDoneCount =
    resolvedTab === "cutting" ? cutProgressDoneCount : itemProgressDoneCount;
  const progressTotalCount =
    resolvedTab === "cutting" ? cutProgressTotalCount : itemProgressTotalCount;

  useEffect(() => {
    if (!open) {
      setHasHydratedTab(false);
      return;
    }
    if (!Number.isFinite(stepId)) return;
    setActiveTab(readKioskWorkListTab(stepId));
    setHasHydratedTab(true);
  }, [open, stepId]);

  useEffect(() => {
    if (!open || !showCuttingTab || !Number.isFinite(stepId)) {
      if (!open) setHasHydratedWidthFilter(false);
      return;
    }
    const map = readCutWidthFilterMap();
    const saved = map[String(stepId)];
    if (saved === CUT_WIDTH_FILTER_ALL) {
      setWidthFilter(CUT_WIDTH_FILTER_ALL);
    } else if (saved != null) {
      const target = Number.parseFloat(saved);
      const valid =
        Number.isFinite(target) &&
        rollWidthOptions.some((w) => w === target);
      setWidthFilter(valid ? saved : CUT_WIDTH_FILTER_ALL);
    } else {
      setWidthFilter(CUT_WIDTH_FILTER_ALL);
    }
    setHasHydratedWidthFilter(true);
  }, [open, rollWidthOptions, showCuttingTab, stepId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!open || !showCuttingTab || !hasHydratedWidthFilter || !Number.isFinite(stepId)) {
      return;
    }
    try {
      const map = readCutWidthFilterMap();
      map[String(stepId)] = widthFilter;
      window.localStorage.setItem(
        CUT_WIDTH_FILTER_STORAGE_KEY,
        JSON.stringify(map)
      );
    } catch {
      // Ignore storage failures.
    }
  }, [hasHydratedWidthFilter, open, showCuttingTab, stepId, widthFilter]);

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

  const selectTab = (tab: KioskWorkListTab) => {
    setActiveTab(tab);
    if (Number.isFinite(stepId)) {
      writeKioskWorkListTab(stepId, tab);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[160] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiosk-work-list-title"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-6 md:py-4">
        <div>
          <h2
            id="kiosk-work-list-title"
            className="text-lg font-semibold text-slate-900 md:text-xl"
          >
            Work list
          </h2>
          <p className="text-sm text-slate-600">
            {progressDoneCount}/{progressTotalCount} completed
            {showCuttingTab ? (
              <span className="text-slate-500">
                {" "}
                · {resolvedTab === "cutting" ? "cuts" : "items"}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {showWidthFilter ? (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <span className="font-medium">Width</span>
              <select
                value={widthFilter}
                onChange={(e) => setWidthFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
              >
                <option value={CUT_WIDTH_FILTER_ALL}>All widths</option>
                {rollWidthOptions.map((widthMm) => (
                  <option key={widthMm} value={String(widthMm)}>
                    {formatRollWidthFilterLabel(widthMm)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <KioskWorkListJobFilesButton jobId={jobId} />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            aria-label="Close work list"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      </header>

      {actionError ? (
        <div
          role="alert"
          className="shrink-0 border-b border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800 md:px-6"
        >
          {actionError}
        </div>
      ) : null}

      {showCuttingTab ? (
        <div
          className="flex shrink-0 gap-2 border-b border-slate-200 px-4 py-3 md:px-6"
          role="tablist"
          aria-label="Work list views"
        >
          {WORK_LIST_TABS.map((tab) => {
            const selected = hasHydratedTab && resolvedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(tab.id)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                  selected
                    ? kioskSelectedChipClassName
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {showCuttingTab && cuttingPlan ? (
          <div
            role="tabpanel"
            aria-hidden={resolvedTab !== "cutting"}
            className={
              resolvedTab === "cutting"
                ? "flex min-h-0 flex-1 flex-col overflow-hidden"
                : "hidden"
            }
          >
            <KioskCuttingWorkModePanel
              open={open}
              visible={resolvedTab === "cutting"}
              stepId={stepId}
              plan={cuttingPlan}
              sectionItems={sectionItems}
              completedCutKeys={completedCutKeys}
              widthFilter={widthFilter}
              onToggleCutDone={onToggleCutDone}
            />
          </div>
        ) : null}

        <div
          role="tabpanel"
          aria-hidden={showCuttingTab && resolvedTab !== "items"}
          className={
            !showCuttingTab || resolvedTab === "items"
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : "hidden"
          }
        >
          <KioskItemWorkListPanel
            open={open}
            stepId={stepId}
            section={itemSection}
            visibleFieldKeys={visibleFieldKeys}
            fieldsSchema={fieldsSchema}
            completedItemIds={completedItemIds}
            onToggleItemDone={onToggleItemDone}
          />
        </div>
      </div>
    </div>
  );
}
