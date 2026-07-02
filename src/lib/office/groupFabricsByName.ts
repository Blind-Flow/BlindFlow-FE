import type { FabricResponse } from "@/types/fabric";
import {
  fabricNameColourGroupKey,
  groupFabricsByNameColour,
  type FabricNameColourGroup,
} from "@/lib/office/groupFabricsByNameColour";

export type FabricNameGroup = {
  name: string;
  /** Stable key for name-level collapse */
  key: string;
  colours: FabricNameColourGroup[];
  colourCount: number;
  totalWidthCount: number;
  activeCount: number;
  inactiveCount: number;
};

export function fabricNameGroupKey(name: string): string {
  return `name:${name}`;
}

/** Groups fabrics by name, then by colour (server order preserved). */
export function groupFabricsByName(
  fabrics: FabricResponse[],
): FabricNameGroup[] {
  const colourGroups = groupFabricsByNameColour(fabrics);
  const byName = new Map<string, FabricNameColourGroup[]>();
  const order: string[] = [];

  for (const g of colourGroups) {
    if (!byName.has(g.name)) {
      order.push(g.name);
      byName.set(g.name, []);
    }
    byName.get(g.name)!.push(g);
  }

  return order.map((name) => {
    const colours = byName.get(name)!;
    let totalWidthCount = 0;
    let activeCount = 0;
    let inactiveCount = 0;
    for (const c of colours) {
      totalWidthCount += c.items.length;
      activeCount += c.activeCount;
      inactiveCount += c.inactiveCount;
    }
    return {
      name,
      key: fabricNameGroupKey(name),
      colours,
      colourCount: colours.length,
      totalWidthCount,
      activeCount,
      inactiveCount,
    };
  });
}

/** Collect all name- and colour-level collapse keys (default collapsed). */
export function allFabricAccordionKeys(fabrics: FabricResponse[]): Set<string> {
  const keys = new Set<string>();
  for (const ng of groupFabricsByName(fabrics)) {
    keys.add(ng.key);
    for (const cg of ng.colours) {
      keys.add(cg.key);
    }
  }
  return keys;
}

/**
 * Filter name groups by search. Name match shows all colours; colour-only match
 * shows that name with matching colours only.
 */
export function filterFabricNameGroupsBySearch(
  groups: FabricNameGroup[],
  searchQuery: string,
): FabricNameGroup[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return groups;

  const result: FabricNameGroup[] = [];
  for (const ng of groups) {
    const nameMatches = ng.name.toLowerCase().includes(q);
    if (nameMatches) {
      result.push(ng);
      continue;
    }
    const colours = ng.colours.filter((c) =>
      c.colour.toLowerCase().includes(q),
    );
    if (colours.length === 0) continue;
    let totalWidthCount = 0;
    let activeCount = 0;
    let inactiveCount = 0;
    for (const c of colours) {
      totalWidthCount += c.items.length;
      activeCount += c.activeCount;
      inactiveCount += c.inactiveCount;
    }
    result.push({
      ...ng,
      colours,
      colourCount: colours.length,
      totalWidthCount,
      activeCount,
      inactiveCount,
    });
  }
  return result;
}

/** Keys to expand for groups visible after search filtering. */
export function fabricAccordionKeysToExpandForFilteredGroups(
  groups: FabricNameGroup[],
): Set<string> {
  const keys = new Set<string>();
  for (const ng of groups) {
    keys.add(ng.key);
    for (const cg of ng.colours) {
      keys.add(cg.key);
    }
  }
  return keys;
}

/** Collapsed keys for fabrics; optionally expand only filtered search results. */
export function fabricAccordionCollapsedKeys(
  fabrics: FabricResponse[],
  filteredGroupsToExpand?: FabricNameGroup[],
): Set<string> {
  const collapsed = allFabricAccordionKeys(fabrics);
  if (!filteredGroupsToExpand) return collapsed;
  for (const k of fabricAccordionKeysToExpandForFilteredGroups(
    filteredGroupsToExpand,
  )) {
    collapsed.delete(k);
  }
  return collapsed;
}

export { fabricNameColourGroupKey };
