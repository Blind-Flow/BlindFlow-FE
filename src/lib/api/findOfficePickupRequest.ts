// =============================================================================
// Office pickup — find row by requestId (list API scan; no GET-by-id)
// =============================================================================

import { getOfficePickupRequests } from "@/lib/api/officePickupRequests";
import type { OfficePickupScheduleRequestItemResponse } from "@/types/officePickupRequest";

const SCAN_PAGE_SIZE = 50;
const MAX_PAGES = 20;

export async function findOfficePickupRequestById(
  requestId: number
): Promise<OfficePickupScheduleRequestItemResponse | null> {
  if (!Number.isInteger(requestId) || requestId <= 0) return null;

  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await getOfficePickupRequests({
      page,
      size: SCAN_PAGE_SIZE,
      sortBy: "updatedAt",
      sortDir: "desc",
    });
    const found = res.content.find((r) => r.requestId === requestId);
    if (found) return found;
    if (res.last) break;
  }
  return null;
}
