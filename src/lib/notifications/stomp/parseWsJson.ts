// =============================================================================
// STOMP — parse message body JSON
// =============================================================================

export function parseWsJsonBody(body: string): unknown {
  if (!body || body.trim() === "") return null;
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}
