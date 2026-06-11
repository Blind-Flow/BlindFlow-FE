// =============================================================================
// STOMP — native WebSocket broker URL (no SockJS)
// =============================================================================

/** `{API_ORIGIN}/ws` with http→ws / https→wss */
export function buildStompBrokerUrl(apiUrl: string | undefined): string | null {
  if (!apiUrl || apiUrl.trim() === "") return null;
  try {
    const url = new URL(apiUrl.trim());
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = "/ws";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

export function getStompBrokerUrlFromEnv(): string | null {
  return buildStompBrokerUrl(process.env.NEXT_PUBLIC_API_URL);
}
