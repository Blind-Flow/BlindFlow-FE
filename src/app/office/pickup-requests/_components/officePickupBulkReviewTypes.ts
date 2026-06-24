/** Bulk review modal·목록 선택 스냅샷 — 모달 오픈 시점 version 고정 */
export type OfficePickupBulkReviewItemSnapshot = {
  requestId: number;
  jobId: number;
  jobNo: string;
  expectedVersion: number;
  proposedDate: string;
  proposedTimeStart: string | null;
  proposedTimeEnd: string | null;
};

export type OfficePickupBulkReviewAction =
  | "AS_PROPOSED"
  | "CUSTOM"
  | "REJECT";

export function officePickupBulkSnapshotFromListRow(row: {
  requestId: number;
  jobId: number;
  jobNo: string;
  version: number;
  proposedDate: string;
  proposedTimeStart: string | null;
  proposedTimeEnd: string | null;
}): OfficePickupBulkReviewItemSnapshot {
  return {
    requestId: row.requestId,
    jobId: row.jobId,
    jobNo: row.jobNo,
    expectedVersion: row.version,
    proposedDate: row.proposedDate,
    proposedTimeStart: row.proposedTimeStart,
    proposedTimeEnd: row.proposedTimeEnd,
  };
}

/** GET /office/jobs — `pendingPickupRequest` embed 기준 bulk 선택 스냅샷 */
export function officePickupBulkSnapshotFromJobSummary(
  job: {
    jobId: number;
    jobNo: string;
    pendingPickupRequest?: {
      requestId: number;
      proposedDate: string;
      proposedTimeStart: string | null;
      proposedTimeEnd: string | null;
      version: number;
    } | null;
  }
): OfficePickupBulkReviewItemSnapshot | null {
  const pending = job.pendingPickupRequest;
  if (pending == null) return null;
  return {
    requestId: pending.requestId,
    jobId: job.jobId,
    jobNo: job.jobNo,
    expectedVersion: pending.version,
    proposedDate: pending.proposedDate,
    proposedTimeStart: pending.proposedTimeStart,
    proposedTimeEnd: pending.proposedTimeEnd,
  };
}
