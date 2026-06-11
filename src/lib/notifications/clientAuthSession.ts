// =============================================================================
// Client auth session snapshot for notifications (client-only, no WS)
// =============================================================================

import { getClientAccessToken } from "@/lib/auth/clientTokens";

/** Stable key when logged in; empty string when not. */
export function getClientAuthSessionKey(): string {
  const token = getClientAccessToken();
  if (!token) return "";
  return "client";
}

export function subscribeClientAuthSession(onStoreChange: () => void): () => void {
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
