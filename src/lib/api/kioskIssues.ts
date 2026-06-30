// =============================================================================
// Kiosk — /kiosk/issues (#197 Phase 2)
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type {
  GetKioskIssueCommentsParams,
  GetKioskIssuesParams,
  KioskIssueCommentCreateRequest,
  KioskIssueCommentCreateResponse,
  KioskIssueCommentsPageResponse,
  KioskIssueCreateRequest,
  KioskIssueCreateResponse,
  KioskIssueDetailResponse,
  KioskIssueImageCompleteRequest,
  KioskIssueImageCompleteResponse,
  KioskIssueImageDownloadPresignResponse,
  KioskIssueImagePresignRequest,
  KioskIssueImagePresignResponse,
  KioskIssuesPageResponse,
} from "@/types/kioskIssue";

const BASE = "/kiosk/issues";

function buildListQuery(params?: GetKioskIssuesParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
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

function buildCommentsQuery(params?: GetKioskIssueCommentsParams): string {
  const searchParams = new URLSearchParams();
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.size != null) searchParams.set("size", String(params.size));
  if (params?.sortDir != null) searchParams.set("sortDir", params.sortDir);
  const q = searchParams.toString();
  return q ? `?${q}` : "";
}

export function getKioskIssues(
  params?: GetKioskIssuesParams
): Promise<KioskIssuesPageResponse> {
  return kioskFetcher<KioskIssuesPageResponse>(`${BASE}${buildListQuery(params)}`);
}

export function postKioskIssue(
  body: KioskIssueCreateRequest
): Promise<KioskIssueCreateResponse> {
  return kioskFetcher<KioskIssueCreateResponse>(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getKioskIssue(issueId: number): Promise<KioskIssueDetailResponse> {
  return kioskFetcher<KioskIssueDetailResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}`
  );
}

export function postKioskIssueImagePresign(
  issueId: number,
  body: KioskIssueImagePresignRequest
): Promise<KioskIssueImagePresignResponse> {
  return kioskFetcher<KioskIssueImagePresignResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/presign`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function postKioskIssueImageComplete(
  issueId: number,
  body: KioskIssueImageCompleteRequest
): Promise<KioskIssueImageCompleteResponse> {
  return kioskFetcher<KioskIssueImageCompleteResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/complete`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

export function presignKioskIssueImageDownload(
  issueId: number,
  attachmentId: number
): Promise<KioskIssueImageDownloadPresignResponse> {
  return kioskFetcher<KioskIssueImageDownloadPresignResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/${encodeURIComponent(String(attachmentId))}/presign`,
    { method: "POST" }
  );
}

export function deleteKioskIssueImage(
  issueId: number,
  attachmentId: number,
  userId: number
): Promise<null> {
  const searchParams = new URLSearchParams();
  searchParams.set("userId", String(userId));
  return kioskFetcher<null>(
    `${BASE}/${encodeURIComponent(String(issueId))}/images/${encodeURIComponent(String(attachmentId))}?${searchParams.toString()}`,
    { method: "DELETE" }
  );
}

export function getKioskIssueComments(
  issueId: number,
  params?: GetKioskIssueCommentsParams
): Promise<KioskIssueCommentsPageResponse> {
  return kioskFetcher<KioskIssueCommentsPageResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/comments${buildCommentsQuery(params)}`
  );
}

export function postKioskIssueComment(
  issueId: number,
  body: KioskIssueCommentCreateRequest
): Promise<KioskIssueCommentCreateResponse> {
  return kioskFetcher<KioskIssueCommentCreateResponse>(
    `${BASE}/${encodeURIComponent(String(issueId))}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}
