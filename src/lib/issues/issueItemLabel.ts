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
