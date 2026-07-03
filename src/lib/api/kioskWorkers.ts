// =============================================================================
// Kiosk workers — GET /kiosk/workers, clock-in, clock-out
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type { KioskWorker, KioskWorkerClockResult } from "@/types/kioskSteps";

const BASE = "/kiosk/workers";

/** GET /kiosk/workers */
export function getKioskWorkers(): Promise<KioskWorker[]> {
  return kioskFetcher<KioskWorker[]>(BASE, {
    method: "GET",
  });
}

/** POST /kiosk/workers/{workerUserId}/clock-in */
export function postKioskWorkerClockIn(
  workerUserId: number
): Promise<KioskWorkerClockResult> {
  return kioskFetcher<KioskWorkerClockResult>(`${BASE}/${workerUserId}/clock-in`, {
    method: "POST",
  });
}

/** POST /kiosk/workers/{workerUserId}/clock-out */
export function postKioskWorkerClockOut(
  workerUserId: number
): Promise<KioskWorkerClockResult> {
  return kioskFetcher<KioskWorkerClockResult>(
    `${BASE}/${workerUserId}/clock-out`,
    {
      method: "POST",
    }
  );
}
