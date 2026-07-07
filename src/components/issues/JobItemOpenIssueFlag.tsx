"use client";

import { Flag } from "lucide-react";

export function JobItemOpenIssueFlag({
  itemOrdinal,
  onNavigate,
}: {
  itemOrdinal: number;
  /** When set, flag is clickable (e.g. jump to job Issues tab). */
  onNavigate?: () => void;
}) {
  const title = `Open issue linked to Item ${itemOrdinal}`;
  const className =
    "inline-flex shrink-0 rounded p-0.5 text-red-600 hover:bg-red-50 hover:text-red-700";

  if (onNavigate) {
    return (
      <button
        type="button"
        onClick={onNavigate}
        className={className}
        title={title}
        aria-label={title}
      >
        <Flag className="size-3.5 fill-red-500" aria-hidden />
      </button>
    );
  }

  return (
    <span className={className} title={title} aria-label={title}>
      <Flag className="size-3.5 fill-red-500" aria-hidden />
    </span>
  );
}
