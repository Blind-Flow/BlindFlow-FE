"use client";

import type { SectionVersionDiffResponse } from "@/types/kioskSteps";
import { summarizeSpecDiffChanges } from "@/lib/kiosk/kioskStepSpecDiff";

export function KioskSpecDiffBanner({
  specDiff,
  incremental,
  onAcknowledge,
}: {
  specDiff: SectionVersionDiffResponse;
  /** true when diff is from last acknowledged version, not step baseline */
  incremental?: boolean;
  onAcknowledge: () => void;
}) {
  if (!specDiff.hasChanges) return null;

  const { modified, added, removed } = summarizeSpecDiffChanges(specDiff);
  const parts: string[] = [];
  if (modified > 0) parts.push(`${modified} modified`);
  if (added > 0) parts.push(`${added} added`);
  if (removed > 0) parts.push(`${removed} removed`);

  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-lg border border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-950 md:text-base"
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {incremental
            ? "New specification changes"
            : "Specification changed since work started"}
        </p>
        {parts.length > 0 ? (
          <p className="mt-1 text-orange-900">({parts.join(", ")})</p>
        ) : null}
      </div>
      <label className="flex shrink-0 cursor-pointer self-center">
        <input
          type="checkbox"
          checked={false}
          onChange={(e) => {
            if (e.target.checked) onAcknowledge();
          }}
          className="size-5 rounded border-orange-400 text-orange-700 focus:ring-orange-500"
          aria-label="Acknowledge specification changes"
        />
      </label>
    </div>
  );
}
