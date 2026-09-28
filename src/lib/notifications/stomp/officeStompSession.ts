// =============================================================================
// Office STOMP session — /topic/office/users/{userId}
// =============================================================================

import { Client, ReconnectionTimeMode, type IMessage } from "@stomp/stompjs";

import { isJwtExpiringSoon } from "@/lib/auth/jwtPayload";
import { getAccessToken, getRefreshToken } from "@/lib/auth/tokens";
import { refreshSessionSingleFlight } from "@/lib/auth/refreshSession";

/** 만료 직전 토큰으로 CONNECT했다가 거절당하지 않도록 여유를 둠 */
const ACCESS_TOKEN_REFRESH_SKEW_MS = 30_000;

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
 * 유효한 access token은 그대로 사용하고, 없거나 만료(임박)면 refresh 후 새 토큰을 반환.
 * 만료 토큰을 그대로 CONNECT하면 서버가 거절 → 재연결 → 같은 토큰으로 무한 반복되므로 반드시 갱신.
 * - refresh 거절(만료 등): tokens가 비워져 null → 재연결 중단
 * - 네트워크 오류: tokens 유지 → 기존 토큰으로 시도하고 backoff로 재시도
 */
async function resolveOfficeAccessToken(): Promise<string | null> {
  const token = getAccessToken();
  if (token && !isJwtExpiringSoon(token, ACCESS_TOKEN_REFRESH_SKEW_MS)) {
    return token;
  }
  if (!getRefreshToken()) return null;
  try {
    await refreshSessionSingleFlight();
  } catch {
    // 실패 사유별 처리는 위 주석 참고 — tokens 상태로 판단
  }
  return getAccessToken();
}

export function createOfficeStompClient(
  options: OfficeStompSessionOptions
): Client {
  const { brokerURL, userId, onMessage, onStateChange } = options;
  const destination = `/topic/office/users/${userId}`;

  const client = new Client({
    brokerURL,
    reconnectDelay: 1000,
    // 서버가 계속 거절하는 경우를 대비해 1s → 2s → … → 30s로 늘림 (연결 성공 시 1s로 리셋)
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: 30_000,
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
