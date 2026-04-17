import { fetcher } from "../api";
import type {
  CategoryResponse,
  CategoryCreateRequest,
  CategoryUpdateRequest,
} from "@/types/category";

const BASE = "/office/categories";

export async function getCategoryList(): Promise<CategoryResponse[]> {
  return fetcher(BASE) as Promise<CategoryResponse[]>;
}

export async function getCategory(
  categoryId: number
): Promise<CategoryResponse | null> {
  return fetcher(`${BASE}/${categoryId}`) as Promise<CategoryResponse | null>;
}

export async function createCategory(
  body: CategoryCreateRequest
): Promise<CategoryResponse> {
  return fetcher(BASE, {
    method: "POST",
    body: JSON.stringify(body),
  }) as Promise<CategoryResponse>;
}

export async function updateCategory(
  categoryId: number,
  body: CategoryUpdateRequest
): Promise<CategoryResponse> {
  return fetcher(`${BASE}/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  }) as Promise<CategoryResponse>;
}

export async function deleteCategory(categoryId: number): Promise<void> {
  await fetcher(`${BASE}/${categoryId}`, { method: "DELETE" });
}
