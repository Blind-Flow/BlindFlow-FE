/** 0~1 → display percent (e.g. 0.8234 → 82.3%) */
export function formatCuttingYieldPercent(yieldRate: number | undefined | null): string {
  if (yieldRate == null || !Number.isFinite(yieldRate)) return "—";
  return `${(yieldRate * 100).toFixed(1)}%`;
}

/** mm → meters for display (e.g. 20000 → 20.0 m) */
export function formatCuttingLengthM(mm: number | undefined | null): string {
  if (mm == null || !Number.isFinite(mm)) return "—";
  return `${(mm / 1000).toFixed(1)} m`;
}

/** mm² → square meters for display (e.g. 36200000 → 36.2 m²) */
export function formatCuttingAreaM2(areaMm2: number | undefined | null): string {
  if (areaMm2 == null || !Number.isFinite(areaMm2)) return "—";
  return `${(areaMm2 / 1_000_000).toFixed(1)} m²`;
}

/** @deprecated Use {@link formatCuttingLengthM} — kept for existing callers until yield UI refactor */
export function formatCuttingLengthMm(mm: number | undefined | null): string {
  return formatCuttingLengthM(mm);
}
