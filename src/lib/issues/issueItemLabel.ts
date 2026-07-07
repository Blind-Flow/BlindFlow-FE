import type { IssueItemSnapshot } from "@/types/officeIssue";

/** 1-based row index in section items (same as the table `#` column). */
export function getItemDisplayIndex(
  items: readonly { itemId: number }[],
  itemId: number | null | undefined
): number | null {
  if (itemId == null || !Number.isFinite(itemId)) return null;
  const index = items.findIndex((item) => item.itemId === itemId);
  return index >= 0 ? index + 1 : null;
}

/**
 * Display label for an issue's item scope using the table row number.
 * Pass `removed: true` when itemId is set but not in the current items list.
 */
export function formatIssueItemLabel(
  displayIndex: number | null | undefined,
  options?: { removed?: boolean }
): string | null {
  if (options?.removed) return "Item (removed)";
  if (
    displayIndex == null ||
    !Number.isFinite(displayIndex) ||
    displayIndex < 1
  ) {
    return null;
  }
  return `Item ${displayIndex}`;
}

/** Resolve label from items already loaded on the page. */
export function formatIssueItemLabelFromItems(
  itemId: number | null | undefined,
  items: readonly { itemId: number }[]
): string | null {
  if (itemId == null || !Number.isFinite(itemId)) return null;
  const displayIndex = getItemDisplayIndex(items, itemId);
  if (displayIndex == null) {
    return formatIssueItemLabel(null, { removed: true });
  }
  return formatIssueItemLabel(displayIndex);
}

/** List/detail label when only item IDs are known (no live section items). */
export function formatIssueItemIdsListLabel(
  itemIds: readonly number[] | null | undefined
): string | null {
  if (itemIds == null || itemIds.length === 0) return null;
  const sorted = [...itemIds].sort((a, b) => a - b);
  if (sorted.length === 1) return `Item #${sorted[0]}`;
  return sorted.map((id) => `#${id}`).join(", ");
}

/** Labels for multiple items using a live section items list. */
export function formatIssueItemLabelsFromItems(
  itemIds: readonly number[],
  items: readonly { itemId: number }[]
): string | null {
  if (itemIds.length === 0) return null;
  const labels = itemIds
    .map((id) => formatIssueItemLabelFromItems(id, items))
    .filter((l): l is string => l != null);
  if (labels.length === 0) {
    return formatIssueItemIdsListLabel(itemIds);
  }
  return labels.join(", ");
}

/** Labels from issue detail snapshot items (creation-time ordinals). */
export function formatIssueItemLabelsFromSnapshots(
  items: readonly Pick<IssueItemSnapshot, "itemOrdinal">[]
): string | null {
  if (items.length === 0) return null;
  const sorted = [...items].sort((a, b) => a.itemOrdinal - b.itemOrdinal);
  return sorted.map((i) => `Item ${i.itemOrdinal}`).join(", ");
}
