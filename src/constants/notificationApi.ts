// =============================================================================
// Notifications REST — query defaults and error codes
// =============================================================================

/** BE NotificationInboxQueryService.MAX_PAGE_SIZE */
export const NOTIFICATION_MAX_PAGE_SIZE = 100;

export const NOTIFICATION_DEFAULT_PAGE = 0;
export const NOTIFICATION_DEFAULT_SIZE = 20;

/** Badge: unreadOnly=true&page=0&size=1 → totalElements */
export const NOTIFICATION_BADGE_PAGE_SIZE = 1;

export const NOTIFICATION_ERROR_CODES = {
  NOT_FOUND: "NOTIF404",
  /** Swagger only — not used by BE today */
  FORBIDDEN: "NOTIF403",
} as const;
