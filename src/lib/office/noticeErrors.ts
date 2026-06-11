import { OfficeApiError } from "@/lib/api/office";
import { NOTICE_ERROR_CODE } from "@/constants/officeNotice";

const NOTICE_ERROR_MESSAGES: Record<string, string> = {
  [NOTICE_ERROR_CODE.NOT_FOUND]: "Notice not found or has been removed.",
  [NOTICE_ERROR_CODE.FORBIDDEN]: "You do not have access to this notice.",
  COMMON402: "Please check the form and try again.",
};

export function formatOfficeNoticeError(
  error: unknown,
  fallback: string
): string {
  if (error instanceof OfficeApiError) {
    const mapped = NOTICE_ERROR_MESSAGES[error.code];
    if (mapped) return mapped;
    if (error.message?.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function officeNoticeFieldErrors(
  error: unknown
): Record<string, string> | null {
  if (error instanceof OfficeApiError && error.fieldErrors) {
    return error.fieldErrors;
  }
  return null;
}
