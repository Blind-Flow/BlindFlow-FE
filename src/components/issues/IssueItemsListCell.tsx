"use client";

import {
  formatIssueItemIdsListLabel,
  formatIssueItemLabelsFromItems,
} from "@/lib/issues/issueItemLabel";

export function IssueItemsListCell({
  itemIds,
  liveItems,
}: {
  itemIds: number[];
  /** When provided, show table ordinals (Item 1, Item 3) instead of raw IDs. */
  liveItems?: readonly { itemId: number }[];
}) {
  const label =
    liveItems != null && liveItems.length > 0
      ? formatIssueItemLabelsFromItems(itemIds, liveItems)
      : formatIssueItemIdsListLabel(itemIds);

  if (!label) {
    return <span className="text-slate-400">—</span>;
  }

  return <span className="text-slate-700">{label}</span>;
}
