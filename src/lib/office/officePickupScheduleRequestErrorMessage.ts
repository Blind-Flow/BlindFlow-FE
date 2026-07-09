import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";
import { CLIENT_PICKUP_REQUEST_ERROR_CODES } from "@/constants/clientPickupRequest";

/** 낙관적 잠금·동시 수정(409 등) — 재조회·피드백 트리거용 */
export function isOfficePickupScheduleOptimisticLockError(
  error: unknown
): boolean {
  if (!(error instanceof OfficeApiError)) return false;
  if (error.httpStatus === 409) return true;
  if (error.code === CLIENT_PICKUP_REQUEST_ERROR_CODES.SCHEDULE_VERSION) {
    return true;
  }
  return false;
}

/** 오피스 픽업 일정 요청 API 오류 → 사용자용 메시지 */
export function formatOfficePickupScheduleApiError(error: unknown): string {
  if (error instanceof OfficeApiError) {
    if (isOfficeForbiddenError(error)) {
      return "This action requires a master office account.";
    }
    switch (error.code) {
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.DUPLICATE:
        return "A conflicting pickup schedule request already exists for this job.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.JOB_STATE:
        return "This action isn’t allowed for the job’s current state.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.SCHEDULE_STATE:
        return "This request can’t be changed in its current status.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.SCHEDULE_VERSION:
        return "This record was updated elsewhere. Refresh the list and try again.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.FORBIDDEN:
        return "You don’t have permission for this action.";
      case CLIENT_PICKUP_REQUEST_ERROR_CODES.JOB_NOT_FOUND:
        return "Job not found.";
      default:
        if (error.httpStatus === 409) {
          return error.message?.trim()
            ? error.message
            : "Conflict — data may have changed. Refresh and retry.";
        }
        return error.message?.trim() ? error.message : "Request failed.";
    }
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Something went wrong.";
}
