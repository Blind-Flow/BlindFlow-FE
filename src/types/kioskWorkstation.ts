// =============================================================================
// Kiosk workstation options — GET /kiosk/workstations
// =============================================================================

/** Active workstation row for kiosk setup dropdown */
export type KioskWorkstationOption = {
  workstationId: number;
  code: string;
  name: string;
};
