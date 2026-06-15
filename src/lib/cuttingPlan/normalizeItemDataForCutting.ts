import type { ItemDetailDto } from "@/types/job";
import {
  canonicalItemDataKeyForRole,
  cuttingFieldRoleForKey,
} from "./cuttingFieldKeys";
import { parseFabricText, parsePositiveMm } from "./parseCuttingValues";
import { validateSectionItemsForCutting } from "./validateCuttingItems";

/**
 * Normalizes itemData for cutting: canonical backend keys + parsed values.
 * e.g. "fabric name" / "FABRIC NAME" → fabric_name; "WIDTH" → width.
 * Non-cutting keys are left as-is.
 */
export function normalizeItemDataForCutting(
  itemData: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, raw] of Object.entries(itemData)) {
    const role = cuttingFieldRoleForKey(key);
    if (role == null) {
      result[key] = raw;
      continue;
    }

    const canonicalKey = canonicalItemDataKeyForRole(role);

    if (role === "width" || role === "height") {
      const n = parsePositiveMm(raw);
      result[canonicalKey] = n != null ? n : raw;
    } else {
      const text = parseFabricText(raw);
      result[canonicalKey] = text != null ? text : raw;
    }
  }

  return result;
}

export function normalizeItemsForCuttingSection(
  items: Record<string, unknown>[]
): Record<string, unknown>[] {
  return items.map((row) => normalizeItemDataForCutting(row));
}

export type PrepareSectionItemsResult = {
  items: Record<string, unknown>[];
  error: string | null;
};

/** Normalize rows and validate cutting rules before job save. */
export function prepareSectionItemsForSubmit(
  items: Record<string, unknown>[],
  isFabricCuttingTarget: boolean,
  sectionLabel?: string
): PrepareSectionItemsResult {
  if (!isFabricCuttingTarget) {
    return { items: items.map((row) => ({ ...row })), error: null };
  }

  const normalized = normalizeItemsForCuttingSection(items);
  const error = validateCuttingSectionItemRows(normalized, sectionLabel);
  return { items: normalized, error };
}

export function validateCuttingSectionItemRows(
  items: Record<string, unknown>[],
  sectionLabel?: string
): string | null {
  const asItems: ItemDetailDto[] = items.map((itemData, index) => ({
    itemId: index + 1,
    sectionId: 0,
    itemData,
    createdAt: "",
    updatedAt: "",
  }));

  const issues = validateSectionItemsForCutting(asItems);
  if (issues.length === 0) return null;

  const prefix = sectionLabel?.trim()
    ? `Section "${sectionLabel.trim()}": `
    : "";
  const lines = issues.slice(0, 5).map((issue) => {
    if (issue.itemId <= 0) return issue.message;
    return `Row ${issue.itemId}: ${issue.message}`;
  });
  const more =
    issues.length > 5 ? ` (+${issues.length - 5} more)` : "";
  return prefix + lines.join(" ") + more;
}
