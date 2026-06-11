// =============================================================================
// Kiosk STOMP session — /topic/workstations/{workstationId}
// =============================================================================

import { Client, type IMessage } from "@stomp/stompjs";

import {
  getKioskDeviceCode,
  getKioskRawToken,
} from "@/lib/kiosk/kioskCredentials";

export type StompConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected";

export type KioskStompSessionOptions = {
  brokerURL: string;
  workstationId: number;
  onMessage: (message: IMessage) => void;
  onStateChange?: (state: StompConnectionState) => void;
};

export function createKioskStompClient(
  options: KioskStompSessionOptions
): Client {
  const { brokerURL, workstationId, onMessage, onStateChange } = options;
  const destination = `/topic/workstations/${workstationId}`;

  const client = new Client({
    brokerURL,
    reconnectDelay: 1000,
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    beforeConnect: () => {
      onStateChange?.("connecting");
      const deviceCode = getKioskDeviceCode();
      const token = getKioskRawToken();
      if (!deviceCode || !token) {
        throw new Error("Kiosk WS: credentials missing");
      }
      client.connectHeaders = {
        Authorization: `Bearer ${token}`,
        "X-Kiosk-Device-Code": deviceCode,
      };
    },
    onConnect: () => {
      client.subscribe(destination, onMessage);
      onStateChange?.("connected");
      if (process.env.NODE_ENV === "development") {
        console.info("[kiosk-ws] connected", destination);
      }
    },
    onDisconnect: () => {
      onStateChange?.("disconnected");
    },
    onStompError: (frame) => {
      if (process.env.NODE_ENV === "development") {
        console.warn("[kiosk-ws] STOMP error", frame.headers.message, frame.body);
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
