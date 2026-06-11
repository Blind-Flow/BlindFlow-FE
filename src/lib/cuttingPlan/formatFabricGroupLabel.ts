import type { CuttingPlanFabricGroup } from "@/types/cuttingPlan";

/** Display label: `BLACKOUT · IVORY` (colour omitted when empty / legacy). */
export function formatCuttingFabricGroupLabel(
  fabricName: string | undefined,
  fabricColour?: string | undefined
): string {
  const name = fabricName?.trim() || "Fabric";
  const colour = fabricColour?.trim();
  return colour ? `${name} · ${colour}` : name;
}

export function formatCuttingFabricGroupLabelFromGroup(
  group: Pick<CuttingPlanFabricGroup, "fabric_name" | "fabric_colour">
): string {
  return formatCuttingFabricGroupLabel(group.fabric_name, group.fabric_colour);
}

/** Stable React key for fabric_groups[] entries. */
export function cuttingFabricGroupKey(
  group: Pick<CuttingPlanFabricGroup, "fabric_name" | "fabric_colour">
): string {
  return `${group.fabric_name}\0${group.fabric_colour ?? ""}`;
}
