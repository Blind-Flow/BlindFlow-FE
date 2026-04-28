// =============================================================================
// Kiosk auth context — GET /kiosk/me
// =============================================================================

export interface KioskMeResponse {
  deviceCode: string;
  workstationId: number;
  workstationName: string;
}
