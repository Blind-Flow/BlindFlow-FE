// =============================================================================
// Kiosk cutting work mode — flatten cuts, keys, filter, progress helpers
// =============================================================================

import {
  cuttingFabricGroupKey,
  formatCuttingFabricGroupLabelFromGroup,
} from "@/lib/cuttingPlan/formatFabricGroupLabel";
import type {
  CuttingPlanCut,
  CuttingPlanData,
  CuttingPlanFabricGroup,
  CuttingPlanItemSnapshot,
} from "@/types/cuttingPlan";

export const CUT_PROGRESS_STORAGE_KEY = "kiosk-step-cut-progress:v1";
export const CUT_WIDTH_FILTER_STORAGE_KEY = "kiosk-cutting-width-filter:v1";
export const CUT_SUMMARY_WIDTH_STORAGE_KEY = "kiosk-cutting-summary-width:v1";
export const CUT_WIDTH_FILTER_ALL = "all";

export const CUT_SUMMARY_WIDTH_DEFAULT_PX = 320;
export const CUT_SUMMARY_WIDTH_MIN_PX = 240;
export const CUT_SUMMARY_WIDTH_MAX_PX = 480;

export function clampCutSummaryWidthPx(widthPx: number): number {
  return Math.min(
    CUT_SUMMARY_WIDTH_MAX_PX,
    Math.max(CUT_SUMMARY_WIDTH_MIN_PX, Math.round(widthPx))
  );
}

export function readCutSummaryWidthMap(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CUT_SUMMARY_WIDTH_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([stepKey, value]) => {
      const n = typeof value === "number" ? value : Number(value);
      if (Number.isFinite(n)) {
        out[stepKey] = clampCutSummaryWidthPx(n);
      }
    });
    return out;
  } catch {
    return {};
  }
}

export type CutWorkListEntry = {
  cutKey: string;
  fabricGroupKey: string;
  fabricLabel: string;
  cut: CuttingPlanCut;
  planOrderIndex: number;
  items: CuttingPlanItemSnapshot[];
};

type CutProgressEntry = {
  completedCutKeys: string[];
  updatedAt: string;
};

export function buildCutWorkKey(
  fabricGroupKey: string,
  cut: Pick<CuttingPlanCut, "roll_width_mm" | "cut_sequence">
): string {
  return `${fabricGroupKey}|${cut.roll_width_mm}|${cut.cut_sequence}`;
}

export function flattenCuttingPlanCuts(planData: CuttingPlanData): CutWorkListEntry[] {
  const entries: CutWorkListEntry[] = [];
  let planOrderIndex = 0;

  for (const group of planData.fabric_groups ?? []) {
    const fabricGroupKey = cuttingFabricGroupKey(group);
    const fabricLabel = formatCuttingFabricGroupLabelFromGroup(group);
    const items = group.items ?? [];

    for (const cut of group.cuts ?? []) {
      entries.push({
        cutKey: buildCutWorkKey(fabricGroupKey, cut),
        fabricGroupKey,
        fabricLabel,
        cut,
        planOrderIndex,
        items,
      });
      planOrderIndex += 1;
    }
  }

  return entries;
}

export function collectRollWidthFilterOptions(
  entries: readonly CutWorkListEntry[]
): number[] {
  const widths = new Set<number>();
  for (const entry of entries) {
    const w = entry.cut.roll_width_mm;
    if (typeof w === "number" && Number.isFinite(w)) widths.add(w);
  }
  return [...widths].sort((a, b) => a - b);
}

export function formatRollWidthFilterLabel(widthMm: number): string {
  return `${Math.round(widthMm)} mm`;
}

export function filterCutWorkEntriesByRollWidth(
  entries: readonly CutWorkListEntry[],
  widthFilter: string
): CutWorkListEntry[] {
  if (widthFilter === CUT_WIDTH_FILTER_ALL) return [...entries];
  const target = Number.parseFloat(widthFilter);
  if (!Number.isFinite(target)) return [...entries];
  return entries.filter((entry) => entry.cut.roll_width_mm === target);
}

/** Plan order preserved; optional width filter applied first. */
export function sortCutWorkEntriesByPlanOrder(
  entries: readonly CutWorkListEntry[]
): CutWorkListEntry[] {
  return [...entries].sort((a, b) => a.planOrderIndex - b.planOrderIndex);
}

export function pruneCompletedCutKeys(
  completedCutKeys: readonly string[],
  validCutKeys: ReadonlySet<string>
): string[] {
  return completedCutKeys.filter((key) => validCutKeys.has(key));
}

export function countCompletedCuts(
  entries: readonly CutWorkListEntry[],
  completedCutKeys: ReadonlySet<string>
): number {
  return entries.filter((entry) => completedCutKeys.has(entry.cutKey)).length;
}

/** First incomplete cut in filtered plan-order queue; null if all done in filter. */
export function findCurrentCutWorkEntry(
  entries: readonly CutWorkListEntry[],
  completedCutKeys: ReadonlySet<string>
): CutWorkListEntry | null {
  const ordered = sortCutWorkEntriesByPlanOrder(entries);
  return ordered.find((entry) => !completedCutKeys.has(entry.cutKey)) ?? null;
}

export function readCutProgressMap(): Record<string, CutProgressEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CUT_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, CutProgressEntry> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([planKey, value]) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return;
      const record = value as Record<string, unknown>;
      const completedRaw = record.completedCutKeys;
      if (!Array.isArray(completedRaw)) return;
      const completedCutKeys = Array.from(
        new Set(
          completedRaw.filter((k): k is string => typeof k === "string" && k.length > 0)
        )
      );
      out[planKey] = {
        completedCutKeys,
        updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : "",
      };
    });
    return out;
  } catch {
    return {};
  }
}

export function readCutWidthFilterMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CUT_WIDTH_FILTER_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([stepKey, value]) => {
      if (typeof value === "string" && value.trim() !== "") {
        out[stepKey] = value;
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function isCuttingPlanWorkable(
  plan: { status: string; planData?: CuttingPlanData | null } | null
): boolean {
  return plan?.status === "COMPLETED" && plan.planData != null;
}

export function getCutWorkEntriesFromPlan(planData: CuttingPlanData): CutWorkListEntry[] {
  return flattenCuttingPlanCuts(planData);
}

export type { CuttingPlanFabricGroup };
