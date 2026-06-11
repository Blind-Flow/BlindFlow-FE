import { OFFICE_PICKUP_SIGNATURE_ERROR_CODES } from "@/constants/officePickupSignature";
import { OfficeApiError, isOfficeForbiddenError } from "@/lib/api/office";

/** 버전 충돌(낙관적 락) — 재조회·재시도 UX 전용 */
export function isOfficePickupSignatureVersionConflictError(
  error: unknown
): boolean {
  return (
    error instanceof OfficeApiError &&
    error.code === OFFICE_PICKUP_SIGNATURE_ERROR_CODES.VERSION
  );
}

/** 인계 서명·프리사인·큐 API 오류 → 사용자용 메시지 */
export function formatOfficePickupSignatureError(error: unknown): string {
  if (error instanceof OfficeApiError) {
    if (isOfficeForbiddenError(error)) {
      return "You don’t have permission for this action.";
    }
    switch (error.code) {
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.VERSION:
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.SCHEDULE_VERSION:
        return "Pickup information was updated elsewhere. Refresh and try again.";
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.SIGN:
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.JOB:
        return error.message?.trim()
          ? error.message
          : "This action isn’t allowed for the current pickup or job state.";
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.ATTACHMENT_NOT_UPLOADED:
        return "Signature images must be uploaded before confirming handoff.";
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.STORAGE_UNAVAILABLE:
        return "File storage isn’t available right now. Try again later or contact support.";
      case OFFICE_PICKUP_SIGNATURE_ERROR_CODES.STORAGE_BAD_GATEWAY:
        return "File storage failed temporarily. Try again in a moment.";
      default:
        if (error.httpStatus === 409) {
          return error.message?.trim()
            ? error.message
            : "Conflict — data may have changed. Refresh and retry.";
        }
        if (error.httpStatus === 503) {
          return error.message?.trim()
            ? error.message
            : "Service temporarily unavailable. Try again later.";
        }
        return error.message?.trim() ? error.message : "Request failed.";
    }
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Something went wrong.";
}
