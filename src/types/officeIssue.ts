import type { PageResponse } from "@/types/api";
import type { IssuePriorityNumber, IssueStatus } from "@/constants/officeIssue";

// =============================================================================
// Office — /office/issues (#197)
// =============================================================================

export interface IssueWorkstationItem {
  workstationId: number;
  workstationName: string;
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
  /** Optional item scope within the step; null when step- or job-level. */
  itemId: number | null;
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
  /** Optional item scope within the step; null when step- or job-level. */
  itemId: number | null;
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
  /** Requires stepId; omit/null = step- or job-level. */
  itemId?: number | null;
  title: string;
  description?: string | null;
  priority: IssuePriorityNumber;
}

export interface OfficeIssueCreateResponse {
  issueId: number;
  createdAt: string;
}

/**
 * PATCH /office/issues/{issueId}
 * stepId / itemId are tri-state: omit = keep, number = set, explicit null = clear.
 */
export interface OfficeIssuePatchRequest {
  workstationIds?: number[];
  jobId?: number;
  stepId?: number | null;
  itemId?: number | null;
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
