"use client";

import { useId, useMemo, useState, type MouseEvent } from "react";
import { layoutCut } from "@/lib/cuttingPlan/layoutCut";
import {
  classifyOfficeCutRectLabelMode,
  OFFICE_CUT_MAP_FONT_PX,
  type CutMapRectLabelMode,
} from "@/lib/cuttingPlan/cuttingMapDisplay";
import { useOfficeCutMapFontSizeMm } from "@/hooks/useOfficeCutMapFontSizeMm";
import {
  buildCuttingPlanItemDisplayIndex,
  formatCuttingMapItemIdInline,
  resolveCuttingPlanItemHoverDetail,
  resolveCuttingPlanItemMapContent,
  resolveCuttingPlanItemOfficeMapLines,
} from "@/lib/cuttingPlan/cuttingPlanItemLabel";
import { cuttingMapRectFontSize } from "@/lib/cuttingPlan/cuttingMapRectFontSize";
import {
  CuttingMapRectHover,
  type CuttingMapRectHoverState,
} from "./CuttingMapRectHover";
import type {
  CuttingPlanCut,
  CuttingPlanItemSnapshot,
} from "@/types/cuttingPlan";

export type CuttingMapCutDisplay = "default" | "office";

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
  /** Office: fixed card, uniform labels, plan index + W×H */
  display?: CuttingMapCutDisplay;
  /** Section items order (# column); overrides fabric-group snapshot numbering */
  sectionDisplayIndexByItemId?: Map<number, number> | null;
}) {
  const isOfficeDisplay = display === "office";
  const layout = useMemo(() => layoutCut(cut), [cut]);
  const displayIndexByItemId = useMemo(() => {
    if (!isOfficeDisplay) return null;
    if (sectionDisplayIndexByItemId) return sectionDisplayIndexByItemId;
    return buildCuttingPlanItemDisplayIndex(items);
  }, [items, isOfficeDisplay, sectionDisplayIndexByItemId]);
  const { canvasWidth: w, canvasHeight: h, rects, rightMarginWidth, columnsWidthSum } =
    layout;

  const { mapFrameRef, officeFontSizeMm } = useOfficeCutMapFontSizeMm(w, h, {
    enabled: isOfficeDisplay,
    targetFontPx: compact ? OFFICE_CUT_MAP_FONT_PX - 1 : OFFICE_CUT_MAP_FONT_PX,
  });

  const [rectHover, setRectHover] = useState<CuttingMapRectHoverState | null>(
    null
  );

  const hatchId = useId().replace(/:/g, "");
  const clipId = useId().replace(/:/g, "");

  const headerClass = compact
    ? "text-sm font-medium text-slate-800"
    : "text-sm font-medium text-slate-900";

  const mapFrameClass = isOfficeDisplay
    ? "h-full min-h-0 w-full overflow-hidden rounded-lg border border-slate-300 bg-white"
    : "w-full overflow-hidden rounded-lg border border-slate-300 bg-white";

  const mapFrameStyle = isOfficeDisplay ? undefined : { maxWidth: maxWidthPx };

  const svgClass = isOfficeDisplay
    ? "block h-full w-full"
    : "block h-auto w-full";

  return (
    <div className={isOfficeDisplay ? "flex h-full min-h-0 flex-col space-y-2" : "space-y-2"}>
      <p className={headerClass}>
        Cut #{cut.cut_sequence} · {cut.roll_width_mm} mm roll × {cut.pull_length_mm}{" "}
        mm pull
      </p>
      <div className={isOfficeDisplay ? "min-h-0 flex-1" : undefined}>
        <div
          ref={isOfficeDisplay ? mapFrameRef : undefined}
          className={mapFrameClass}
          style={mapFrameStyle}
        >
          <svg
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio={isOfficeDisplay ? "xMidYMid meet" : undefined}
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
                const cx = rect.x + rect.width / 2;
                const cy = rect.y + rect.height / 2;

                if (isOfficeDisplay) {
                  const labelMode = classifyOfficeCutRectLabelMode({
                    rectWidth: rect.width,
                    rectHeight: rect.height,
                    fontSizeMm: officeFontSizeMm,
                    isWaste,
                    itemId: rect.itemId,
                  });
                  const lines = resolveOfficeInlineLines(
                    items,
                    rect.itemId,
                    labelMode,
                    displayIndexByItemId
                  );
                  const showRectHover =
                    labelMode === "id-only" || labelMode === "hidden";

                  return (
                    <g key={`${rect.columnSequence}-${index}`}>
                      <rect
                        x={rect.x}
                        y={rect.y}
                        width={rect.width}
                        height={rect.height}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={Math.max(1, w * 0.002)}
                        style={showRectHover ? { cursor: "help" } : undefined}
                        onMouseEnter={
                          showRectHover
                            ? (event) =>
                                setRectHover(
                                  buildOfficeRectHoverState(
                                    event,
                                    items,
                                    rect.itemId,
                                    isWaste,
                                    displayIndexByItemId
                                  )
                                )
                            : undefined
                        }
                        onMouseLeave={
                          showRectHover ? () => setRectHover(null) : undefined
                        }
                      />
                      <OfficeCutRectLabel
                        cx={cx}
                        cy={cy}
                        fontSize={officeFontSizeMm}
                        lines={lines}
                        labelMode={labelMode}
                        isWaste={isWaste}
                      />
                    </g>
                  );
                }

                const content = isWaste
                  ? { lines: ["Waste"], title: "Waste" }
                  : resolveCuttingPlanItemMapContent(items, rect.itemId!, {
                      displayIndex: displayIndexByItemId?.get(rect.itemId!),
                      mode: "standard",
                    });
                const fontSize = cuttingMapRectFontSize(rect.width, rect.height);

                return (
                  <g key={`${rect.columnSequence}-${index}`}>
                    <rect
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={Math.max(1, w * 0.002)}
                    />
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
            </g>
          </svg>
        </div>
        {isOfficeDisplay ? <CuttingMapRectHover hover={rectHover} /> : null}
      </div>
      <p className="shrink-0 text-[11px] text-slate-500">
        Roll edge at right · blue = product · hatched = waste
      </p>
    </div>
  );
}

function buildOfficeRectHoverState(
  event: MouseEvent<SVGRectElement>,
  items: CuttingPlanItemSnapshot[],
  itemId: number | null,
  isWaste: boolean,
  displayIndexByItemId: Map<number, number> | null
): CuttingMapRectHoverState {
  const anchor = event.currentTarget.getBoundingClientRect();

  if (isWaste) {
    return { anchor, lines: ["Waste"] };
  }

  if (itemId == null) {
    return { anchor, lines: [] };
  }

  const { lines } = resolveCuttingPlanItemHoverDetail(items, itemId, {
    displayIndex: displayIndexByItemId?.get(itemId),
  });

  return { anchor, lines };
}

function resolveOfficeInlineLines(
  items: CuttingPlanItemSnapshot[],
  itemId: number | null,
  labelMode: CutMapRectLabelMode,
  displayIndexByItemId: Map<number, number> | null
): string[] {
  if (labelMode === "hidden") {
    return [];
  }
  if (labelMode === "full") {
    if (itemId == null) {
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
    return [formatCuttingMapItemIdInline(itemId)];
  }
  if (labelMode === "id-only" && itemId != null) {
    return [formatCuttingMapItemIdInline(itemId)];
  }
  return [];
}

function OfficeCutRectLabel({
  cx,
  cy,
  fontSize,
  lines,
  labelMode,
  isWaste,
}: {
  cx: number;
  cy: number;
  fontSize: number;
  lines: string[];
  labelMode: CutMapRectLabelMode;
  isWaste: boolean;
}) {
  if (labelMode === "hidden" || lines.length === 0) {
    return null;
  }

  const fill = isWaste ? "#64748b" : "#0f172a";

  if (labelMode === "full" && lines.length >= 2) {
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
