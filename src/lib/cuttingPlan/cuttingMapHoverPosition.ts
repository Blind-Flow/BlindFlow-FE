const DEFAULT_PADDING = 8;
const DEFAULT_GAP = 6;

/**
 * Place hover panel beside a cut rect without overlapping it.
 * Default: left of anchor; if clipped, flip to the right.
 */
export function computeCutMapHoverPanelPosition(
  anchor: DOMRect,
  panel: DOMRect,
  options?: { padding?: number; gap?: number }
): { left: number; top: number } {
  const padding = options?.padding ?? DEFAULT_PADDING;
  const gap = options?.gap ?? DEFAULT_GAP;

  let left = anchor.left - gap - panel.width;
  if (left < padding) {
    left = anchor.right + gap;
  }

  let top = anchor.top + anchor.height / 2 - panel.height / 2;
  const maxTop = window.innerHeight - padding - panel.height;
  top = Math.max(padding, Math.min(top, maxTop));

  const maxLeft = window.innerWidth - padding - panel.width;
  left = Math.max(padding, Math.min(left, maxLeft));

  return { left, top };
}
