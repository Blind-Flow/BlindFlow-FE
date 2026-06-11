import type { CuttingPlanItemSnapshot } from "@/types/cuttingPlan";

/** Section `items[]` order → 1-based display # (matches job/kiosk Items table `#`). */
export function buildSectionItemDisplayIndex(
  sectionItems: { itemId: number }[]
): Map<number, number> {
  const map = new Map<number, number>();
  sectionItems.forEach((item, index) => {
    map.set(item.itemId, index + 1);
  });
  return map;
}

export function formatPlanItemDisplayNumber(
  itemId: number,
  displayIndexByItemId: Map<number, number>
): string {
  const index = displayIndexByItemId.get(itemId);
  return index != null ? String(index) : "?";
}

/**
 * @deprecated Fabric-group snapshot order only — prefer {@link buildSectionItemDisplayIndex}.
 * 1-based display index from plan snapshot order (not DB item_id).
 */
export function buildCuttingPlanItemDisplayIndex(
  items: CuttingPlanItemSnapshot[]
): Map<number, number> {
  const map = new Map<number, number>();
  items.forEach((item, index) => {
    map.set(item.item_id, index + 1);
  });
  return map;
}

function snapshotDimensions(snap: CuttingPlanItemSnapshot): string | null {
  const w = snap.width_mm;
  const h = snap.height_mm;
  if (w != null && h != null) return `${w}×${h}`;
  return null;
}

/** Inline item_id on the cut map (digits only, no #). */
export function formatCuttingMapItemIdInline(itemId: number): string {
  return String(itemId);
}

export function getCuttingPlanItemDimensionLine(
  items: CuttingPlanItemSnapshot[],
  itemId: number
): string | null {
  const snap = items.find((i) => i.item_id === itemId);
  return snap ? snapshotDimensions(snap) : null;
}

/**
 * Floating hover panel for office maps (CuttingMapRectHover).
 * Plan index (digits only), W×H mm, optional label — never item_id.
 */
export function resolveCuttingPlanItemHoverDetail(
  items: CuttingPlanItemSnapshot[],
  itemId: number,
  options?: { displayIndex?: number }
): { lines: string[] } {
  const displayIndex = options?.displayIndex;
  const snap = items.find((i) => i.item_id === itemId);
  const dims = snap ? snapshotDimensions(snap) : null;
  const custom = snap ? snapshotCustomLabel(snap) : null;

  const lines: string[] = [];

  if (displayIndex != null) {
    lines.push(String(displayIndex));
  }
  if (dims) {
    lines.push(`${dims} mm`);
  }
  if (custom) {
    lines.push(custom);
  }

  return { lines };
}

/** Office full inline lines: 1 = plan index, 2 = W×H (or item_id if no dims). */
export function resolveCuttingPlanItemOfficeMapLines(
  items: CuttingPlanItemSnapshot[],
  itemId: number,
  displayIndex: number
): { indexLine: string; secondLine: string } {
  const dims = getCuttingPlanItemDimensionLine(items, itemId);
  return {
    indexLine: String(displayIndex),
    secondLine: dims ?? formatCuttingMapItemIdInline(itemId),
  };
}

function snapshotCustomLabel(snap: CuttingPlanItemSnapshot): string | null {
  if (typeof snap.label === "string" && snap.label.trim()) {
    return snap.label.trim();
  }
  return null;
}

export function getCuttingPlanItemLabel(
  items: CuttingPlanItemSnapshot[],
  itemId: number,
  displayIndex?: number
): string {
  const resolved = resolveCuttingPlanItemLabel(items, itemId, displayIndex);
  return resolved.mapLabel;
}

export function getCuttingPlanItemTitle(
  items: CuttingPlanItemSnapshot[],
  itemId: number,
  displayIndex?: number
): string {
  const resolved = resolveCuttingPlanItemLabel(items, itemId, displayIndex);
  return resolved.title;
}

export type CuttingPlanMapLabelMode = "numbered" | "standard";

/** Lines drawn inside a cut rect (numbered = plan index + W×H). */
export function resolveCuttingPlanItemMapContent(
  items: CuttingPlanItemSnapshot[],
  itemId: number,
  options?: { displayIndex?: number; mode?: CuttingPlanMapLabelMode }
): { lines: string[]; title: string } {
  const mode = options?.mode ?? "standard";
  const displayIndex = options?.displayIndex;
  const snap = items.find((i) => i.item_id === itemId);
  const dims = snap ? snapshotDimensions(snap) : null;
  const custom = snap ? snapshotCustomLabel(snap) : null;
  const indexLabel =
    displayIndex != null ? `Item ${displayIndex}` : `Job item #${itemId}`;

  if (mode === "numbered" && displayIndex != null) {
    const dimLine = dims ?? formatCuttingMapItemIdInline(itemId);
    const titleParts = [
      indexLabel,
      dims ? `${dims} mm` : null,
      custom,
      `job item #${itemId}`,
    ].filter(Boolean);
    return {
      lines: [String(displayIndex), dimLine],
      title: titleParts.join(" · "),
    };
  }

  const resolved = resolveCuttingPlanItemLabel(items, itemId, displayIndex);
  return { lines: [resolved.mapLabel], title: resolved.title };
}

export function resolveCuttingPlanItemLabel(
  items: CuttingPlanItemSnapshot[],
  itemId: number,
  displayIndex?: number
): { mapLabel: string; title: string } {
  const snap = items.find((i) => i.item_id === itemId);
  const indexPrefix =
    displayIndex != null ? `${displayIndex} · ` : null;

  if (!snap) {
    const fallback = `#${itemId}`;
    return {
      mapLabel: indexPrefix ? `${indexPrefix}${fallback}` : fallback,
      title: indexPrefix
        ? `Item ${displayIndex} · job item #${itemId}`
        : `Job item #${itemId}`,
    };
  }

  const custom = snapshotCustomLabel(snap);
  const dims = snapshotDimensions(snap);
  const indexLabel =
    displayIndex != null ? `Item ${displayIndex}` : `Job item #${itemId}`;

  if (custom) {
    return {
      mapLabel: `${indexPrefix ?? ""}${custom}`,
      title: `${indexLabel} · ${custom} · job item #${itemId}`,
    };
  }

  if (dims) {
    return {
      mapLabel: `${indexPrefix ?? ""}${dims}`,
      title: `${indexLabel} · ${dims} mm · job item #${itemId}`,
    };
  }

  const fallback = `#${itemId}`;
  return {
    mapLabel: indexPrefix ? `${indexPrefix}${fallback}` : fallback,
    title: `${indexLabel} · job item #${itemId}`,
  };
}
