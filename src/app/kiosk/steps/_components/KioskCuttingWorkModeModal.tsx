"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

import { CuttingMapCutCanvas } from "@/components/cutting-plan/CuttingMapCutCanvas";
import { buildSectionItemDisplayIndex } from "@/lib/cuttingPlan/cuttingPlanItemLabel";
import {
  clampCutSummaryWidthPx,
  CUT_SUMMARY_WIDTH_DEFAULT_PX,
  CUT_SUMMARY_WIDTH_STORAGE_KEY,
  CUT_WIDTH_FILTER_ALL,
  CUT_WIDTH_FILTER_STORAGE_KEY,
  collectRollWidthFilterOptions,
  filterCutWorkEntriesByRollWidth,
  findCurrentCutWorkEntry,
  flattenCuttingPlanCuts,
  formatRollWidthFilterLabel,
  readCutSummaryWidthMap,
  readCutWidthFilterMap,
  type CutWorkListEntry,
} from "@/lib/kiosk/cutWorkList";
import type { CuttingPlanResponse } from "@/types/cuttingPlan";
import type { ItemDetailDto } from "@/types/job";

function groupCutWorkEntriesByFabric(
  entries: CutWorkListEntry[]
): [string, CutWorkListEntry[]][] {
  const grouped = new Map<string, CutWorkListEntry[]>();
  for (const entry of entries) {
    const bucket = grouped.get(entry.fabricLabel);
    if (bucket) {
      bucket.push(entry);
    } else {
      grouped.set(entry.fabricLabel, [entry]);
    }
  }
  return [...grouped.entries()];
}

export function KioskCuttingWorkModeModal({
  open,
  onClose,
  stepId,
  plan,
  sectionItems,
  completedCutKeys,
  progressDoneCount,
  progressTotalCount,
  onToggleCutDone,
}: {
  open: boolean;
  onClose: () => void;
  stepId: number;
  plan: CuttingPlanResponse;
  sectionItems: ItemDetailDto[];
  completedCutKeys: readonly string[];
  progressDoneCount: number;
  progressTotalCount: number;
  onToggleCutDone: (cutKey: string) => void;
}) {
  const [widthFilter, setWidthFilter] = useState(CUT_WIDTH_FILTER_ALL);
  const [hasHydratedWidthFilter, setHasHydratedWidthFilter] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [summaryWidthPx, setSummaryWidthPx] = useState(CUT_SUMMARY_WIDTH_DEFAULT_PX);
  const [hasHydratedSummaryWidth, setHasHydratedSummaryWidth] = useState(false);
  const [selectedCutKey, setSelectedCutKey] = useState<string | null>(null);
  const [shouldAutoAdvance, setShouldAutoAdvance] = useState(false);

  const planData = plan.planData;
  const allEntries = useMemo(
    () => (planData ? flattenCuttingPlanCuts(planData) : []),
    [planData]
  );

  const rollWidthOptions = useMemo(
    () => collectRollWidthFilterOptions(allEntries),
    [allEntries]
  );

  const filteredEntries = useMemo(
    () => filterCutWorkEntriesByRollWidth(allEntries, widthFilter),
    [allEntries, widthFilter]
  );

  const groupedSummaryEntries = useMemo(
    () => groupCutWorkEntriesByFabric(filteredEntries),
    [filteredEntries]
  );

  const completedSet = useMemo(
    () => new Set(completedCutKeys),
    [completedCutKeys]
  );

  const currentEntry = useMemo(
    () => findCurrentCutWorkEntry(filteredEntries, completedSet),
    [completedSet, filteredEntries]
  );

  const displayEntry = useMemo((): CutWorkListEntry | null => {
    if (filteredEntries.length === 0) return null;
    if (selectedCutKey) {
      const selected =
        filteredEntries.find((entry) => entry.cutKey === selectedCutKey) ?? null;
      if (selected) return selected;
    }
    if (currentEntry) return currentEntry;
    const ordered = [...filteredEntries].sort(
      (a, b) => a.planOrderIndex - b.planOrderIndex
    );
    return ordered[ordered.length - 1] ?? null;
  }, [currentEntry, filteredEntries, selectedCutKey]);

  const isDisplayDone =
    displayEntry != null && completedSet.has(displayEntry.cutKey);

  const allFilteredDone =
    filteredEntries.length > 0 &&
    filteredEntries.every((entry) => completedSet.has(entry.cutKey));

  const sectionDisplayIndexByItemId = useMemo(
    () => buildSectionItemDisplayIndex(sectionItems),
    [sectionItems]
  );

  const beginSummaryResize = useCallback(
    (clientX: number) => {
      const startX = clientX;
      const startWidth = summaryWidthPx;

      const onMove = (x: number) => {
        setSummaryWidthPx(clampCutSummaryWidthPx(startWidth + (x - startX)));
      };

      const onMouseMove = (ev: MouseEvent) => onMove(ev.clientX);
      const onMouseUp = () => {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      const onTouchMove = (ev: TouchEvent) => {
        if (ev.touches.length > 0) onMove(ev.touches[0].clientX);
      };
      const onTouchEnd = () => {
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", onTouchEnd);
        window.removeEventListener("touchcancel", onTouchEnd);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
      window.addEventListener("touchmove", onTouchMove, { passive: true });
      window.addEventListener("touchend", onTouchEnd);
      window.addEventListener("touchcancel", onTouchEnd);
    },
    [summaryWidthPx]
  );

  useEffect(() => {
    if (!open) {
      setSelectedCutKey(null);
      setShouldAutoAdvance(false);
      return;
    }
    if (filteredEntries.length === 0) {
      setSelectedCutKey(null);
      return;
    }
    if (shouldAutoAdvance) {
      setSelectedCutKey(currentEntry?.cutKey ?? filteredEntries[0].cutKey);
      setShouldAutoAdvance(false);
      return;
    }
    if (selectedCutKey == null) {
      setSelectedCutKey(currentEntry?.cutKey ?? filteredEntries[0].cutKey);
      return;
    }
    const exists = filteredEntries.some((entry) => entry.cutKey === selectedCutKey);
    if (!exists) {
      setSelectedCutKey(currentEntry?.cutKey ?? filteredEntries[0].cutKey);
    }
  }, [currentEntry, filteredEntries, open, selectedCutKey, shouldAutoAdvance]);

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

  useEffect(() => {
    if (!open || !Number.isFinite(stepId)) return;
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
  }, [open, rollWidthOptions, stepId]);

  useEffect(() => {
    if (!open) setHasHydratedWidthFilter(false);
  }, [open]);

  useEffect(() => {
    if (!open || !Number.isFinite(stepId)) return;
    const map = readCutSummaryWidthMap();
    const saved = map[String(stepId)];
    setSummaryWidthPx(
      saved != null ? clampCutSummaryWidthPx(saved) : CUT_SUMMARY_WIDTH_DEFAULT_PX
    );
    setHasHydratedSummaryWidth(true);
  }, [open, stepId]);

  useEffect(() => {
    if (!open) setHasHydratedSummaryWidth(false);
  }, [open]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!open || !hasHydratedWidthFilter || !Number.isFinite(stepId)) return;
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
  }, [hasHydratedWidthFilter, open, stepId, widthFilter]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!open || !hasHydratedSummaryWidth || !Number.isFinite(stepId)) return;
    try {
      const map = readCutSummaryWidthMap();
      map[String(stepId)] = summaryWidthPx;
      window.localStorage.setItem(
        CUT_SUMMARY_WIDTH_STORAGE_KEY,
        JSON.stringify(map)
      );
    } catch {
      // Ignore storage failures.
    }
  }, [hasHydratedSummaryWidth, open, stepId, summaryWidthPx]);

  if (!open || !planData) return null;

  return (
    <div
      className="fixed inset-0 z-[160] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiosk-cutting-work-mode-title"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-6">
        <div>
          <h2
            id="kiosk-cutting-work-mode-title"
            className="text-lg font-semibold text-slate-900 md:text-xl"
          >
            Work list
          </h2>
          <p className="text-xs text-slate-600 md:text-sm">
            {progressDoneCount}/{progressTotalCount} completed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4 md:p-6">
        {allEntries.length === 0 ? (
          <p className="text-sm text-slate-500">No cuts in this cutting plan.</p>
        ) : filteredEntries.length === 0 ? (
          <p className="text-sm text-slate-500">
            No cuts for the selected roll width.
          </p>
        ) : displayEntry ? (
          <div className="mx-auto flex h-full min-h-0 w-full max-w-[1400px]">
            {summaryOpen ? (
              <div
                className="relative flex h-full min-h-0 shrink-0"
                style={{ width: summaryWidthPx }}
              >
                <aside className="flex h-full min-h-0 w-full flex-col rounded-lg border border-slate-200 bg-slate-50">
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
                    <p className="text-sm font-semibold text-slate-900">Cut summary</p>
                    <button
                      type="button"
                      onClick={() => setSummaryOpen(false)}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      aria-label="Hide cut summary"
                    >
                      <PanelLeftClose className="size-5" aria-hidden />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto p-3">
                    <div className="space-y-3">
                      {groupedSummaryEntries.map(([fabricLabel, entries]) => (
                        <section key={fabricLabel} className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            {fabricLabel}
                          </p>
                          <div className="space-y-2">
                            {entries.map((entry) => {
                              const done = completedSet.has(entry.cutKey);
                              const selected = displayEntry.cutKey === entry.cutKey;
                              return (
                                <button
                                  key={entry.cutKey}
                                  type="button"
                                  onClick={() => setSelectedCutKey(entry.cutKey)}
                                  className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                                    selected
                                      ? "border-slate-900 bg-white"
                                      : "border-slate-200 bg-white hover:bg-slate-100"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs font-semibold text-slate-900">
                                      Cut #{entry.cut.cut_sequence}
                                    </p>
                                    <span
                                      className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                        done
                                          ? "bg-emerald-100 text-emerald-800"
                                          : "bg-slate-200 text-slate-800"
                                      }`}
                                    >
                                      {done ? "Done" : "Pending"}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-slate-700">
                                    Width{" "}
                                    {formatRollWidthFilterLabel(entry.cut.roll_width_mm)}
                                    {" · "}
                                    Pull {entry.cut.pull_length_mm} mm
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                  </div>
                </aside>
                <button
                  type="button"
                  aria-label="Resize cut summary panel"
                  className="absolute -right-2 top-0 z-10 flex h-full w-4 cursor-col-resize items-center justify-center touch-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    beginSummaryResize(e.clientX);
                  }}
                  onTouchStart={(e) => {
                    if (e.touches.length > 0) {
                      e.preventDefault();
                      beginSummaryResize(e.touches[0].clientX);
                    }
                  }}
                >
                  <span
                    className="h-12 w-1 rounded-full bg-slate-300"
                    aria-hidden
                  />
                </button>
              </div>
            ) : (
              <div className="mr-2 flex shrink-0 self-start">
                <button
                  type="button"
                  onClick={() => setSummaryOpen(true)}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  aria-label="Show cut summary"
                >
                  <PanelLeftOpen className="size-5" aria-hidden />
                </button>
              </div>
            )}

            <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto pl-4">
              {allFilteredDone ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
                  All cuts in this width filter are completed.
                </p>
              ) : null}

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900">
                  {displayEntry.fabricLabel}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Cut #{displayEntry.cut.cut_sequence} ·{" "}
                  {formatRollWidthFilterLabel(displayEntry.cut.roll_width_mm)} roll ·{" "}
                  {displayEntry.cut.pull_length_mm} mm pull
                </p>
                <span
                  className={`mt-2 inline-flex rounded px-2 py-0.5 text-xs font-semibold ${
                    isDisplayDone
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-800"
                  }`}
                >
                  {isDisplayDone ? "Done" : "Pending"}
                </span>
              </div>

              <div className="aspect-[4/3] w-full max-h-[min(40dvh,22rem)] min-h-[10rem] shrink-0">
                <CuttingMapCutCanvas
                  cut={displayEntry.cut}
                  items={displayEntry.items}
                  compact
                  display="office"
                  sectionDisplayIndexByItemId={sectionDisplayIndexByItemId}
                />
              </div>

              <div className="flex justify-end pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setShouldAutoAdvance(true);
                    onToggleCutDone(displayEntry.cutKey);
                  }}
                  className="inline-flex min-h-12 items-center justify-center rounded-md border border-slate-300 bg-white px-6 text-base font-semibold text-slate-800 hover:bg-slate-100"
                >
                  {isDisplayDone ? "Mark pending" : "Mark done"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="flex items-center justify-center gap-2 py-16 text-slate-600">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            Loading…
          </p>
        )}
      </div>
    </div>
  );
}
