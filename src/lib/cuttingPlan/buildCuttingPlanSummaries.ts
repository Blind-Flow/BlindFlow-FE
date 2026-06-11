import type {
  CuttingPlanFabricGroup,
  CuttingPlanResponse,
} from "@/types/cuttingPlan";
import {
  formatCuttingAreaM2,
  formatCuttingLengthM,
  formatCuttingYieldPercent,
} from "@/lib/cuttingPlan/formatCuttingPlan";
import { formatCuttingFabricGroupLabelFromGroup } from "@/lib/cuttingPlan/formatFabricGroupLabel";

export type YieldSummaryBlock = {
  kind: "single" | "multi";
  rootLine: string;
  fabricLines?: string[];
};

export type PullFabricBlock = {
  /** `fabric_name · fabric_colour` */
  fabricLabel: string;
  headerLine: string;
  rollLines: string[];
};

/** Per-fabric pull with roll-width breakdown (office + kiosk). */
export type FabricPullBreakdown = {
  /** Present when section has 2+ fabric groups */
  sectionTotalLine?: string;
  fabrics: PullFabricBlock[];
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function resolveFabricGroups(
  plan: CuttingPlanResponse
): CuttingPlanFabricGroup[] {
  return plan.planData?.fabric_groups ?? [];
}

export function resolveTotalPullMm(plan: CuttingPlanResponse): number | undefined {
  if (isFiniteNumber(plan.totalConsumedLengthMm)) {
    return plan.totalConsumedLengthMm;
  }
  const fromPlanData = plan.planData?.total_consumed_length_mm;
  return isFiniteNumber(fromPlanData) ? fromPlanData : undefined;
}

export function resolveGroupPullMm(group: CuttingPlanFabricGroup): number | undefined {
  if (isFiniteNumber(group.total_pull_length_mm)) {
    return group.total_pull_length_mm;
  }
  if (!group.cuts?.length) return undefined;
  let sum = 0;
  for (const cut of group.cuts) {
    if (!isFiniteNumber(cut.pull_length_mm)) return undefined;
    sum += cut.pull_length_mm;
  }
  return sum;
}

export function resolveRootYieldRate(plan: CuttingPlanResponse): number | undefined {
  if (isFiniteNumber(plan.yieldRate)) return plan.yieldRate;
  const fromPlanData = plan.planData?.yield_rate;
  return isFiniteNumber(fromPlanData) ? fromPlanData : undefined;
}

export function hasRootAreaMetrics(plan: CuttingPlanResponse): boolean {
  return (
    isFiniteNumber(plan.productAreaMm2) && isFiniteNumber(plan.rollAreaMm2)
  );
}

export function hasGroupAreaMetrics(group: CuttingPlanFabricGroup): boolean {
  return (
    isFiniteNumber(group.product_area_mm2) &&
    isFiniteNumber(group.roll_area_mm2)
  );
}

type MetricsSegmentInput = {
  yieldRate?: number | null;
  productAreaMm2?: number | null;
  rollAreaMm2?: number | null;
  pullMm?: number | null;
};

/** Yield / area / pull segment without fabric label (e.g. `82.3% (36.2 m² / 44.0 m²) · Pull 20.0 m`). */
export function formatMetricsSegment(input: MetricsSegmentInput): string {
  const parts: string[] = [];

  const yieldText = formatCuttingYieldPercent(input.yieldRate);
  if (yieldText !== "—") parts.push(yieldText);

  if (
    isFiniteNumber(input.productAreaMm2) &&
    isFiniteNumber(input.rollAreaMm2)
  ) {
    const areaText = `${formatCuttingAreaM2(input.productAreaMm2)} / ${formatCuttingAreaM2(input.rollAreaMm2)}`;
    if (parts.length > 0) {
      parts[parts.length - 1] = `${parts[parts.length - 1]} (${areaText})`;
    } else {
      parts.push(`(${areaText})`);
    }
  }

  const pullText = formatCuttingLengthM(input.pullMm);
  if (pullText !== "—") {
    parts.push(`Pull ${pullText}`);
  }

  return parts.length > 0 ? parts.join(" · ") : "—";
}

function formatFabricYieldRow(group: CuttingPlanFabricGroup): string {
  const label = formatCuttingFabricGroupLabelFromGroup(group);
  const segment = formatMetricsSegment({
    yieldRate: group.yield_rate,
    productAreaMm2: group.product_area_mm2,
    rollAreaMm2: group.roll_area_mm2,
    pullMm: resolveGroupPullMm(group),
  });
  return `${label} — ${segment}`;
}

function formatOfficeRootLine(plan: CuttingPlanResponse): string {
  return formatMetricsSegment({
    yieldRate: resolveRootYieldRate(plan),
    productAreaMm2: plan.productAreaMm2,
    rollAreaMm2: plan.rollAreaMm2,
    pullMm: resolveTotalPullMm(plan),
  });
}

function rollWidthCountEntries(
  byWidth: Map<number, number>
): { rollWidthMm: number; cutCount: number }[] {
  return [...byWidth.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rollWidthMm, cutCount]) => ({ rollWidthMm, cutCount }));
}

/** Cut count per roll width (from `cuts[]`, else aggregated `used_roll_widths_mm`). */
export function countCutsByRollWidth(
  group: CuttingPlanFabricGroup
): { rollWidthMm: number; cutCount: number }[] {
  const byWidth = new Map<number, number>();
  for (const cut of group.cuts ?? []) {
    if (!isFiniteNumber(cut.roll_width_mm)) continue;
    byWidth.set(
      cut.roll_width_mm,
      (byWidth.get(cut.roll_width_mm) ?? 0) + 1
    );
  }
  if (byWidth.size > 0) {
    return rollWidthCountEntries(byWidth);
  }
  for (const width of group.used_roll_widths_mm ?? []) {
    if (!isFiniteNumber(width)) continue;
    byWidth.set(width, (byWidth.get(width) ?? 0) + 1);
  }
  return rollWidthCountEntries(byWidth);
}

/** e.g. `3000 mm (24)` or `3000 mm (20), 3200 mm (4)` */
export function formatGroupRollWidthsSummary(
  group: CuttingPlanFabricGroup
): string {
  return countCutsByRollWidth(group)
    .map(
      ({ rollWidthMm, cutCount }) =>
        `${Math.round(rollWidthMm)} mm (${cutCount})`
    )
    .join(", ");
}

export function sumPullMmByRollWidth(
  group: CuttingPlanFabricGroup
): { rollWidthMm: number; pullMm: number }[] {
  const byWidth = new Map<number, number>();
  for (const cut of group.cuts ?? []) {
    if (!isFiniteNumber(cut.roll_width_mm) || !isFiniteNumber(cut.pull_length_mm)) {
      continue;
    }
    byWidth.set(
      cut.roll_width_mm,
      (byWidth.get(cut.roll_width_mm) ?? 0) + cut.pull_length_mm
    );
  }
  return [...byWidth.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rollWidthMm, pullMm]) => ({ rollWidthMm, pullMm }));
}

function formatRollPullLine(rollWidthMm: number, pullMm: number): string {
  const pull = formatCuttingLengthM(pullMm);
  return `${Math.round(rollWidthMm)} mm roll · Pull ${pull}`;
}

function buildPullFabricBlock(group: CuttingPlanFabricGroup): PullFabricBlock {
  const fabricLabel = formatCuttingFabricGroupLabelFromGroup(group);
  const pullText = formatCuttingLengthM(resolveGroupPullMm(group));
  const headerLine =
    pullText === "—"
      ? `${fabricLabel} · Pull —`
      : `${fabricLabel} · Pull ${pullText}`;
  const rollLines = sumPullMmByRollWidth(group).map(({ rollWidthMm, pullMm }) =>
    formatRollPullLine(rollWidthMm, pullMm)
  );
  return { fabricLabel, headerLine, rollLines };
}

/** Pull by fabric and roll width (derived from `cuts[]`). */
export function buildFabricPullBreakdown(
  plan: CuttingPlanResponse
): FabricPullBreakdown {
  const groups = resolveFabricGroups(plan);
  const fabrics = groups.map(buildPullFabricBlock);

  if (groups.length >= 2) {
    const total = formatCuttingLengthM(resolveTotalPullMm(plan));
    return {
      sectionTotalLine:
        total === "—" ? "Total pull —" : `Total pull ${total}`,
      fabrics,
    };
  }

  if (groups.length === 0) {
    const total = formatCuttingLengthM(resolveTotalPullMm(plan));
    if (total === "—") return { fabrics: [] };
    return {
      fabrics: [
        {
          fabricLabel: "Section",
          headerLine: `Pull ${total}`,
          rollLines: [],
        },
      ],
    };
  }

  return { fabrics };
}

/** Office: yield + area + pull summary (1 fabric = root only; 2+ = root + per-fabric rows). */
export function buildOfficeYieldSummary(
  plan: CuttingPlanResponse
): YieldSummaryBlock {
  const groups = resolveFabricGroups(plan);
  const rootLine = formatOfficeRootLine(plan);

  if (groups.length <= 1) {
    return { kind: "single", rootLine };
  }

  return {
    kind: "multi",
    rootLine,
    fabricLines: groups.map(formatFabricYieldRow),
  };
}

/** @deprecated Use {@link buildFabricPullBreakdown} */
export function buildKioskPullSummary(
  plan: CuttingPlanResponse
): FabricPullBreakdown {
  return buildFabricPullBreakdown(plan);
}
