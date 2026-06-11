import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import { OfficeApiError } from "@/lib/api/office";

const ME_ERROR_MESSAGES: Record<string, string> = {
  AUTH400: "Full name cannot be empty.",
  INVALID_FULL_NAME: "Full name cannot be empty.",
  AUTH401: "Current password is incorrect.",
  AUTH403: "You do not have access to this page.",
  ME_ACCESS_DENIED: "You do not have access to this page.",
  ACCOUNT_DISABLED: "This account has been disabled.",
  COMMON402: "Please check the form and try again.",
};

export function formatMeError(error: unknown, fallback: string): string {
  if (error instanceof OfficeApiError || error instanceof ClientPortalApiError) {
    const mapped = ME_ERROR_MESSAGES[error.code];
    if (mapped) return mapped;
    if (error.message?.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function meFieldErrors(error: unknown): Record<string, string> | null {
  if (error instanceof OfficeApiError && error.fieldErrors) {
    return error.fieldErrors;
  }
  if (error instanceof ClientPortalApiError && error.fieldErrors) {
    return error.fieldErrors;
  }
  return null;
}
