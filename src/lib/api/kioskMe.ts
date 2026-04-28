// =============================================================================
// Kiosk me — GET /kiosk/me
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type { KioskMeResponse } from "@/types/kioskMe";

const BASE = "/kiosk/me";

/** GET /kiosk/me */
export function getKioskMe(): Promise<KioskMeResponse> {
  return kioskFetcher<KioskMeResponse>(BASE, {
    method: "GET",
  });
}
