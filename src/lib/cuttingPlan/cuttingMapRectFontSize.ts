const FONT_SCALE = 0.2;
const FONT_MIN = 8;
const FONT_MAX_RATIO = 0.38;

/**
 * SVG label size in mm (same units as layout rects).
 * Scales with rect size so text stays readable when the map is scaled to fit.
 * Office cut maps use getOfficeCutMapFontSizeMm() instead (fixed size).
 */
export function cuttingMapRectFontSize(
  rectWidth: number,
  rectHeight: number
): number {
  const side = Math.min(rectWidth, rectHeight);
  const scaled = side * FONT_SCALE;
  const capped = Math.min(scaled, side * FONT_MAX_RATIO);
  return Math.max(FONT_MIN, capped);
}
