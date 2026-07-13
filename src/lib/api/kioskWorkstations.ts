// =============================================================================
// Kiosk workstations — GET /kiosk/workstations
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type { KioskWorkstationOption } from "@/types/kioskWorkstation";

const BASE = "/kiosk/workstations";

/** GET /kiosk/workstations — active workstations only, sorted by code asc */
export function getKioskWorkstations(): Promise<KioskWorkstationOption[]> {
  return kioskFetcher<KioskWorkstationOption[]>(BASE, {
    method: "GET",
  }).then((result) => result ?? []);
}
