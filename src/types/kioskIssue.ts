import type { OffsetPageResponse, PageResponse } from "@/types/api";
import type { IssuePriorityNumber, IssueStatus } from "@/constants/officeIssue";
import type {
  IssueItemListRef,
  IssueItemSnapshot,
  IssueImageDownloadPresignResponse,
  IssueWorkstationItem,
  OfficeIssueCommentCreateResponse,
  OfficeIssueCommentResponse,
  OfficeIssueImageCompleteRequest,
  OfficeIssueImageCompleteResponse,
  OfficeIssueImagePresignRequest,
  OfficeIssueImagePresignResponse,
  OfficeIssueImageResponse,
} from "@/types/officeIssue";

// =============================================================================
// Kiosk — /kiosk/issues (#197 Phase 2)
// =============================================================================

/** GET /kiosk/issues — content[] row */
export interface KioskIssueListItemResponse {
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

/** GET /kiosk/issues/{issueId} */
export interface KioskIssueDetailResponse {
  issueId: number;
  workstations: IssueWorkstationItem[];
  jobId: number;
  jobNo: string;
  stepId: number | null;
  stepName: string | null;
  sectionVersionId: number | null;
  sectionVersionNumber: number | null;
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

export interface KioskIssuesPageResponse
  extends OffsetPageResponse<KioskIssueListItemResponse> {}

export type KioskIssueListSortBy =
  | "createdAt"
  | "updatedAt"
  | "status"
  | "title";

export interface GetKioskIssuesParams {
  page?: number;
  size?: number;
  jobId?: number;
  stepId?: number;
  status?: IssueStatus | string;
  /** Query string "1" | "2" | "3" */
  priority?: string;
  keyword?: string;
  sortBy?: KioskIssueListSortBy;
}

/** POST /kiosk/issues — device workstation is assigned server-side */
export interface KioskIssueCreateRequest {
  jobId: number;
  stepId: number;
  /** Optional item scope within this step; omit/[] = step-level. */
  itemIds?: number[];
  title: string;
  description?: string | null;
  priority: IssuePriorityNumber;
  reporterUserId: number;
}

export interface KioskIssueCreateResponse {
  issueId: number;
  createdAt: string;
}

export interface KioskIssueCommentsPageResponse
  extends PageResponse<OfficeIssueCommentResponse> {}

export interface GetKioskIssueCommentsParams {
  page?: number;
  size?: number;
  sortDir?: "asc" | "desc";
}

/** POST /kiosk/issues/{issueId}/comments */
export interface KioskIssueCommentCreateRequest {
  userId: number;
  body: string;
}

export type { IssueItemSnapshot };

export type {
  OfficeIssueCommentCreateResponse as KioskIssueCommentCreateResponse,
  OfficeIssueCommentResponse as KioskIssueCommentResponse,
  OfficeIssueImageCompleteRequest as KioskIssueImageCompleteRequest,
  OfficeIssueImageCompleteResponse as KioskIssueImageCompleteResponse,
  OfficeIssueImagePresignRequest as KioskIssueImagePresignRequest,
  OfficeIssueImagePresignResponse as KioskIssueImagePresignResponse,
  OfficeIssueImageResponse as KioskIssueImageResponse,
  IssueImageDownloadPresignResponse as KioskIssueImageDownloadPresignResponse,
};

/** Offset list — next page when (page + 1) * size < totalElements */
export function kioskIssuesHasNextPage(
  page: Pick<KioskIssuesPageResponse, "page" | "size" | "totalElements">
): boolean {
  return (page.page + 1) * page.size < page.totalElements;
}
