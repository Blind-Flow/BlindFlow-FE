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
  "출고·취소된 주문은 remarks·orderNo만 수정할 수 있습니다.";

export type OfficeJobListSortPresetId =
  | "queue_default"
  | "created_at_desc"
  | "created_at_asc"
  | "updated_at_desc";

export interface OfficeJobListSortPreset {
  id: OfficeJobListSortPresetId;
  label: string;
  /** 생략 시 BE scope별 기본 정렬 (active: priority→createdAt ASC, archive: updatedAt DESC) */
  sortBy?: OfficeJobListSortBy;
  sortDir?: "ASC" | "DESC";
}

/** Active jobs list — UI dropdown 권장 preset */
export const OFFICE_JOB_LIST_SORT_PRESETS_ACTIVE: readonly OfficeJobListSortPreset[] =
  [
    { id: "queue_default", label: "Queue (default)" },
    {
      id: "created_at_desc",
      label: "Newest registered",
      sortBy: "createdAt",
      sortDir: "DESC",
    },
    {
      id: "created_at_asc",
      label: "Oldest registered",
      sortBy: "createdAt",
      sortDir: "ASC",
    },
  ] as const;

/** Archive jobs list — 기본 updatedAt DESC */
export const OFFICE_JOB_LIST_SORT_PRESET_ARCHIVE_DEFAULT: OfficeJobListSortPreset =
  {
    id: "updated_at_desc",
    label: "Recently updated",
    sortBy: "updatedAt",
    sortDir: "DESC",
  };

/** Archive jobs list — UI dropdown sort presets */
export const OFFICE_JOB_LIST_SORT_PRESETS_ARCHIVE: readonly OfficeJobListSortPreset[] =
  [
    OFFICE_JOB_LIST_SORT_PRESET_ARCHIVE_DEFAULT,
    {
      id: "created_at_desc",
      label: "Newest registered",
      sortBy: "createdAt",
      sortDir: "DESC",
    },
    {
      id: "created_at_asc",
      label: "Oldest registered",
      sortBy: "createdAt",
      sortDir: "ASC",
    },
  ] as const;

export function officeJobListSortParamsFromPreset(
  preset: OfficeJobListSortPreset
): Pick<OfficeJobListRequest, "sortBy" | "sortDir"> {
  if (preset.sortBy == null) {
    return {};
  }
  return {
    sortBy: preset.sortBy,
    ...(preset.sortDir != null ? { sortDir: preset.sortDir } : {}),
  };
}
