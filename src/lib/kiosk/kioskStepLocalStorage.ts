// =============================================================================
// Kiosk step localStorage keys + cleanup on step complete
// =============================================================================

import {
  CUT_PROGRESS_STORAGE_KEY,
  CUT_SUMMARY_WIDTH_STORAGE_KEY,
  CUT_WIDTH_FILTER_STORAGE_KEY,
} from "@/lib/kiosk/cutWorkList";

export {
  CUT_PROGRESS_STORAGE_KEY,
  CUT_SUMMARY_WIDTH_STORAGE_KEY,
  CUT_WIDTH_FILTER_STORAGE_KEY,
};

/**
 * templateId -> field keys excluded from the work list.
 * Missing / empty entry means all columns are selected (default).
 */
export const WORK_LIST_EXCLUDED_COLUMNS_STORAGE_KEY =
  "kiosk-step-work-list-excluded-columns:v1";
export const ITEM_PROGRESS_STORAGE_KEY = "kiosk-step-item-progress:v1";
export const ITEM_WORK_LIST_PREFS_STORAGE_KEY =
  "kiosk-step-item-work-list-prefs:v1";
export const WORK_LIST_TAB_STORAGE_KEY = "kiosk-step-work-list-tab:v1";
/** stepId -> acknowledged sectionVersionId for spec-diff banner / cell highlights */
export const SPEC_DIFF_ACK_VERSION_STORAGE_KEY =
  "kiosk-step-spec-diff-ack-version:v1";

export type KioskWorkListTab = "cutting" | "items";

export function isKioskWorkListTab(value: unknown): value is KioskWorkListTab {
  return value === "cutting" || value === "items";
}

export function readKioskWorkListTabMap(): Record<string, KioskWorkListTab> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(WORK_LIST_TAB_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, KioskWorkListTab> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([stepKey, value]) => {
      if (isKioskWorkListTab(value)) {
        out[stepKey] = value;
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function readKioskWorkListTab(stepId: number): KioskWorkListTab {
  const saved = readKioskWorkListTabMap()[String(stepId)];
  return saved ?? "cutting";
}

export function writeKioskWorkListTab(stepId: number, tab: KioskWorkListTab): void {
  if (typeof window === "undefined") return;
  try {
    const map = readKioskWorkListTabMap();
    map[String(stepId)] = tab;
    window.localStorage.setItem(WORK_LIST_TAB_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota / restricted mode.
  }
}

function readNumericMap(storageKey: string): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([key, value]) => {
      if (typeof value === "number" && Number.isFinite(value)) {
        out[key] = value;
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function readSpecDiffAcknowledgedVersionId(stepId: number): number | null {
  const value = readNumericMap(SPEC_DIFF_ACK_VERSION_STORAGE_KEY)[String(stepId)];
  return value ?? null;
}

export function writeSpecDiffAcknowledgedVersionId(
  stepId: number,
  sectionVersionId: number
): void {
  if (typeof window === "undefined") return;
  try {
    const map = readNumericMap(SPEC_DIFF_ACK_VERSION_STORAGE_KEY);
    map[String(stepId)] = sectionVersionId;
    window.localStorage.setItem(
      SPEC_DIFF_ACK_VERSION_STORAGE_KEY,
      JSON.stringify(map)
    );
  } catch {
    // Ignore quota / restricted mode.
  }
}

function deleteMapKey(storageKey: string, entryKey: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    const map = parsed as Record<string, unknown>;
    if (!(entryKey in map)) return;
    delete map[entryKey];
    if (Object.keys(map).length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(map));
    }
  } catch {
    // Ignore quota / restricted mode.
  }
}

export type PruneKioskStepLocalStorageParams = {
  stepId: number;
  planId?: number | null;
};

/** Removes step-scoped kiosk UI/progress entries after successful step complete. */
export function pruneKioskStepLocalStorageOnComplete({
  stepId,
  planId,
}: PruneKioskStepLocalStorageParams): void {
  const stepKey = String(stepId);

  deleteMapKey(CUT_WIDTH_FILTER_STORAGE_KEY, stepKey);
  deleteMapKey(CUT_SUMMARY_WIDTH_STORAGE_KEY, stepKey);
  deleteMapKey(ITEM_PROGRESS_STORAGE_KEY, stepKey);
  deleteMapKey(ITEM_WORK_LIST_PREFS_STORAGE_KEY, stepKey);
  deleteMapKey(WORK_LIST_TAB_STORAGE_KEY, stepKey);
  deleteMapKey(SPEC_DIFF_ACK_VERSION_STORAGE_KEY, stepKey);
  // Work-list column prefs are template-scoped and intentionally kept.

  if (planId != null && Number.isInteger(planId) && planId > 0) {
    deleteMapKey(CUT_PROGRESS_STORAGE_KEY, String(planId));
  }
}
