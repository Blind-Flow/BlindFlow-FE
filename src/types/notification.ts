// =============================================================================
// Notifications — REST inbox + WS payloads (Office / Kiosk / Client shape shared)
// =============================================================================

import type { OffsetPageResponse } from "@/types/api";
import type { NotificationCategory } from "@/constants/notificationCategory";
import type {
  StepProgressAction,
  WorkstationControlEventType,
} from "@/constants/workstationControlEventType";

/** BE NotificationPayload — null fields omitted in JSON */
export interface NotificationPayload {
  jobId?: number;
  jobNo?: string;
  issueId?: number;
  pickupRequestId?: number;
  stepId?: number;
  stepName?: string;
  fromStatus?: string;
  toStatus?: string;
  /** CONVERSATION_CLIENT_MESSAGE (#354) — 위젯에서 그 Client 방 열기 */
  clientId?: number;
  clientName?: string;
}

export interface NotificationListItemResponse {
  notificationId: number;
  category: NotificationCategory;
  title: string;
  body: string;
  payload: NotificationPayload | null;
  jobId: number | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export type NotificationsPageResponse =
  OffsetPageResponse<NotificationListItemResponse>;

/** GET /office|kiosk|client/notifications — query (no category filter) */
export interface GetNotificationsParams {
  unreadOnly?: boolean;
  page?: number;
  size?: number;
}

export interface NotificationReadAllResult {
  updatedCount: number;
}

/** Office WS — /topic/office/users/{userId} */
export interface OfficeNotificationEvent {
  category: NotificationCategory;
  occurredAt: string;
  title: string;
  body: string;
  payload: NotificationPayload | null;
}

/** Kiosk WS — /topic/workstations/{workstationId} (no category field) */
export interface WorkstationControlEvent {
  eventType: WorkstationControlEventType;
  occurredAt: string;
  jobId?: number;
  jobNo?: string;
  fromStatus?: string;
  toStatus?: string;
  stepId?: number;
  stepName?: string;
  workstationId?: number;
  previousWorkstationId?: number;
  issueId?: number;
  /** STEP_PROGRESS_CHANGED ITEM_DONE / ITEM_UNDONE only */
  itemId?: number | null;
  /** STEP_PROGRESS_CHANGED only */
  action?: StepProgressAction;
  /** STEP_PROGRESS_CHANGED / CUTTING_PLAN_UPDATED */
  sectionId?: number;
  /** STEP_PROGRESS_CHANGED — step status after the action (raw BE value, e.g. IN_PROGRESS) */
  stepStatus?: string;
  /** STEP_PROGRESS_CHANGED — step @Version after the action */
  version?: number;
  /** STEP_PROGRESS_CHANGED — sender kiosk (X-Kiosk-Device-Code); own events are ignored */
  originDeviceCode?: string;
  /** CUTTING_PLAN_UPDATED — COMPLETED | FAILED */
  planStatus?: string;
  /** CUTTING_PLAN_UPDATED */
  planUpdatedAt?: string;
}
