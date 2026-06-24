import type {
  OfficeJobListRequest,
  OfficeJobListSortBy,
  OfficeJobListScope,
} from "@/types/job";

// =============================================================================
// GET /office/jobs — scope · 정렬 preset · terminal job PATCH
// =============================================================================

export const OFFICE_JOB_LIST_SCOPE = {
  ACTIVE: "active",
  ARCHIVE: "archive",
} as const satisfies Record<string, OfficeJobListScope>;

/** shipped/cancelled Job — remarks·orderNo만 PATCH 허용 시 서버 code */
export const JOB409_TERMINAL = "JOB409_TERMINAL";

export const JOB409_TERMINAL_MESSAGE =
  "Shipped and cancelled orders allow editing remarks and order number only.";

export type OfficeJobListSortPresetId =
  | "created_at_asc"
  | "updated_at_desc";

export interface OfficeJobListSortPreset {
  id: OfficeJobListSortPresetId;
  label: string;
  sortBy: OfficeJobListSortBy;
  sortDir: "ASC" | "DESC";
}

/** Active jobs list — 고정 정렬 (UI 드롭다운 없음) */
export const OFFICE_JOB_LIST_ACTIVE_DEFAULT_SORT = {
  sortBy: "createdAt",
  sortDir: "ASC",
} as const satisfies Pick<OfficeJobListRequest, "sortBy" | "sortDir">;

/** Archive jobs list — 기본 createdAt ASC */
export const OFFICE_JOB_LIST_SORT_PRESET_ARCHIVE_DEFAULT: OfficeJobListSortPreset =
  {
    id: "created_at_asc",
    label: "Oldest registered",
    sortBy: "createdAt",
    sortDir: "ASC",
  };

/** Archive jobs list — UI dropdown sort presets */
export const OFFICE_JOB_LIST_SORT_PRESETS_ARCHIVE: readonly OfficeJobListSortPreset[] =
  [
    OFFICE_JOB_LIST_SORT_PRESET_ARCHIVE_DEFAULT,
    {
      id: "updated_at_desc",
      label: "Recently updated",
      sortBy: "updatedAt",
      sortDir: "DESC",
    },
  ] as const;

export function officeJobListSortParamsFromPreset(
  preset: OfficeJobListSortPreset
): Pick<OfficeJobListRequest, "sortBy" | "sortDir"> {
  return {
    sortBy: preset.sortBy,
    sortDir: preset.sortDir,
  };
}

/** Job 생성 — 수동 jobNo 관련 서버 code */
export const JOB_NO_ERROR_CODES = [
  "JOB400_JOB_NO_FORMAT",
  "JOB400_JOB_NO_MONTH",
  "JOB400_JOB_NO_CATEGORY",
  "JOB409_JOB_NO_DUP",
  "JOB400_JOB_NO_SEQ_EXHAUSTED",
] as const;

export type JobNoErrorCode = (typeof JOB_NO_ERROR_CODES)[number];

const JOB_NO_ERROR_MESSAGE_BY_CODE: Record<JobNoErrorCode, string> = {
  JOB400_JOB_NO_FORMAT: "Job number format is invalid.",
  JOB400_JOB_NO_MONTH:
    "Job number month must match the current month (Australia/Sydney).",
  JOB400_JOB_NO_CATEGORY: "Job number must match the selected category.",
  JOB409_JOB_NO_DUP:
    "This job number is already in use. Enter a different number or clear the field for auto-assign.",
  JOB400_JOB_NO_SEQ_EXHAUSTED:
    "Monthly sequence limit (999) reached for this category.",
};

export function resolveJobNoErrorMessage(code: string): string | null {
  if (!(JOB_NO_ERROR_CODES as readonly string[]).includes(code)) {
    return null;
  }
  return JOB_NO_ERROR_MESSAGE_BY_CODE[code as JobNoErrorCode];
}

export function isJobNoErrorCode(code: string): code is JobNoErrorCode {
  return (JOB_NO_ERROR_CODES as readonly string[]).includes(code);
}
