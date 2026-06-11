// =============================================================================
// Office auth session snapshot for WS / notifications (client-only)
// =============================================================================

import { getOfficeUserIdFromToken } from "@/lib/auth/jwtPayload";
import { getAccessToken } from "@/lib/auth/tokens";

/** Stable key when logged in; empty string when not. */
export function getOfficeAuthSessionKey(): string {
  const token = getAccessToken();
  const userId = getOfficeUserIdFromToken();
  if (!token || userId == null) return "";
  return String(userId);
}

export function subscribeOfficeAuthSession(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  const handler = () => onStoreChange();
  window.addEventListener("focus", handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener("focus", handler);
    window.removeEventListener("storage", handler);
  };
}
