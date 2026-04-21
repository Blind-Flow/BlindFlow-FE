import { officeFetcher } from "./office";
import type {
  CategoryResponse,
  CategoryCreateRequest,
  CategoryUpdateRequest,
} from "@/types/category";
import type { PageResponse } from "@/types/api";

const BASE = "/office/categories";

function normalizeCategoryList(
  data: CategoryResponse[] | PageResponse<CategoryResponse>
): CategoryResponse[] {
  if (Array.isArray(data)) return data;
  return data.content ?? [];
}

/**
 * Office 카테고리 목록. 응답이 배열이거나 Spring Page(result.content)인 경우 모두 처리.
 */
export async function getCategoryList(): Promise<CategoryResponse[]> {
  const data = await officeFetcher<
    CategoryResponse[] | PageResponse<CategoryResponse>
  >(BASE);
  return normalizeCategoryList(data);
}

export async function getCategory(
  categoryId: number
): Promise<CategoryResponse | null> {
  return officeFetcher<CategoryResponse | null>(`${BASE}/${categoryId}`);
}

export async function createCategory(
  body: CategoryCreateRequest
): Promise<CategoryResponse> {
  return officeFetcher<CategoryResponse>(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function updateCategory(
  categoryId: number,
  body: CategoryUpdateRequest
): Promise<CategoryResponse> {
  return officeFetcher<CategoryResponse>(`${BASE}/${categoryId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function deleteCategory(categoryId: number): Promise<void> {
  await officeFetcher<null>(`${BASE}/${categoryId}`, { method: "DELETE" });
}
