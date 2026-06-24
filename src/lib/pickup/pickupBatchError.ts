import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import { OfficeApiError } from "@/lib/api/office";
import {
  PICKUP_BATCH_CREATE_ITEM_CODES,
  PICKUP_BATCH_MAX_ITEMS,
  PICKUP_BATCH_RESPONSE_CODES,
  PICKUP_BATCH_REVIEW_ITEM_CODES,
} from "@/constants/pickupBatch";
import type {
  ClientPickupBatchCreateFailureItem,
  ClientPickupBatchCreateFailureResult,
  ClientPickupBatchCreateItem,
} from "@/types/clientPickupRequest";
import type {
  OfficePickupBatchReviewFailureItem,
  OfficePickupBatchReviewFailureResult,
  OfficePickupBatchReviewItem,
} from "@/types/officePickupRequest";

export { PICKUP_BATCH_MAX_ITEMS };

/** Client batch 요청 전 jobId 중복 제거 (입력 순서 유지) */
export function dedupeClientPickupBatchItems(
  jobIds: readonly number[]
): ClientPickupBatchCreateItem[] {
  const seen = new Set<number>();
  const items: ClientPickupBatchCreateItem[] = [];
  for (const jobId of jobIds) {
    if (!Number.isFinite(jobId) || seen.has(jobId)) continue;
    seen.add(jobId);
    items.push({ jobId });
  }
  return items;
}

/** Office review-batch 요청 전 requestId 중복 제거 (입력 순서 유지) */
export function dedupeOfficePickupBatchReviewItems(
  items: readonly OfficePickupBatchReviewItem[]
): OfficePickupBatchReviewItem[] {
  const seen = new Set<number>();
  const out: OfficePickupBatchReviewItem[] = [];
  for (const item of items) {
    if (!Number.isFinite(item.requestId) || seen.has(item.requestId)) continue;
    seen.add(item.requestId);
    out.push(item);
  }
  return out;
}

export function isPickupBatchCreateConflict(error: unknown): boolean {
  if (error instanceof ClientPortalApiError) {
    return error.code === PICKUP_BATCH_RESPONSE_CODES.BATCH_CREATE;
  }
  if (error instanceof OfficeApiError) {
    return error.code === PICKUP_BATCH_RESPONSE_CODES.BATCH_CREATE;
  }
  return false;
}

export function isPickupBatchReviewConflict(error: unknown): boolean {
  return (
    error instanceof OfficeApiError &&
    error.code === PICKUP_BATCH_RESPONSE_CODES.BATCH_REVIEW
  );
}

function parseFailedItems<T extends { code: string }>(
  value: unknown,
  key: "jobId" | "requestId"
): T[] | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const failed = (value as Record<string, unknown>).failed;
  if (!Array.isArray(failed)) return null;

  const out: T[] = [];
  for (const row of failed) {
    if (row == null || typeof row !== "object" || Array.isArray(row)) {
      return null;
    }
    const rec = row as Record<string, unknown>;
    const id = rec[key];
    const code = rec.code;
    if (typeof id !== "number" || typeof code !== "string") {
      return null;
    }
    out.push({ [key]: id, code } as T);
  }
  return out;
}

export function parseClientPickupBatchCreateFailures(
  result: unknown
): ClientPickupBatchCreateFailureItem[] {
  const parsed = parseFailedItems<ClientPickupBatchCreateFailureItem>(
    result,
    "jobId"
  );
  return parsed ?? [];
}

export function parseOfficePickupBatchReviewFailures(
  result: unknown
): OfficePickupBatchReviewFailureItem[] {
  const parsed = parseFailedItems<OfficePickupBatchReviewFailureItem>(
    result,
    "requestId"
  );
  return parsed ?? [];
}

export function parseClientPickupBatchCreateFailureResult(
  result: unknown
): ClientPickupBatchCreateFailureResult | null {
  const failed = parseClientPickupBatchCreateFailures(result);
  if (failed.length === 0) return null;
  return { failed };
}

export function parseOfficePickupBatchReviewFailureResult(
  result: unknown
): OfficePickupBatchReviewFailureResult | null {
  const failed = parseOfficePickupBatchReviewFailures(result);
  if (failed.length === 0) return null;
  return { failed };
}

const CREATE_ITEM_MESSAGES: Record<string, string> = {
  [PICKUP_BATCH_CREATE_ITEM_CODES.BATCH_DUPLICATE_JOB]:
    "Duplicate job in request.",
  [PICKUP_BATCH_CREATE_ITEM_CODES.JOB_NOT_FOUND]: "Job not found.",
  [PICKUP_BATCH_CREATE_ITEM_CODES.FORBIDDEN]:
    "You don't have permission for this job.",
  [PICKUP_BATCH_CREATE_ITEM_CODES.JOB_CANCELLED]: "Job is cancelled.",
  [PICKUP_BATCH_CREATE_ITEM_CODES.JOB_NOT_INVOICED]:
    "Job is not in invoiced status.",
  [PICKUP_BATCH_CREATE_ITEM_CODES.DUPLICATE]:
    "A pickup schedule proposal already exists for this job.",
};

const REVIEW_ITEM_MESSAGES: Record<string, string> = {
  [PICKUP_BATCH_REVIEW_ITEM_CODES.BATCH_DUPLICATE_REQUEST]:
    "Duplicate request in request.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.REQUEST_NOT_FOUND]:
    "Pickup request not found.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.SCHEDULE_VERSION]:
    "Schedule was updated elsewhere. Refresh the list and try again.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.SCHEDULE_STATE]:
    "This request is no longer in proposed status.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.JOB_NOT_FOUND]: "Job not found.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.JOB_CANCELLED]: "Job is cancelled.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.JOB_TRANSITION]:
    "Job is not in invoiced status.",
  [PICKUP_BATCH_REVIEW_ITEM_CODES.JOB_PICKUP_TYPE]:
    "Pickup type is not set on this job.",
};

/** item별 code → 사용자 메시지 (테스트 중 BE code 보정 가능) */
export function formatPickupBatchCreateItemError(code: string): string {
  return CREATE_ITEM_MESSAGES[code] ?? "This job could not be processed.";
}

export function formatPickupBatchReviewItemError(code: string): string {
  return REVIEW_ITEM_MESSAGES[code] ?? "This request could not be processed.";
}

/** 선택 건수가 batch 상한 이상인지 (UI 사전 검증) */
export function isPickupBatchSelectionOverLimit(count: number): boolean {
  return count > PICKUP_BATCH_MAX_ITEMS;
}

/** 추가 선택 불가 (이미 상한에 도달) */
export function isPickupBatchSelectionAtLimit(count: number): boolean {
  return count >= PICKUP_BATCH_MAX_ITEMS;
}
