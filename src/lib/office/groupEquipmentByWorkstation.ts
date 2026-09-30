import type { KioskDeviceSummary } from "@/types/kioskDevice";
import type { WorkstationResponse } from "@/types/workstation";

export type EquipmentWorkstationGroup = {
  workstation: WorkstationResponse;
  key: string;
  kiosks: KioskDeviceSummary[];
  kioskCount: number;
  activeKioskCount: number;
  isUnassigned?: boolean;
};

export function workstationGroupKey(workstationId: number): string {
  return `ws:${workstationId}`;
}

export const UNASSIGNED_GROUP_KEY = "ws:unassigned";

export function filterActiveKioskDevices(
  kiosks: KioskDeviceSummary[],
): KioskDeviceSummary[] {
  return kiosks.filter((k) => k.isActive);
}

export function groupEquipmentByWorkstation(
  workstations: WorkstationResponse[],
  kiosks: KioskDeviceSummary[],
): EquipmentWorkstationGroup[] {
  const kioskByWs = new Map<number, KioskDeviceSummary[]>();
  const wsIds = new Set(workstations.map((w) => w.workstationId));
  const orphans: KioskDeviceSummary[] = [];

  for (const kiosk of kiosks) {
    if (wsIds.has(kiosk.workstationId)) {
      const list = kioskByWs.get(kiosk.workstationId) ?? [];
      list.push(kiosk);
      kioskByWs.set(kiosk.workstationId, list);
    } else {
      orphans.push(kiosk);
    }
  }

  const groups: EquipmentWorkstationGroup[] = workstations.map((ws) => {
    const items = kioskByWs.get(ws.workstationId) ?? [];
    return {
      workstation: ws,
      key: workstationGroupKey(ws.workstationId),
      kiosks: items,
      kioskCount: items.length,
      activeKioskCount: items.filter((k) => k.isActive).length,
    };
  });

  if (orphans.length > 0) {
    groups.push({
      workstation: {
        workstationId: -1,
        code: "UNASSIGNED",
        name: "Unassigned kiosks",
        isActive: false,
        usesCuttingPlan: false,
        createdAt: "",
      },
      key: UNASSIGNED_GROUP_KEY,
      kiosks: orphans,
      kioskCount: orphans.length,
      activeKioskCount: orphans.filter((k) => k.isActive).length,
      isUnassigned: true,
    });
  }

  return groups;
}

export function allEquipmentAccordionKeys(
  groups: EquipmentWorkstationGroup[],
): Set<string> {
  return new Set(groups.map((g) => g.key));
}

export function filterEquipmentGroupsBySearch(
  groups: EquipmentWorkstationGroup[],
  searchQuery: string,
): EquipmentWorkstationGroup[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return groups;

  return groups.flatMap((group) => {
    const ws = group.workstation;
    const wsMatch =
      ws.name.toLowerCase().includes(q) ||
      ws.code.toLowerCase().includes(q) ||
      String(ws.workstationId).includes(q);

    if (wsMatch) return [group];

    const matchingKiosks = group.kiosks.filter((k) =>
      k.deviceCode.toLowerCase().includes(q),
    );
    if (matchingKiosks.length === 0) return [];
    return [{ ...group, kiosks: matchingKiosks }];
  });
}
