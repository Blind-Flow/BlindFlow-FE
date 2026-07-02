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

export const HIDDEN_COLUMNS_STORAGE_KEY = "kiosk-step-detail-hidden-columns:v1";
export const ITEM_PROGRESS_STORAGE_KEY = "kiosk-step-item-progress:v1";
export const ITEM_WORK_LIST_PREFS_STORAGE_KEY =
  "kiosk-step-item-work-list-prefs:v1";
export const WORK_LIST_TAB_STORAGE_KEY = "kiosk-step-work-list-tab:v1";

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
  sectionId: number;
  planId?: number | null;
};

/** Removes step-scoped kiosk UI/progress entries after successful step complete. */
export function pruneKioskStepLocalStorageOnComplete({
  stepId,
  sectionId,
  planId,
}: PruneKioskStepLocalStorageParams): void {
  const stepKey = String(stepId);
  const sectionKey = String(sectionId);

  deleteMapKey(CUT_WIDTH_FILTER_STORAGE_KEY, stepKey);
  deleteMapKey(CUT_SUMMARY_WIDTH_STORAGE_KEY, stepKey);
  deleteMapKey(ITEM_PROGRESS_STORAGE_KEY, stepKey);
  deleteMapKey(ITEM_WORK_LIST_PREFS_STORAGE_KEY, stepKey);
  deleteMapKey(WORK_LIST_TAB_STORAGE_KEY, stepKey);
  deleteMapKey(HIDDEN_COLUMNS_STORAGE_KEY, sectionKey);

  if (planId != null && Number.isInteger(planId) && planId > 0) {
    deleteMapKey(CUT_PROGRESS_STORAGE_KEY, String(planId));
  }
}
