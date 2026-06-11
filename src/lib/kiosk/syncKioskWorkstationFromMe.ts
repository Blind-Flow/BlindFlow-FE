// =============================================================================
// Kiosk — align local workstationId with GET /kiosk/me (HTTP immediate)
// =============================================================================

import { getKioskMe } from "@/lib/api/kioskMe";
import {
  getKioskDeviceCode,
  getKioskRawToken,
  getKioskWorkstationId,
  setKioskCredentials,
} from "@/lib/kiosk/kioskCredentials";

export type SyncKioskWorkstationResult = {
  workstationId: number;
  changed: boolean;
};

/**
 * Updates stored workstationId when it differs from server principal.
 * Caller should reconnect STOMP when `changed` is true.
 */
export async function syncKioskWorkstationFromMe(): Promise<SyncKioskWorkstationResult | null> {
  const deviceCode = getKioskDeviceCode();
  const rawToken = getKioskRawToken();
  if (!deviceCode || !rawToken) return null;

  const me = await getKioskMe();
  const prev = getKioskWorkstationId();
  const next = me.workstationId;
  if (!Number.isInteger(next) || next <= 0) return null;

  if (prev !== next) {
    setKioskCredentials(deviceCode, rawToken, next);
    return { workstationId: next, changed: true };
  }

  return { workstationId: next, changed: false };
}
