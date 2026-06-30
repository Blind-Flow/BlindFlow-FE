// =============================================================================
// Office — /office/issues (#197)
// =============================================================================

import { officeFetcher } from "./office";
import type {
  GetOfficeIssueCommentsParams,
  GetOfficeIssuesParams,
  OfficeIssueCommentCreateRequest,
  OfficeIssueCommentCreateResponse,
  OfficeIssueCommentsPageResponse,
  OfficeIssueCreateRequest,
  OfficeIssueCreateResponse,
  OfficeIssueDetailResponse,
  OfficeIssueImageCompleteRequest,
  OfficeIssueImageCompleteResponse,
  IssueImageDownloadPresignResponse,
  OfficeIssueImagePresignRequest,
  OfficeIssueImagePresignResponse,
  OfficeIssuePatchRequest,
  OfficeIssuePatchResponse,
  OfficeIssueStatusPatchRequest,
  OfficeIssueStatusPatchResponse,
  OfficeIssuesPageResponse,
  IssueWorkstationItem,
} from "@/types/officeIssue";

const BASE = "/office/issues";

function buildListQuery(params?: GetOfficeIssuesParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  if (params?.workstationId != null) {
    searchParams.set("workstationId", String(params.workstationId));
  }
  if (params?.jobId != null) searchParams.set("jobId", String(params.jobId));
  if (params?.stepId != null) searchParams.set("stepId", String(params.stepId));
  if (params?.status != null && String(params.status).trim() !== "") {
    searchParams.set("status", String(params.status).trim());
  }
  if (params?.priority != null && params.priority !== "") {
    searchParams.set("priority", params.priority);
  }
  if (params?.keyword != null && params.keyword.trim() !== "") {
    searchParams.set("keyword", params.keyword.trim());
  }
  if (params?.sortBy != null) searchParams.set("sortBy", params.sortBy);
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

function buildCommentsQuery(params?: GetOfficeIssueCommentsParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  if (params?.sortDir != null) searchParams.set("sortDir", params.sortDir);
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

export function getOfficeIssues(
  params?: GetOfficeIssuesParams
): Promise<OfficeIssuesPageResponse> {
  return officeFetcher<OfficeIssuesPageResponse>(`${BASE}${buildListQuery(params)}`);
}

export function getOfficeIssueWorkstationCandidates(
  jobId: number,
  stepId?: number | null
): Promise<IssueWorkstationItem[]> {
  const searchParams = new URLSearchParams();
  searchParams.set("jobId", String(jobId));
  if (stepId != null) searchParams.set("stepId", String(stepId));
  return officeFetcher<IssueWorkstationItem[]>(
    `${BASE}/workstation-candidates?${searchParams.toString()}`
  );
}

export function postOfficeIssue(
  body: OfficeIssueCreateRequest
): Promise<OfficeIssueCreateResponse> {
  return officeFetcher<OfficeIssueCreateResponse>(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getOfficeIssue(issueId: number): Promise<OfficeIssueDetailResponse> {
  return officeFetcher<OfficeIssueDetailResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}`
  );
}

export function patchOfficeIssue(
  issueId: number,
  body: OfficeIssuePatchRequest
): Promise<OfficeIssuePatchResponse> {
  return officeFetcher<OfficeIssuePatchResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function patchOfficeIssueStatus(
  issueId: number,
  body: OfficeIssueStatusPatchRequest
): Promise<OfficeIssueStatusPatchResponse> {
  return officeFetcher<OfficeIssueStatusPatchResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function deleteOfficeIssue(issueId: number): Promise<null> {
  return officeFetcher<null>(`${BASE}/${encodeURIComponent(String(issueId))}`, {
    method: "DELETE",
  });
}

export function postOfficeIssueImagePresign(
  issueId: number,
  body: OfficeIssueImagePresignRequest
): Promise<OfficeIssueImagePresignResponse> {
  return officeFetcher<OfficeIssueImagePresignResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/presign`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function postOfficeIssueImageComplete(
  issueId: number,
  body: OfficeIssueImageCompleteRequest
): Promise<OfficeIssueImageCompleteResponse> {
  return officeFetcher<OfficeIssueImageCompleteResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/complete`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function presignOfficeIssueImageDownload(
  issueId: number,
  attachmentId: number
): Promise<IssueImageDownloadPresignResponse> {
  return officeFetcher<IssueImageDownloadPresignResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/${encodeURIComponent(String(attachmentId))}/presign`,
    { method: "POST" }
  );
}

export function deleteOfficeIssueImage(
  issueId: number,
  attachmentId: number
): Promise<null> {
  return officeFetcher<null>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/${encodeURIComponent(String(attachmentId))}`,
    { method: "DELETE" }
  );
}

export function getOfficeIssueComments(
  issueId: number,
  params?: GetOfficeIssueCommentsParams
): Promise<OfficeIssueCommentsPageResponse> {
  return officeFetcher<OfficeIssueCommentsPageResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/comments${buildCommentsQuery(params)}`
  );
}

export function postOfficeIssueComment(
  issueId: number,
  body: OfficeIssueCommentCreateRequest
): Promise<OfficeIssueCommentCreateResponse> {
  return officeFetcher<OfficeIssueCommentCreateResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function deleteOfficeIssueComment(
  issueId: number,
  commentId: number
): Promise<null> {
  return officeFetcher<null>(
    `${BASE}/${encodeURIComponent(String(issueId))}/comments/${encodeURIComponent(String(commentId))}`,
    { method: "DELETE" }
  );
}
