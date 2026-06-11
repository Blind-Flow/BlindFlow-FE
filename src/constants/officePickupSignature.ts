/**
 * 픽업 인계 서명·큐 API — FE 분기용 응답 `code` (백엔드와 동기화).
 */
export const OFFICE_PICKUP_SIGNATURE_ERROR_CODES = {
  /** 픽업 라운드 낙관적 락 충돌 */
  VERSION: "PICKUP409_VERSION",
  /** 인계 서명 단계·상태 조합 불가 */
  SIGN: "PICKUP409_SIGN",
  /** Job 상태상 픽업 작업 불가 */
  JOB: "PICKUP409_JOB",
  /** 일정 쪽 버전 충돌(큐·연동 화면에서 동시 편집 시) */
  SCHEDULE_VERSION: "PICKUP409_SCHEDULE_VERSION",
  /** 첨부(업로드 객체) 없음 */
  ATTACHMENT_NOT_UPLOADED: "JOB400_ATTACHMENT_NOT_UPLOADED",
  /** S3 미구성·저장소 사용 불가 */
  STORAGE_UNAVAILABLE: "STORAGE503",
  /** 저장소 호출 실패 등 */
  STORAGE_BAD_GATEWAY: "STORAGE502",
} as const;

export type OfficePickupSignatureErrorCode =
  (typeof OFFICE_PICKUP_SIGNATURE_ERROR_CODES)[keyof typeof OFFICE_PICKUP_SIGNATURE_ERROR_CODES];
