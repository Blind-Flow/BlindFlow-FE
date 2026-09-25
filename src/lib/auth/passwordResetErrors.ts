import { PublicAuthApiError } from "@/lib/api/publicAuth";

const RESET_PASSWORD_ERROR_MESSAGES: Record<string, string> = {
  AUTH423: "The code is invalid or has expired.",
  AUTH426: "Too many incorrect attempts. Please request a new code.",
  AUTH422: "Worker accounts cannot reset passwords through this portal.",
  AUTH405: "Your account has been deactivated. Contact an administrator.",
  AUTH425: "Your company's account is disabled. Please contact World Blinds.",
  AUTH500: "Could not send the verification email. Please try again later.",
  COMMON402: "Please check the form and try again.",
};

export function formatPasswordResetError(error: unknown, fallback: string): string {
  if (error instanceof PublicAuthApiError) {
    const mapped = RESET_PASSWORD_ERROR_MESSAGES[error.code];
    if (mapped) return mapped;
    if (error.message?.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function passwordResetFieldErrors(
  error: unknown
): Record<string, string> | null {
  if (error instanceof PublicAuthApiError && error.fieldErrors) {
    return error.fieldErrors;
  }
  return null;
}

/** AUTH426: the code was invalidated after 5 wrong attempts — the user must request a new code. */
export function isOtpAttemptsExceeded(error: unknown): boolean {
  return error instanceof PublicAuthApiError && error.code === "AUTH426";
}

/** AUTH423 is shown on the code field; other codes use the general error banner. */
export function passwordResetCodeFieldError(
  error: unknown
): string | null {
  if (error instanceof PublicAuthApiError && error.code === "AUTH423") {
    return RESET_PASSWORD_ERROR_MESSAGES.AUTH423;
  }
  return null;
}
