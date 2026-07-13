import { officeFetcher } from "@/lib/api/office";
import type {
  SectionVersionDiffResponse,
  SectionVersionListResponse,
  SectionVersionSnapshotResponse,
} from "@/types/sectionVersion";

const sectionBase = (sectionId: number) =>
  `/office/sections/${sectionId}/versions`;

/** GET /office/sections/{sectionId}/versions */
export function getOfficeSectionVersions(
  sectionId: number
): Promise<SectionVersionListResponse> {
  return officeFetcher<SectionVersionListResponse>(sectionBase(sectionId), {
    method: "GET",
  });
}

/**
 * GET /office/sections/{sectionId}/versions/{versionId}
 * Path `{versionId}` = `sectionVersionId`.
 */
export function getOfficeSectionVersionSnapshot(
  sectionId: number,
  versionId: number
): Promise<SectionVersionSnapshotResponse> {
  return officeFetcher<SectionVersionSnapshotResponse>(
    `${sectionBase(sectionId)}/${versionId}`,
    { method: "GET" }
  );
}

export interface GetOfficeSectionVersionDiffParams {
  sectionId: number;
  /** = sectionVersionId */
  fromVersionId: number;
  /** = sectionVersionId; omit → current */
  toVersionId?: number;
  itemIds?: number[];
}

/** GET /office/sections/{sectionId}/versions/diff */
export function getOfficeSectionVersionDiff({
  sectionId,
  fromVersionId,
  toVersionId,
  itemIds,
}: GetOfficeSectionVersionDiffParams): Promise<SectionVersionDiffResponse> {
  const query = new URLSearchParams();
  query.set("fromVersionId", String(fromVersionId));
  if (toVersionId != null) {
    query.set("toVersionId", String(toVersionId));
  }
  if (itemIds != null && itemIds.length > 0) {
    query.set("itemIds", itemIds.join(","));
  }
  return officeFetcher<SectionVersionDiffResponse>(
    `${sectionBase(sectionId)}/diff?${query.toString()}`,
    { method: "GET" }
  );
}
