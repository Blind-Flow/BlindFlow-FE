"use client";

import { useId, useMemo } from "react";
import { layoutCut } from "@/lib/cuttingPlan/layoutCut";
import {
  KIOSK_WASTE_MERGE_THRESHOLD_MM,
  OFFICE_CUT_MAP_FONT_PX,
} from "@/lib/cuttingPlan/cuttingMapDisplay";
import { useOfficeCutMapFontSizeMm } from "@/hooks/useOfficeCutMapFontSizeMm";
import {
  buildCuttingPlanItemDisplayIndex,
  resolveCuttingPlanItemMapContent,
  resolveCuttingPlanItemOfficeMapLines,
} from "@/lib/cuttingPlan/cuttingPlanItemLabel";
import { cuttingMapRectFontSize } from "@/lib/cuttingPlan/cuttingMapRectFontSize";
import type {
  CuttingPlanCut,
  CuttingPlanItemSnapshot,
} from "@/types/cuttingPlan";

export type CuttingMapCutDisplay = "default" | "office" | "kiosk";

export function CuttingMapCutCanvas({
  cut,
  items,
  maxWidthPx = 720,
  compact = false,
  display = "default",
  sectionDisplayIndexByItemId = null,
}: {
  cut: CuttingPlanCut;
  items: CuttingPlanItemSnapshot[];
  maxWidthPx?: number;
  /** Kiosk / dense layouts */
  compact?: boolean;
  /** Office/Kiosk: fixed card, uniform labels, plan index + W×H */
  display?: CuttingMapCutDisplay;
  /** Section items order (# column); overrides fabric-group snapshot numbering */
  sectionDisplayIndexByItemId?: Map<number, number> | null;
}) {
  /** Office and Kiosk share frame/label rendering; only waste merging differs (kiosk-only). */
  const isOfficeStyleDisplay = display === "office" || display === "kiosk";
  /** A column's width_mm can be wider than an item actually stacked in it
   * (BE's Step2 anchor+side pattern) — real widths let layoutCut split off
   * that leftover as its own waste rect, in every display mode. */
  const itemWidthMmById = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of items) {
      if (item.width_mm != null) map.set(item.item_id, item.width_mm);
    }
    return map;
  }, [items]);
  const layout = useMemo(
    () =>
      layoutCut(cut, {
        itemWidthMmById,
        wasteMergeThresholdMm:
          display === "kiosk" ? KIOSK_WASTE_MERGE_THRESHOLD_MM : undefined,
      }),
    [cut, display, itemWidthMmById]
  );
  const displayIndexByItemId = useMemo(() => {
    if (!isOfficeStyleDisplay) return null;
    if (sectionDisplayIndexByItemId) return sectionDisplayIndexByItemId;
    return buildCuttingPlanItemDisplayIndex(items);
  }, [items, isOfficeStyleDisplay, sectionDisplayIndexByItemId]);
  const { canvasWidth: w, canvasHeight: h, rects, rightMarginWidth, columnsWidthSum } =
    layout;

  const { mapFrameRef, officeFontSizeMm } = useOfficeCutMapFontSizeMm(w, h, {
    enabled: isOfficeStyleDisplay,
    targetFontPx: compact ? OFFICE_CUT_MAP_FONT_PX - 1 : OFFICE_CUT_MAP_FONT_PX,
  });

  const hatchId = useId().replace(/:/g, "");
  const clipId = useId().replace(/:/g, "");

  const headerClass = compact
    ? "text-sm font-medium text-slate-800"
    : "text-sm font-medium text-slate-900";

  // Office labels may overflow piece bounds; keep frame visible so text is not clipped.
  const mapFrameClass = isOfficeStyleDisplay
    ? "h-full min-h-0 w-full overflow-visible rounded-lg border border-slate-300 bg-white"
    : "w-full overflow-hidden rounded-lg border border-slate-300 bg-white";

  const mapFrameStyle = isOfficeStyleDisplay ? undefined : { maxWidth: maxWidthPx };

  const svgClass = isOfficeStyleDisplay
    ? "block h-full w-full overflow-visible"
    : "block h-auto w-full";

  return (
    <div className={isOfficeStyleDisplay ? "flex h-full min-h-0 flex-col space-y-2" : "space-y-2"}>
      <p className={headerClass}>
        Cut #{cut.cut_sequence} · {cut.roll_width_mm} mm roll × {cut.pull_length_mm}{" "}
        mm pull
      </p>
      <div className={isOfficeStyleDisplay ? "min-h-0 flex-1 overflow-visible" : undefined}>
        <div
          ref={isOfficeStyleDisplay ? mapFrameRef : undefined}
          className={mapFrameClass}
          style={mapFrameStyle}
        >
          <svg
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio={isOfficeStyleDisplay ? "xMidYMid meet" : undefined}
            overflow={isOfficeStyleDisplay ? "visible" : undefined}
            className={svgClass}
            role="img"
            aria-label={`Cut ${cut.cut_sequence} layout`}
          >
            <defs>
              <clipPath id={clipId}>
                <rect x={0} y={0} width={w} height={h} />
              </clipPath>
              <pattern
                id={hatchId}
                width={12}
                height={12}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={12}
                  stroke="#94a3b8"
                  strokeWidth={2}
                />
              </pattern>
            </defs>

            {/* Geometry stays clipped to the cut; labels render above without clipping. */}
            <g clipPath={`url(#${clipId})`}>
              {rightMarginWidth > 0 ? (
                <rect
                  x={columnsWidthSum}
                  y={0}
                  width={rightMarginWidth}
                  height={h}
                  fill="#f1f5f9"
                />
              ) : null}

              {rects.map((rect, index) => {
                const isWaste = rect.isWaste || rect.itemId == null;
                const fill = rect.isWaste ? `url(#${hatchId})` : "#dbeafe";
                const stroke = rect.isWaste ? "#94a3b8" : "#0070ba";

                return (
                  <rect
                    key={`geom-${rect.columnSequence}-${index}`}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={Math.max(1, w * 0.002)}
                  />
                );
              })}
            </g>

            {isOfficeStyleDisplay
              ? rects.map((rect, index) => {
                  const isWaste = rect.isWaste || rect.itemId == null;
                  const cx = rect.x + rect.width / 2;
                  const cy = rect.y + rect.height / 2;
                  const lines = resolveOfficeAlwaysVisibleLines(
                    items,
                    rect.itemId,
                    isWaste,
                    displayIndexByItemId
                  );

                  return (
                    <OfficeCutRectLabel
                      key={`label-${rect.columnSequence}-${index}`}
                      cx={cx}
                      cy={cy}
                      fontSize={officeFontSizeMm}
                      lines={lines}
                      isWaste={isWaste}
                    />
                  );
                })
              : rects.map((rect, index) => {
                  const isWaste = rect.isWaste || rect.itemId == null;
                  const cx = rect.x + rect.width / 2;
                  const cy = rect.y + rect.height / 2;
                  const content = isWaste
                    ? { lines: ["Waste"], title: "Waste" }
                    : resolveCuttingPlanItemMapContent(items, rect.itemId!, {
                        displayIndex: displayIndexByItemId?.get(rect.itemId!),
                        mode: "standard",
                      });
                  const fontSize = cuttingMapRectFontSize(rect.width, rect.height);

                  return (
                    <g key={`label-${rect.columnSequence}-${index}`}>
                      <DefaultCutRectLabel
                        cx={cx}
                        cy={cy}
                        rectWidth={rect.width}
                        rectHeight={rect.height}
                        fontSize={fontSize}
                        lines={content.lines}
                        title={content.title}
                        isWaste={isWaste}
                        twoLine={false}
                      />
                    </g>
                  );
                })}
          </svg>
        </div>
      </div>
      <p className="shrink-0 text-[11px] text-slate-500">
        Roll edge at right · blue = product · hatched = waste
      </p>
    </div>
  );
}

/** Always show plan index + W×H (or Waste); may overflow the piece bounds. */
function resolveOfficeAlwaysVisibleLines(
  items: CuttingPlanItemSnapshot[],
  itemId: number | null,
  isWaste: boolean,
  displayIndexByItemId: Map<number, number> | null
): string[] {
  if (isWaste || itemId == null) {
    return ["Waste"];
  }

  const displayIndex = displayIndexByItemId?.get(itemId);
  if (displayIndex != null) {
    const { indexLine, secondLine } = resolveCuttingPlanItemOfficeMapLines(
      items,
      itemId,
      displayIndex
    );
    return [indexLine, secondLine];
  }

  // itemId is in the calculated plan's snapshot but no longer among the section's
  // current items (deleted after the plan was calculated) — never show the raw
  // DB item_id to an operator, it's meaningless on the floor.
  return ["Removed"];
}

function OfficeCutRectLabel({
  cx,
  cy,
  fontSize,
  lines,
  isWaste,
}: {
  cx: number;
  cy: number;
  fontSize: number;
  lines: string[];
  isWaste: boolean;
}) {
  if (lines.length === 0) {
    return null;
  }

  const fill = isWaste ? "#64748b" : "#0f172a";

  if (lines.length >= 2) {
    return (
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={fill}
        fontSize={fontSize}
        fontWeight={600}
      >
        <tspan x={cx} dy="-0.55em">
          {lines[0]}
        </tspan>
        <tspan x={cx} dy="1.05em" fontSize={fontSize} fontWeight={500}>
          {lines[1]}
        </tspan>
      </text>
    );
  }

  return (
    <text
      x={cx}
      y={cy}
      textAnchor="middle"
      dominantBaseline="middle"
      fill={fill}
      fontSize={fontSize}
      fontWeight={isWaste ? 500 : 600}
    >
      {lines[0]}
    </text>
  );
}

function DefaultCutRectLabel({
  cx,
  cy,
  rectWidth,
  rectHeight,
  fontSize,
  lines,
  title,
  isWaste,
  twoLine,
}: {
  cx: number;
  cy: number;
  rectWidth: number;
  rectHeight: number;
  fontSize: number;
  lines: string[];
  title: string;
  isWaste: boolean;
  twoLine: boolean;
}) {
  const fill = isWaste ? "#64748b" : "#0f172a";
  const dimFontSize = fontSize * 0.82;
  const canTwoLine =
    twoLine &&
    lines.length >= 2 &&
    rectHeight >= fontSize * 1.9 &&
    rectWidth >= fontSize * 2.2;
  const canSingle =
    lines.length >= 1 &&
    rectHeight >= fontSize * 0.85 &&
    rectWidth >= fontSize * 1.6;

  if (!canTwoLine && !canSingle) {
    return <title>{title}</title>;
  }

  if (canTwoLine) {
    return (
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={fill}
        fontSize={fontSize}
        fontWeight={600}
      >
        <title>{title}</title>
        <tspan x={cx} dy="-0.55em">
          {lines[0]}
        </tspan>
        <tspan
          x={cx}
          dy="1.05em"
          fontSize={dimFontSize}
          fontWeight={500}
        >
          {lines[1]}
        </tspan>
      </text>
    );
  }

  const single = lines.length >= 2 ? `${lines[0]} · ${lines[1]}` : lines[0];

  return (
    <text
      x={cx}
      y={cy}
      textAnchor="middle"
      dominantBaseline="middle"
      fill={fill}
      fontSize={fontSize}
      fontWeight={500}
    >
      <title>{title}</title>
      {single}
    </text>
  );
}
