"use client";

import {
  formatIssueItemIdsListLabel,
  formatIssueItemLabelsFromItems,
  formatIssueItemLabelsFromSnapshots,
} from "@/lib/issues/issueItemLabel";
import type { IssueItemListRef } from "@/types/officeIssue";

export function IssueItemsListCell({
  itemIds = [],
  items,
  liveItems,
}: {
  itemIds?: number[];
  /** Creation-time ordinals from list API; preferred over live section items. */
  items?: readonly IssueItemListRef[];
  /** When provided without snapshot items, show current table ordinals. */
  liveItems?: readonly { itemId: number }[];
}) {
  const label =
    items != null && items.length > 0
      ? formatIssueItemLabelsFromSnapshots(items)
      : liveItems != null && liveItems.length > 0
        ? formatIssueItemLabelsFromItems(itemIds, liveItems)
        : formatIssueItemIdsListLabel(itemIds);

  if (!label) {
    return <span className="text-slate-400">—</span>;
  }

  return <span className="text-slate-700">{label}</span>;
}
