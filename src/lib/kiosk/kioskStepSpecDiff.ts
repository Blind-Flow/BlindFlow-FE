import { isItemDataKeyCoveredBySchemaFieldKeys } from "@/lib/cuttingPlan/itemDataFieldAccess";
import type {
  KioskStepDetail,
  SectionVersionDiffChange,
  SectionVersionDiffField,
  SectionVersionDiffResponse,
} from "@/types/kioskSteps";

/** Skip spec-diff when baseline is unset or section version unchanged. */
export function isKioskSpecDiffWorthFetching(
  detail: Pick<
    KioskStepDetail,
    "baselineSectionVersionNumber" | "currentSectionVersionNumber"
  >
): boolean {
  const baseline = detail.baselineSectionVersionNumber;
  const current = detail.currentSectionVersionNumber;
  return baseline != null && current > baseline;
}

/** Diff from acknowledged version when set, otherwise from step baseline. */
export function resolveKioskSpecDiffFromVersionId(
  detail: Pick<
    KioskStepDetail,
    "baselineSectionVersionId" | "currentSectionVersionId"
  >,
  acknowledgedVersionId: number | null
): number | null {
  const fromVersionId =
    acknowledgedVersionId ?? detail.baselineSectionVersionId;
  if (fromVersionId == null) return null;
  if (fromVersionId === detail.currentSectionVersionId) return null;
  return fromVersionId;
}

export function isKioskSpecDiffUiPending(
  detail: Pick<KioskStepDetail, "currentSectionVersionId">,
  acknowledgedVersionId: number | null
): boolean {
  return (
    acknowledgedVersionId == null ||
    acknowledgedVersionId !== detail.currentSectionVersionId
  );
}

export function buildSpecDiffByItemId(
  changes: readonly SectionVersionDiffChange[]
): Map<number, SectionVersionDiffChange> {
  const map = new Map<number, SectionVersionDiffChange>();
  for (const change of changes) {
    map.set(change.itemId, change);
  }
  return map;
}

export function findSpecDiffFieldChange(
  change: SectionVersionDiffChange | undefined,
  fieldKey: string
): SectionVersionDiffField | undefined {
  if (change?.changeType !== "MODIFIED") return undefined;
  return change.fields.find(
    (f) =>
      f.key === fieldKey ||
      isItemDataKeyCoveredBySchemaFieldKeys(f.key, [fieldKey])
  );
}

export function formatSpecDiffFieldInline(
  field: SectionVersionDiffField
): string {
  return `${field.oldValue} → ${field.newValue}`;
}

export function summarizeSpecDiffChanges(
  diff: SectionVersionDiffResponse | null
): { modified: number; added: number; removed: number } {
  if (diff == null || !diff.hasChanges) {
    return { modified: 0, added: 0, removed: 0 };
  }
  let modified = 0;
  let added = 0;
  let removed = 0;
  for (const c of diff.changes) {
    if (c.changeType === "MODIFIED") modified += 1;
    else if (c.changeType === "ADDED") added += 1;
    else if (c.changeType === "REMOVED") removed += 1;
  }
  return { modified, added, removed };
}

/** Prefer MODIFIED/ADDED rows still present in live items; else null (scroll to section). */
export function findFirstFocusableSpecDiffChange(
  changes: readonly SectionVersionDiffChange[],
  liveItemIds: ReadonlySet<number>
): SectionVersionDiffChange | null {
  const preferred = changes.find(
    (c) =>
      (c.changeType === "MODIFIED" || c.changeType === "ADDED") &&
      liveItemIds.has(c.itemId)
  );
  if (preferred) return preferred;
  return (
    changes.find(
      (c) =>
        c.changeType !== "REMOVED" && liveItemIds.has(c.itemId)
    ) ?? null
  );
}

