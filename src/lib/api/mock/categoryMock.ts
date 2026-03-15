import type { CategoryResponse } from "@/types/category";

/** Job 등록 화면 대분류 선택 및 Category CRUD용 Mock 초기 데이터 */
export const mockCategories: CategoryResponse[] = [
  {
    categoryId: 1,
    code: "G",
    name: "Blinds",
    sortOrder: 1,
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    categoryId: 2,
    code: "C",
    name: "Curtains",
    sortOrder: 2,
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    categoryId: 3,
    code: "S",
    name: "Shades",
    sortOrder: 3,
    isActive: true,
    createdAt: "2025-01-01T00:00:00Z",
  },
];
