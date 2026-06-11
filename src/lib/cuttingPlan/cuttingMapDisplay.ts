import { formatCuttingMapItemIdInline } from "@/lib/cuttingPlan/cuttingPlanItemLabel";

/** Fixed aspect for office cut cards (CuttingMapView grid cells). */
export const OFFICE_CUT_CARD_ASPECT = 4 / 3;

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

export type CutMapRectLabelMode = "full" | "id-only" | "hidden";

/** Two-line office label: plan index + W×H (matches CutRectLabel thresholds). */
export function canFitOfficeCutMapTwoLines(
  rectWidth: number,
  rectHeight: number,
  fontSizeMm: number
): boolean {
  return (
    rectHeight >= fontSizeMm * 1.9 && rectWidth >= fontSizeMm * 2.2
  );
}

export function canFitOfficeCutMapSingleLine(
  rectWidth: number,
  rectHeight: number,
  fontSizeMm: number,
  minWidthFactor = 1.6
): boolean {
  return (
    rectHeight >= fontSizeMm * 0.85 &&
    rectWidth >= fontSizeMm * minWidthFactor
  );
}

/** Single-line item_id digits only (no #). */
export function canFitOfficeCutMapItemIdOnly(
  rectWidth: number,
  rectHeight: number,
  fontSizeMm: number,
  itemId: number
): boolean {
  const text = formatCuttingMapItemIdInline(itemId);
  return (
    rectHeight >= fontSizeMm * 0.9 &&
    rectWidth >= fontSizeMm * text.length * 0.55
  );
}

/**
 * Office cut-map rect label tier.
 * - full: 순번 + W×H (or Waste)
 * - id-only: item_id digits inside; hover carries the rest
 * - hidden: too small for inline text; hover shows all detail (incl. item_id)
 */
export function classifyOfficeCutRectLabelMode(args: {
  rectWidth: number;
  rectHeight: number;
  fontSizeMm?: number;
  isWaste: boolean;
  itemId?: number | null;
}): CutMapRectLabelMode {
  const fontSizeMm = args.fontSizeMm ?? getOfficeCutMapFontSizeMm();

  if (args.isWaste) {
    return canFitOfficeCutMapSingleLine(args.rectWidth, args.rectHeight, fontSizeMm)
      ? "full"
      : "hidden";
  }

  if (canFitOfficeCutMapTwoLines(args.rectWidth, args.rectHeight, fontSizeMm)) {
    return "full";
  }

  if (
    args.itemId != null &&
    canFitOfficeCutMapItemIdOnly(
      args.rectWidth,
      args.rectHeight,
      fontSizeMm,
      args.itemId
    )
  ) {
    return "id-only";
  }

  return "hidden";
}
