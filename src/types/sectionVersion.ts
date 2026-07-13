import type { FieldSchemaItem } from "@/types/job";
import type { SectionVersionDiffResponse } from "@/types/kioskSteps";

/** GET .../sections/{sectionId}/versions — one row in the dropdown */
export interface SectionVersionListItem {
  sectionVersionId: number;
  versionNumber: number;
  /** LocalDateTime, Australia/Sydney wall-clock, no offset */
  createdAt: string;
  isCurrent: boolean;
}

export interface SectionVersionListResponse {
  sectionId: number;
  versions: SectionVersionListItem[];
}

/** Lean item in a version snapshot (no hasOpenIssue / createdAt / updatedAt). */
export interface SectionVersionSnapshotItem {
  itemId: number;
  itemData: Record<string, unknown>;
  itemDisplayData?: Record<string, unknown> | null;
}

/** GET .../sections/{sectionId}/versions/{versionId} */
export interface SectionVersionSnapshotResponse {
  sectionVersionId: number;
  versionNumber: number;
  sectionId: number;
  /** Current template schema (not schema-at-version). */
  fieldsSchema: FieldSchemaItem[];
  items: SectionVersionSnapshotItem[];
}

export type { SectionVersionDiffResponse };
