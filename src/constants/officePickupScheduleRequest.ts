import type { ClientPickupRequestStatus } from "@/constants/clientPickupRequest";

/** Office 픽업 요청 목록 UI — PickupScheduleRequestStatus 표시용 */
export const OFFICE_PICKUP_SCHEDULE_REQUEST_STATUS_LABEL: Record<
  ClientPickupRequestStatus,
  string
> = {
  PROPOSED: "Proposed",
  OFFICE_CONFIRMED: "Confirmed",
  OFFICE_REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export function formatOfficePickupScheduleRequestStatus(
  status: string
): string {
  const known = OFFICE_PICKUP_SCHEDULE_REQUEST_STATUS_LABEL[
    status as ClientPickupRequestStatus
  ];
  if (known) return known;
  return status;
}
