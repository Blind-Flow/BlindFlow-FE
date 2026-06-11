// =============================================================================
// Office STOMP session — /topic/office/users/{userId}
// =============================================================================

import { Client, type IMessage } from "@stomp/stompjs";

import { getAccessToken, getRefreshToken } from "@/lib/auth/tokens";
import { tryRefreshSession } from "@/lib/auth/refreshSession";

export type StompConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected";

export type OfficeStompSessionOptions = {
  brokerURL: string;
  userId: number;
  onMessage: (message: IMessage) => void;
  onStateChange?: (state: StompConnectionState) => void;
};

/** Stop connect/reconnect when there is nothing to authenticate with */
function abortOfficeStompConnect(
  client: Client,
  onStateChange?: (state: StompConnectionState) => void
): void {
  onStateChange?.("idle");
  client.reconnectDelay = 0;
  if (client.active) {
    void client.deactivate();
  }
}

/**
 * Prefer existing access token. Refresh only when access is missing but refresh exists.
 * (Calling tryRefreshSession on every connect clears tokens on refresh failure.)
 */
async function resolveOfficeAccessToken(): Promise<string | null> {
  let token = getAccessToken();
  if (token) return token;
  if (!getRefreshToken()) return null;
  try {
    await tryRefreshSession();
    token = getAccessToken();
    return token;
  } catch {
    return getAccessToken();
  }
}

export function createOfficeStompClient(
  options: OfficeStompSessionOptions
): Client {
  const { brokerURL, userId, onMessage, onStateChange } = options;
  const destination = `/topic/office/users/${userId}`;

  const client = new Client({
    brokerURL,
    reconnectDelay: 1000,
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    beforeConnect: async () => {
      onStateChange?.("connecting");
      const token = await resolveOfficeAccessToken();
      if (!token) {
        abortOfficeStompConnect(client, onStateChange);
        return;
      }
      client.reconnectDelay = 1000;
      client.connectHeaders = {
        Authorization: `Bearer ${token}`,
      };
    },
    onConnect: () => {
      client.subscribe(destination, onMessage);
      onStateChange?.("connected");
      if (process.env.NODE_ENV === "development") {
        console.info("[office-ws] connected", destination);
      }
    },
    onDisconnect: () => {
      onStateChange?.("disconnected");
    },
    onStompError: (frame) => {
      if (process.env.NODE_ENV === "development") {
        console.warn("[office-ws] STOMP error", frame.headers.message, frame.body);
      }
      onStateChange?.("disconnected");
    },
    onWebSocketClose: () => {
      onStateChange?.("disconnected");
    },
    onWebSocketError: () => {
      onStateChange?.("disconnected");
    },
  });

  return client;
}

export function activateStompClient(client: Client | null): void {
  if (!client) return;
  if (!client.active) {
    client.activate();
  }
}

export function deactivateStompClient(client: Client | null): void {
  if (!client) return;
  if (client.active) {
    client.deactivate();
  }
}
