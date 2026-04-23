// =============================================================================
// Office 키오스크 기기 DTO (/office/kiosk-devices)
// =============================================================================

/** POST /office/kiosk-devices */
export interface KioskDeviceCreateRequest {
  deviceCode: string;
  workstationId: number;
}

/**
 * PATCH /office/kiosk-devices/{kioskDeviceId}
 * deviceCode / workstationId 중 최소 하나는 의미 있게 보내야 함(백엔드 @AssertTrue).
 */
export interface KioskDeviceUpdateRequest {
  deviceCode?: string;
  workstationId?: number;
}

/**
 * GET 목록, PATCH 수정·비활성화·활성화 응답 — rawDeviceToken 없음.
 */
export interface KioskDeviceSummary {
  kioskDeviceId: number;
  deviceCode: string;
  workstationId: number;
  workstationName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * POST 등록, POST rotate-token 응답 — 평문 토큰은 이 형태에만 포함.
 */
export interface KioskDeviceWithRawToken {
  kioskDeviceId: number;
  deviceCode: string;
  workstationId: number;
  workstationName: string;
  isActive: boolean;
  rawDeviceToken: string;
}
