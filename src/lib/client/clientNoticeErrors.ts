import { ClientPortalApiError } from "@/lib/api/clientFetcher";

const CLIENT_NOTICE_ERROR_MESSAGES: Record<string, string> = {
  NOTICE404: "Notice not found or has been removed.",
};

export function formatClientNoticeError(
  error: unknown,
  fallback: string
): string {
  if (error instanceof ClientPortalApiError) {
    const mapped = CLIENT_NOTICE_ERROR_MESSAGES[error.code];
    if (mapped) return mapped;
    if (error.message?.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
