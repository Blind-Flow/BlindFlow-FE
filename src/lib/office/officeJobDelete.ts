import { normalizeOfficeJobStatus } from "@/constants/job";
import { OfficeApiError } from "@/lib/api/office";
import {
  OFFICE_JOB_NAV_FROM_ARCHIVE,
  type OfficeJobNavFrom,
} from "@/lib/office/officeJobBackHref";

export const JOB409_DELETE_STATE = "JOB409_DELETE_STATE";
export const JOB409_DELETE_PICKUP = "JOB409_DELETE_PICKUP";

export const JOB409_DELETE_STATE_MESSAGE =
  "진행 중인 주문은 목록에서 숨길 수 없습니다";
export const JOB409_DELETE_PICKUP_MESSAGE = "픽업 인계가 진행 중입니다";

const DELETE_ERROR_MESSAGE_BY_CODE: Record<string, string> = {
  [JOB409_DELETE_STATE]: JOB409_DELETE_STATE_MESSAGE,
  [JOB409_DELETE_PICKUP]: JOB409_DELETE_PICKUP_MESSAGE,
  JOB409_LOCK:
    "다른 사용자가 변경했습니다. 새로고침 후 다시 시도해 주세요.",
};

export function isOfficeJobHidden(job: {
  deletedAt?: string | null;
}): boolean {
  return Boolean(job.deletedAt?.trim());
}

/** Active: pending만 / Archive: shipped·cancelled만 */
export function canShowOfficeJobDeleteButton(
  status: string,
  navFrom?: OfficeJobNavFrom
): boolean {
  const normalized = normalizeOfficeJobStatus(status);
  if (!normalized) return false;
  if (navFrom === OFFICE_JOB_NAV_FROM_ARCHIVE) {
    return normalized === "shipped" || normalized === "cancelled";
  }
  return normalized === "pending";
}

export function appendJobDeletedListQuery(href: string): string {
  return href.includes("?") ? `${href}&jobDeleted=1` : `${href}?jobDeleted=1`;
}

export function resolveJobDeleteErrorMessage(
  err: unknown,
  fallback: string
): string {
  if (err instanceof OfficeApiError) {
    const mapped = DELETE_ERROR_MESSAGE_BY_CODE[err.code];
    if (mapped) return mapped;
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
