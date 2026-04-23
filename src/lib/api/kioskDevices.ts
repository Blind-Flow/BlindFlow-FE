// =============================================================================
// 키오스크 기기 (Office MASTER, /office/kiosk-devices/**)
// =============================================================================

import { officeFetcher } from "./office";
import type {
  KioskDeviceCreateRequest,
  KioskDeviceSummary,
  KioskDeviceUpdateRequest,
  KioskDeviceWithRawToken,
} from "@/types/kioskDevice";

const BASE = "/office/kiosk-devices";

/** GET /office/kiosk-devices */
export function getKioskDevices(): Promise<KioskDeviceSummary[]> {
  return officeFetcher<KioskDeviceSummary[]>(BASE);
}

/** POST /office/kiosk-devices — 성공 시 HTTP 201 */
export function createKioskDevice(
  body: KioskDeviceCreateRequest
): Promise<KioskDeviceWithRawToken> {
  return officeFetcher<KioskDeviceWithRawToken>(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** POST /office/kiosk-devices/{kioskDeviceId}/rotate-token (바디 없음) */
export function rotateKioskDeviceToken(
  kioskDeviceId: number
): Promise<KioskDeviceWithRawToken> {
  return officeFetcher<KioskDeviceWithRawToken>(
    `${BASE}/${kioskDeviceId}/rotate-token`,
    { method: "POST" }
  );
}

/** PATCH /office/kiosk-devices/{kioskDeviceId} */
export function updateKioskDevice(
  kioskDeviceId: number,
  body: KioskDeviceUpdateRequest
): Promise<KioskDeviceSummary> {
  return officeFetcher<KioskDeviceSummary>(`${BASE}/${kioskDeviceId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** PATCH /office/kiosk-devices/{kioskDeviceId}/deactivate (바디 없음) */
export function deactivateKioskDevice(
  kioskDeviceId: number
): Promise<KioskDeviceSummary> {
  return officeFetcher<KioskDeviceSummary>(
    `${BASE}/${kioskDeviceId}/deactivate`,
    { method: "PATCH" }
  );
}

/** PATCH /office/kiosk-devices/{kioskDeviceId}/activate (바디 없음) */
export function activateKioskDevice(
  kioskDeviceId: number
): Promise<KioskDeviceSummary> {
  return officeFetcher<KioskDeviceSummary>(
    `${BASE}/${kioskDeviceId}/activate`,
    { method: "PATCH" }
  );
}
