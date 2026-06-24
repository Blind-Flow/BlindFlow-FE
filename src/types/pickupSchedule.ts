// =============================================================================
// 픽업 일정 — Client·Office Job 목록 공통 embed (PendingPickup)
// =============================================================================

/** PROPOSED 픽업 일정 요청 요약 — Job 목록 embed */
export interface PendingPickupRequest {
  requestId: number;
  /** YYYY-MM-DD */
  proposedDate: string;
  proposedTimeStart: string | null;
  proposedTimeEnd: string | null;
  version: number;
  /** ISO datetime */
  createdAt: string;
}
