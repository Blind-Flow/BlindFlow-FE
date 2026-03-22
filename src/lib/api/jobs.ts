// =============================================================================
// Office Jobs API — 리스트, 상세, 내용 수정, 상태 변경
// =============================================================================

import { officeFetcher } from './office';
import {
  getJobsMock,
  getJobMock,
  updateJobMock,
  updateJobStatusMock,
} from './mock/jobDashboardMock';
import type {
  OfficeJobListRequest,
  JobSummaryResponse,
  JobDetailResponse,
  JobUpdateRequest,
  JobContentUpdateResponse,
  JobStatusUpdateRequest,
  JobStatusUpdateResponse,
} from '@/types/job';
import type { PageResponse } from '@/types/api';

const BASE = '/office/jobs';

// TODO: 실제 연동 시 false 로 바꾸고, 환경변수/설정으로 관리하기
const useMock = true;

/**
 * 쿼리 파라미터 빌드. status[]는 status=PENDING&status=CONFIRMED 형태로 반복.
 * 기본 정렬: sortBy=createdAt, sortDir=desc
 */
function buildListQuery(params?: OfficeJobListRequest): string {
  const searchParams = new URLSearchParams();

  if (params?.status?.length) {
    params.status.forEach((s) => searchParams.append('status', s));
  }
  if (params?.clientId != null) searchParams.set('clientId', String(params.clientId));
  if (params?.category != null) searchParams.set('category', params.category);
  if (params?.priority != null) searchParams.set('priority', params.priority);
  if (params?.keyword != null) searchParams.set('keyword', params.keyword);
  if (params?.keywordField != null) searchParams.set('keywordField', params.keywordField);
  if (params?.bayNumber != null) searchParams.set('bayNumber', String(params.bayNumber));
  if (params?.dueStartDate != null) searchParams.set('dueStartDate', params.dueStartDate);
  if (params?.dueEndDate != null) searchParams.set('dueEndDate', params.dueEndDate);
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sortBy != null) searchParams.set('sortBy', params.sortBy);
  if (params?.sortDir != null) searchParams.set('sortDir', params.sortDir);

  // 기본 정렬 (스펙 기본값)
  if (!params?.sortBy) searchParams.set('sortBy', 'createdAt');
  if (!params?.sortDir) searchParams.set('sortDir', 'desc');

  return searchParams.toString();
}

export function getJobs(
  params?: OfficeJobListRequest
): Promise<PageResponse<JobSummaryResponse>> {
  if (useMock) {
    return getJobsMock(params);
  }
  const query = buildListQuery(params);
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<PageResponse<JobSummaryResponse>>(url);
}

export function getJob(jobId: number): Promise<JobDetailResponse> {
  if (useMock) {
    return getJobMock(jobId);
  }
  return officeFetcher<JobDetailResponse>(`${BASE}/${jobId}`);
}

export function updateJob(
  jobId: number,
  body: JobUpdateRequest
): Promise<JobContentUpdateResponse> {
  if (useMock) {
    return updateJobMock(jobId, body);
  }
  return officeFetcher<JobContentUpdateResponse>(`${BASE}/${jobId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function updateJobStatus(
  jobId: number,
  body: JobStatusUpdateRequest
): Promise<JobStatusUpdateResponse> {
  if (useMock) {
    return updateJobStatusMock(jobId, body);
  }
  return officeFetcher<JobStatusUpdateResponse>(`${BASE}/${jobId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
