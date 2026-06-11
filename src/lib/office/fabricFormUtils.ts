/** Parses roll width input — positive integers only (mm). */
export function parsePositiveIntRollWidthMm(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

/**
 * Trim + UPPER for fabric name/colour sent to BE or used in exact GET filters.
 * Matches server FabricTextNormalizer (Locale.ROOT).
 */
export function normalizeFabricTextForApi(value: string): string {
  return value.trim().toLocaleUpperCase();
}
