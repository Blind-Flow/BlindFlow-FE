import type { FabricResponse } from "@/types/fabric";

export type FabricNameColourGroup = {
  name: string;
  colour: string;
  /** Stable key for collapse state */
  key: string;
  items: FabricResponse[];
  activeCount: number;
  inactiveCount: number;
};

export function fabricNameColourGroupKey(name: string, colour: string): string {
  return `${name}\0${colour}`;
}

/** Groups fabrics by (name, colour), preserving first-seen pair order (server sort). */
export function groupFabricsByNameColour(
  fabrics: FabricResponse[]
): FabricNameColourGroup[] {
  const byKey = new Map<string, FabricResponse[]>();
  const order: string[] = [];

  for (const f of fabrics) {
    const key = fabricNameColourGroupKey(f.name, f.colour);
    if (!byKey.has(key)) {
      order.push(key);
      byKey.set(key, []);
    }
    byKey.get(key)!.push(f);
  }

  return order.map((key) => {
    const items = byKey.get(key)!;
    const { name, colour } = items[0]!;
    let activeCount = 0;
    let inactiveCount = 0;
    for (const item of items) {
      if (item.isActive) activeCount += 1;
      else inactiveCount += 1;
    }
    return { name, colour, key, items, activeCount, inactiveCount };
  });
}

/** Group-level search — name or colour substring (case-insensitive). */
export function filterFabricGroupsBySearch(
  groups: FabricNameColourGroup[],
  searchQuery: string
): FabricNameColourGroup[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return groups;
  return groups.filter(
    (g) =>
      g.name.toLowerCase().includes(q) || g.colour.toLowerCase().includes(q)
  );
}
