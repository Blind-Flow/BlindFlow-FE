import type { PageResponse } from "@/types/api";
import type { IssuePriorityNumber, IssueStatus } from "@/constants/officeIssue";

// =============================================================================
// Office — /office/issues (#197)
// =============================================================================

export interface IssueWorkstationItem {
  workstationId: number;
  workstationName: string;
}

/** Item snapshot at issue creation time (detail response). */
export interface IssueItemSnapshot {
  itemId: number;
  itemOrdinal: number;
  itemData: Record<string, unknown>;
  itemDisplayData?: Record<string, unknown> | null;
}

/** Item scope on list rows (creation-time ordinal only). */
export interface IssueItemListRef {
  itemId: number;
  itemOrdinal: number;
}

/** GET /office/issues — content[] row */
export interface OfficeIssueListItemResponse {
  issueId: number;
  workstations: IssueWorkstationItem[];
  jobId: number;
  jobNo: string;
  stepId: number | null;
  /** Process name; null when stepId is null (entire job). */
  stepName: string | null;
  /** Linked item IDs; empty = step- or job-level. */
  itemIds: number[];
  /** Creation-time item ordinals; empty when no item scope. */
  items: IssueItemListRef[];
  title: string;
  status: IssueStatus | string;
  priority: IssuePriorityNumber;
  imageCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  createdByUserId: number;
  createdByName: string;
}

export interface OfficeIssueImageResponse {
  attachmentId: number;
  url: string;
  originalFilename: string;
  sortOrder: number;
}

/** GET /office/issues/{issueId} */
export interface OfficeIssueDetailResponse {
  issueId: number;
  workstations: IssueWorkstationItem[];
  jobId: number;
  jobNo: string;
  stepId: number | null;
  /** Process name; null when stepId is null (entire job). */
  stepName: string | null;
  /** Section version frozen at creation; null for step/job-wide issues. */
  sectionVersionId: number | null;
  /** Ordinal within section; null for step/job-wide issues. */
  sectionVersionNumber: number | null;
  /** Items at creation time; empty when no item scope. */
  items: IssueItemSnapshot[];
  title: string;
  description: string | null;
  status: IssueStatus | string;
  priority: IssuePriorityNumber;
  images: OfficeIssueImageResponse[];
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  createdByUserId: number;
  createdByName: string;
  completedAt: string | null;
}

export interface OfficeIssuesPageResponse extends PageResponse<OfficeIssueListItemResponse> {
  sort?: { empty: boolean; sorted: boolean; unsorted: boolean };
  pageable?: {
    unpaged: boolean;
    paged: boolean;
    pageSize: number;
    pageNumber: number;
    offset: number;
    sort?: { empty: boolean; sorted: boolean; unsorted: boolean };
  };
}

export type OfficeIssueListSortBy =
  | "createdAt"
  | "updatedAt"
  | "status"
  | "title";

export interface GetOfficeIssuesParams {
  page?: number;
  size?: number;
  workstationId?: number;
  jobId?: number;
  stepId?: number;
  status?: IssueStatus | string;
  /** Query string "1" | "2" | "3" */
  priority?: string;
  keyword?: string;
  sortBy?: OfficeIssueListSortBy;
}

/** POST /office/issues */
export interface OfficeIssueCreateRequest {
  workstationIds: number[];
  jobId: number;
  stepId?: number | null;
  /** Requires stepId when non-empty; omit/[] = step- or job-level. */
  itemIds?: number[];
  title: string;
  description?: string | null;
  priority: IssuePriorityNumber;
}

export interface OfficeIssueCreateResponse {
  issueId: number;
  createdAt: string;
}

/** PATCH /office/issues/{issueId} — scope (step/items) is immutable. */
export interface OfficeIssuePatchRequest {
  workstationIds?: number[];
  jobId?: number;
  title?: string;
  description?: string | null;
  priority?: IssuePriorityNumber;
}

export interface OfficeIssuePatchResponse {
  issueId: number;
  updatedAt: string;
}

/** PATCH /office/issues/{issueId}/status */
export interface OfficeIssueStatusPatchRequest {
  status: IssueStatus;
}

export interface OfficeIssueStatusPatchResponse {
  issueId: number;
  status: string;
  updatedAt: string;
}

/** POST .../images/presign */
export interface OfficeIssueImagePresignRequest {
  originalFilename: string;
  contentType?: string | null;
}

export interface OfficeIssueImagePresignResponse {
  uploadUrl: string;
  objectKey: string;
  expiresAt: string;
}

/** POST .../images/{attachmentId}/presign */
export interface IssueImageDownloadPresignResponse {
  downloadUrl: string;
  expiresAt: string;
}

/** POST .../images/complete */
export interface OfficeIssueImageCompleteRequest {
  objectKey: string;
  fileName: string;
}

export interface OfficeIssueImageCompleteResponse {
  attachmentId: number;
  fileName: string;
  objectKey: string;
}

/** GET/POST comments */
export interface OfficeIssueCommentResponse {
  commentId: number;
  authorUserId: number;
  authorName: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

export interface OfficeIssueCommentsPageResponse
  extends PageResponse<OfficeIssueCommentResponse> {}

export interface GetOfficeIssueCommentsParams {
  page?: number;
  size?: number;
  sortDir?: "asc" | "desc";
}

export interface OfficeIssueCommentCreateRequest {
  body: string;
}

export interface OfficeIssueCommentCreateResponse {
  commentId: number;
  createdAt: string;
}
