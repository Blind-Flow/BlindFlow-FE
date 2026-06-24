import type { ClientJobListItem } from "@/types/clientJob";

export type ClientPickupBatchJobSnapshot = {
  jobId: number;
  jobNo: string;
  orderNo: string;
};

/** PROPOSED 제안이 이미 있으면 선택 불가. BE 필드 없으면 선택 허용(409 fallback). */
export function isClientJobPickupBatchSelectable(job: ClientJobListItem): boolean {
  return job.pendingPickupRequest == null;
}

export function clientPickupBatchSnapshotFromJob(
  job: ClientJobListItem
): ClientPickupBatchJobSnapshot {
  return {
    jobId: job.jobId,
    jobNo: job.jobNo,
    orderNo: job.orderNo,
  };
}
