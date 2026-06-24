// =============================================================================
// Office — Pickup/Delivery Docket bulk 조회 (Handoff 모달·인쇄용, 조회 전용)
// =============================================================================

import { officeFetcher } from "./office";
import type {
  OfficePickupHandoffDocketRequest,
  OfficePickupHandoffDocketRow,
} from "@/types/officePickupSignature";

const BASE = "/office/pickups";

/** POST /office/pickups/handoff-dockets — 성공 시 result 배열 (요청 items 순서 유지) */
export function postOfficePickupHandoffDockets(
  body: OfficePickupHandoffDocketRequest
): Promise<OfficePickupHandoffDocketRow[]> {
  return officeFetcher<OfficePickupHandoffDocketRow[]>(
    `${BASE}/handoff-dockets`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}
