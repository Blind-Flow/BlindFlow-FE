// =============================================================================
// 대화방 API 에러 문구 — Client·Office 공통
// =============================================================================

import { ClientPortalApiError } from "@/lib/api/clientFetcher";
import { OfficeApiError } from "@/lib/api/office";

const CONVERSATION_ERROR_MESSAGES: Record<string, string> = {
  CONVERSATION403_CLIENT:
    "Your account is not linked to a company yet. Please contact World Blinds.",
};

export function formatConversationError(error: unknown, fallback: string): string {
  if (error instanceof ClientPortalApiError || error instanceof OfficeApiError) {
    const mapped = CONVERSATION_ERROR_MESSAGES[error.code];
    if (mapped) return mapped;
    // @Valid 실패(빈 메시지, 2000자 초과)는 필드 메시지를 그대로 보여줌
    const contentError = error.fieldErrors?.content;
    if (contentError) return contentError;
    if (error.message?.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}
