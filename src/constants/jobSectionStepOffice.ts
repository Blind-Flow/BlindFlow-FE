// =============================================================================
// Office Job section step correction — POST /office/steps/{stepId}/…
// (도메인: Section 단위 공정 스텝; JobItem이 아님)
// =============================================================================

import { normalizeJobStatusForOfficeGuard } from "./job";

/** 오피스에서 스텝 보정 API를 허용하는 Job.status (정규화 후 소문자 스네이크) */
export const OFFICE_SECTION_STEP_JOB_STATUSES_ALLOW_MUTATION = [
  "pending",
  "in_progress",
  "remake_in_progress",
] as const;

export type OfficeSectionStepJobMutationBlockReason =
  | "unknown_status"
  | "job_on_hold"
  | "job_status_not_allowed";

export type CanMutateStepsForOfficeResult = {
  allowed: boolean;
  /** `normalizeJobStatusForOfficeGuard` 결과 */
  normalizedStatus: string;
  blockReason: OfficeSectionStepJobMutationBlockReason | null;
};

const ALLOW_MUTATION_SET = new Set<string>(
  OFFICE_SECTION_STEP_JOB_STATUSES_ALLOW_MUTATION
);

/**
 * 스텝 보정(hold/resume/reset-start/rollback-complete)을 클라이언트에서 막을 때 사용.
 * - Job이 hold면 불가 (`JOB409_ON_HOLD`와 정합)
 * - 그 외 `pending` / `in_progress` / `remake_in_progress` 만 허용 (`JOB409_OFFICE_STEP_JOB`와 정합)
 */
export function canMutateStepsForOffice(
  jobStatus: unknown
): CanMutateStepsForOfficeResult {
  const normalizedStatus = normalizeJobStatusForOfficeGuard(jobStatus);
  if (!normalizedStatus) {
    return {
      allowed: false,
      normalizedStatus: "",
      blockReason: "unknown_status",
    };
  }
  if (normalizedStatus === "hold") {
    return {
      allowed: false,
      normalizedStatus,
      blockReason: "job_on_hold",
    };
  }
  const allowed = ALLOW_MUTATION_SET.has(normalizedStatus);
  return {
    allowed,
    normalizedStatus,
    blockReason: allowed ? null : "job_status_not_allowed",
  };
}

/** StepDetailDto.status (서버 대문자). Kiosk `GET /kiosk/steps*` stepStatus 동일. */
export const JOB_SECTION_STEP_STATUS = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  HOLD: "HOLD",
} as const;

export type JobSectionStepStatusValue =
  (typeof JOB_SECTION_STEP_STATUS)[keyof typeof JOB_SECTION_STEP_STATUS];

/** 스텝 낙관적 락·전이·멱등 충돌 (BaseResponse.code) */
export const OFFICE_JOB_SECTION_STEP_ERROR_CODE = {
  OPTIMISTIC_LOCK: "JOBSTEP409_VERSION",
  OFFICE_TX: "JOBSTEP409_OFFICE_TX",
  OFFICE_DUP: "JOBSTEP409_OFFICE_DUP",
} as const;

/** Job 단위로 스텝 보정이 막힐 때 (BaseResponse.code) */
export const OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE = {
  JOB_ON_HOLD: "JOB409_ON_HOLD",
  OFFICE_STEP_JOB: "JOB409_OFFICE_STEP_JOB",
} as const;

export type OfficeJobSectionStepErrorCode =
  (typeof OFFICE_JOB_SECTION_STEP_ERROR_CODE)[keyof typeof OFFICE_JOB_SECTION_STEP_ERROR_CODE];

export type OfficeJobSectionStepJobErrorCode =
  (typeof OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE)[keyof typeof OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE];

/** UI·토스트용 (영문; 필요 시 페이지별로 한글 매핑 추가) */
export const OFFICE_JOB_SECTION_STEP_ERROR_MESSAGE_BY_CODE: Record<string, string> = {
  [OFFICE_JOB_SECTION_STEP_ERROR_CODE.OPTIMISTIC_LOCK]:
    "Step data changed. Refresh and try again.",
  [OFFICE_JOB_SECTION_STEP_ERROR_CODE.OFFICE_TX]: "This step transition is not allowed.",
  [OFFICE_JOB_SECTION_STEP_ERROR_CODE.OFFICE_DUP]: "No change needed (already in that state).",
  [OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE.JOB_ON_HOLD]:
    "The job is on hold; step changes are blocked.",
  [OFFICE_JOB_SECTION_STEP_JOB_ERROR_CODE.OFFICE_STEP_JOB]:
    "Step correction is not allowed for this job status.",
};
