import type { WorkstationResponse } from "@/types/workstation";

// 로컬 개발/스토리북용 Workstation mock 데이터
export const mockWorkstations: WorkstationResponse[] = [
  {
    workstationId: 1,
    code: "RB_FAB_1",
    name: "RB Fab 1",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 2,
    code: "RB_FAB_2",
    name: "RB Fab 2",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 3,
    code: "RB_CUT_1",
    name: "RB Cut 1",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 4,
    code: "RB_PART_1",
    name: "RB Part 1 (Pack)",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 5,
    code: "VB_FAB_1",
    name: "VB Fab 1",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 6,
    code: "VB_CUT_1",
    name: "VB Cut 1",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 7,
    code: "LX_FAB_1",
    name: "LX Fab 1",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 8,
    code: "LX_CUT_1",
    name: "LX Cut 1",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 9,
    code: "ASSEMBLE",
    name: "Assemble",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    workstationId: 10,
    code: "MANAGER",
    name: "Manager",
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
];

