/**
 * Cutting map / cut-work UI is limited to these workstation names.
 * Matching ignores case and whitespace ("RB Fab1" === "RB Fab 1").
 */
const CUTTING_MAP_WORKSTATION_NAMES = ["RB Fab1", "RB Fab2"] as const;

function normalizeWorkstationName(name: string): string {
  return name.replace(/\s+/g, "").toLowerCase();
}

const ALLOWED = new Set(
  CUTTING_MAP_WORKSTATION_NAMES.map(normalizeWorkstationName),
);

export function isCuttingMapAllowedWorkstation(
  workstationName: string | null | undefined,
): boolean {
  if (workstationName == null) return false;
  const trimmed = workstationName.trim();
  if (!trimmed) return false;
  return ALLOWED.has(normalizeWorkstationName(trimmed));
}
