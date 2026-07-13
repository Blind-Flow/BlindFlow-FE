// =============================================================================
// Kiosk device credentials (browser). Stored raw token only; Bearer is added
// on each HTTP request by kioskFetcher.
// =============================================================================

const STORAGE_KEY_DEVICE_CODE = "blindflow.kiosk.deviceCode";
const STORAGE_KEY_RAW_TOKEN = "blindflow.kiosk.rawToken";
const STORAGE_KEY_WORKSTATION_ID = "blindflow.kiosk.workstationId";

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export function getKioskDeviceCode(): string | null {
  const s = getStorage();
  if (!s) return null;
  const v = s.getItem(STORAGE_KEY_DEVICE_CODE);
  return v && v.trim() !== "" ? v.trim() : null;
}

export function getKioskRawToken(): string | null {
  const s = getStorage();
  if (!s) return null;
  const v = s.getItem(STORAGE_KEY_RAW_TOKEN);
  return v && v.trim() !== "" ? v.trim() : null;
}

export function hasKioskCredentials(): boolean {
  return getKioskDeviceCode() != null && getKioskRawToken() != null;
}

export function getKioskWorkstationId(): number | null {
  const s = getStorage();
  if (!s) return null;
  const v = s.getItem(STORAGE_KEY_WORKSTATION_ID);
  if (!v) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

/** Persist device auth only (e.g. before GET /kiosk/workstations on setup). */
export function setKioskAuthCredentials(
  deviceCode: string,
  rawToken: string
): void {
  const s = getStorage();
  if (!s) return;
  s.setItem(STORAGE_KEY_DEVICE_CODE, deviceCode.trim());
  s.setItem(STORAGE_KEY_RAW_TOKEN, rawToken.trim());
}

export function setKioskCredentials(
  deviceCode: string,
  rawToken: string,
  workstationId: number
): void {
  const s = getStorage();
  if (!s) return;
  s.setItem(STORAGE_KEY_DEVICE_CODE, deviceCode.trim());
  s.setItem(STORAGE_KEY_RAW_TOKEN, rawToken.trim());
  s.setItem(STORAGE_KEY_WORKSTATION_ID, String(workstationId));
}

export function clearKioskCredentials(): void {
  const s = getStorage();
  if (!s) return;
  s.removeItem(STORAGE_KEY_DEVICE_CODE);
  s.removeItem(STORAGE_KEY_RAW_TOKEN);
  s.removeItem(STORAGE_KEY_WORKSTATION_ID);
}
