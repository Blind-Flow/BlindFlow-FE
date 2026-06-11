"use client";

import { useEffect, useRef, useState } from "react";
import {
  computeOfficeCutMapFontSizeMm,
  getOfficeCutMapFontSizeMm,
  OFFICE_CUT_MAP_FONT_PX,
} from "@/lib/cuttingPlan/cuttingMapDisplay";

/**
 * Keeps office cut-map labels at a consistent pixel size across cuts (phase 2.5).
 * Observes the map frame; converts OFFICE_CUT_MAP_FONT_PX → mm for the SVG viewBox.
 */
export function useOfficeCutMapFontSizeMm(
  viewBoxWidth: number,
  viewBoxHeight: number,
  options?: { enabled?: boolean; targetFontPx?: number }
) {
  const enabled = options?.enabled ?? true;
  const targetFontPx = options?.targetFontPx ?? OFFICE_CUT_MAP_FONT_PX;
  const mapFrameRef = useRef<HTMLDivElement>(null);
  const [fontSizeMm, setFontSizeMm] = useState(getOfficeCutMapFontSizeMm);

  useEffect(() => {
    if (!enabled) return;

    const el = mapFrameRef.current;
    if (!el) return;

    const update = () => {
      const { width, height } = el.getBoundingClientRect();
      setFontSizeMm(
        computeOfficeCutMapFontSizeMm(
          viewBoxWidth,
          viewBoxHeight,
          width,
          height,
          targetFontPx
        )
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, viewBoxWidth, viewBoxHeight, targetFontPx]);

  return { mapFrameRef, officeFontSizeMm: fontSizeMm };
}
