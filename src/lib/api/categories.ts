import { fetcher } from "../api";
import type {
  CategoryResponse,
  CategoryCreateRequest,
  CategoryUpdateRequest,
} from "@/types/category";
import { mockCategories } from "./mock/categoryMock";

const BASE = "/office/categories";
const useMock = process.env.NEXT_PUBLIC_USE_MOCK === "true";

/** Mock용 in-memory 저장소 (CRUD 반영) */
let mockStore: CategoryResponse[] = mockCategories.map((c) => ({ ...c }));

let nextId = Math.max(0, ...mockCategories.map((c) => c.categoryId)) + 1;

export async function getCategoryList(): Promise<CategoryResponse[]> {
  if (useMock) {
    return Promise.resolve([...mockStore]);
  }
  return fetcher(BASE) as Promise<CategoryResponse[]>;
}

export async function getCategory(
  categoryId: number
): Promise<CategoryResponse | null> {
  if (useMock) {
    const found = mockStore.find((c) => c.categoryId === categoryId);
    return Promise.resolve(found ?? null);
  }
  return fetcher(`${BASE}/${categoryId}`) as Promise<CategoryResponse | null>;
}

export async function createCategory(
  body: CategoryCreateRequest
): Promise<CategoryResponse> {
  if (useMock) {
    const now = new Date().toISOString();
    const newCategory: CategoryResponse = {
      categoryId: nextId++,
      code: body.code,
      name: body.name,
      sortOrder: body.sortOrder ?? 0,
      isActive: true,
      createdAt: now,
    };
    mockStore.push(newCategory);
    return Promise.resolve({ ...newCategory });
  }
  return fetcher(BASE, {
    method: "POST",
    body: JSON.stringify(body),
  }) as Promise<CategoryResponse>;
}

export async function updateCategory(
  categoryId: number,
  body: CategoryUpdateRequest
): Promise<CategoryResponse> {
  if (useMock) {
    const index = mockStore.findIndex((c) => c.categoryId === categoryId);
    if (index === -1) {
      return Promise.reject(new Error("Category not found."));
    }
    mockStore[index] = {
      ...mockStore[index],
      ...(body.code !== undefined && { code: body.code }),
      ...(body.name !== undefined && { name: body.name }),
      ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
    };
    return Promise.resolve({ ...mockStore[index] });
  }
  return fetcher(`${BASE}/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  }) as Promise<CategoryResponse>;
}

/** 삭제(비활성화) — Mock에서는 isActive: false */
export async function deleteCategory(
  categoryId: number
): Promise<void> {
  if (useMock) {
    const index = mockStore.findIndex((c) => c.categoryId === categoryId);
    if (index === -1) {
      return Promise.reject(new Error("Category not found."));
    }
    mockStore[index] = { ...mockStore[index], isActive: false };
    return Promise.resolve();
  }
  await fetcher(`${BASE}/${categoryId}`, { method: "DELETE" });
}
