"use client";

import { normalizeOfficeJobStatus } from "@/constants/job";
import type { JobSummaryResponse } from "@/types/job";

export const OFFICE_JOB_PICKUP_PENDING_TOOLTIP =
  "Waiting for client pickup schedule proposal";
export const OFFICE_JOB_PICKUP_REVIEW_TOOLTIP =
  "Client proposal received — review required";

export type OfficeJobPickupScheduleBadgeKind = "pending" | "review";

/** invoiced Job + BE `pendingPickupRequest` embed 기준. 필드 없으면 null (graceful). */
export function resolveOfficeJobPickupScheduleBadgeKind(
  job: JobSummaryResponse
): OfficeJobPickupScheduleBadgeKind | null {
  if (normalizeOfficeJobStatus(job.status) !== "invoiced") return null;
  if (job.pendingPickupRequest === undefined) return null;
  return job.pendingPickupRequest != null ? "review" : "pending";
}

const BADGE_BASE =
  "inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium";

export function OfficeJobPickupScheduleStatusBadge({
  job,
  onReviewClick,
}: {
  job: JobSummaryResponse;
  /** review badge 클릭 시 (pickup panel 등) */
  onReviewClick?: () => void;
}) {
  const kind = resolveOfficeJobPickupScheduleBadgeKind(job);
  if (!kind) return null;

  if (kind === "pending") {
    return (
      <span
        className={`${BADGE_BASE} bg-slate-100 text-slate-600`}
        title={OFFICE_JOB_PICKUP_PENDING_TOOLTIP}
      >
        Awaiting proposal
      </span>
    );
  }

  const className = `${BADGE_BASE} bg-sky-100 text-sky-900 hover:bg-sky-200`;

  if (onReviewClick) {
    return (
      <button
        type="button"
        onClick={onReviewClick}
        className={className}
        title={OFFICE_JOB_PICKUP_REVIEW_TOOLTIP}
      >
        Review
      </button>
    );
  }

  return (
    <span className={className} title={OFFICE_JOB_PICKUP_REVIEW_TOOLTIP}>
      Review
    </span>
  );
}
