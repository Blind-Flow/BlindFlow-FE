/** Fixed aspect for office cut cards (CuttingMapView grid cells). */
export const OFFICE_CUT_CARD_ASPECT = 4 / 3;

/**
 * Kiosk cut map: a trailing waste rect up to this height merges into the
 * preceding item's rect (drawn as one uncut piece, no hatch/label) so the
 * worker cuts it in one pass. Office always shows waste separately.
 */
export const KIOSK_WASTE_MERGE_THRESHOLD_MM = 800;

/**
 * Target on-screen label size (px) for office cut maps — same across all cuts.
 * SVG fontSize in mm is derived per cut from viewBox + card size (meet scale).
 */
export const OFFICE_CUT_MAP_FONT_PX = 20;

/** Fallback mm font before layout measure (also used when container size is 0). */
export const OFFICE_CUT_MAP_FONT_MM_FALLBACK = 100;

export function getOfficeCutMapFontSizeMm(): number {
  return OFFICE_CUT_MAP_FONT_MM_FALLBACK;
}

/**
 * Convert target px font to SVG user units (mm) for preserveAspectRatio meet.
 * scale = min(containerW/viewBoxW, containerH/viewBoxH) → px per mm unit.
 */
export function computeOfficeCutMapFontSizeMm(
  viewBoxWidth: number,
  viewBoxHeight: number,
  containerWidthPx: number,
  containerHeightPx: number,
  targetFontPx: number = OFFICE_CUT_MAP_FONT_PX
): number {
  if (
    viewBoxWidth <= 0 ||
    viewBoxHeight <= 0 ||
    containerWidthPx <= 0 ||
    containerHeightPx <= 0
  ) {
    return OFFICE_CUT_MAP_FONT_MM_FALLBACK;
  }

  const scale = Math.min(
    containerWidthPx / viewBoxWidth,
    containerHeightPx / viewBoxHeight
  );
  if (scale <= 0) {
    return OFFICE_CUT_MAP_FONT_MM_FALLBACK;
  }

  return targetFontPx / scale;
}
