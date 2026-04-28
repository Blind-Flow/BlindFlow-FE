// =============================================================================
// Office Jobs API — 리스트, 상세, 내용 수정, 상태 변경
// =============================================================================

import { officeFetcher } from './office';
import type {
  OfficeJobListRequest,
  JobSummaryResponse,
  JobCreateRequest,
  JobCreateResponse,
  JobDetailResponse,
  JobStepsResponse,
  JobUpdateRequest,
  JobContentUpdateResponse,
  JobStatusUpdateRequest,
  JobStatusUpdateResponse,
  JobResumeRequest,
  JobShipFromHoldRequest,
  JobRemakeRequest,
  JobStatusActionResponse,
  JobReviewApproveBatchRequest,
  JobReviewApproveBatchResponse,
  JobReviewRejectRequest,
  JobReviewRejectResponse,
  JobFileAttachment,
  JobFileUploadPresignRequest,
  JobFileUploadPresignResponse,
  JobFileCompleteRequest,
  JobFileDownloadPresignResponse,
  CreateSectionStepRequest,
  UpdateStepWorkstationRequest,
  StepDetailDto,
  JobSectionStepOfficeHoldRequest,
  JobSectionStepOfficeResumeRequest,
  JobSectionStepOfficeResetStartRequest,
  JobSectionStepOfficeRollbackCompleteRequest,
} from '@/types/job';
import type { PageResponse } from '@/types/api';

const BASE = '/office/jobs';
const OFFICE_STEPS_BASE = '/office/steps';

/** optional 필드는 undefined·null 이면 JSON에서 제외 (expectedUpdatedAt 등) */
function officeSectionStepJsonBody(obj: object): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== undefined && v !== null)
    )
  );
}

/**
 * 쿼리 파라미터 빌드. status[]는 반복 파라미터.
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
  if (params?.bayNumber != null) searchParams.set('bayNumber', String(params.bayNumber));
  if (params?.dueStartDate != null) searchParams.set('dueStartDate', params.dueStartDate);
  if (params?.dueEndDate != null) searchParams.set('dueEndDate', params.dueEndDate);
  if (params?.page != null) searchParams.set('page', String(params.page));
  if (params?.size != null) searchParams.set('size', String(params.size));
  if (params?.sort != null) searchParams.set('sort', params.sort);
  if (params?.sortBy != null) searchParams.set('sortBy', params.sortBy);
  if (params?.sortDir != null) searchParams.set('sortDir', params.sortDir);

  if (!params?.sortBy) searchParams.set('sortBy', 'createdAt');
  if (!params?.sortDir) searchParams.set('sortDir', 'desc');

  return searchParams.toString();
}

export function getJobs(
  params?: OfficeJobListRequest
): Promise<PageResponse<JobSummaryResponse>> {
  const query = buildListQuery(params);
  const url = query ? `${BASE}?${query}` : BASE;
  return officeFetcher<PageResponse<JobSummaryResponse>>(url);
}

export function getJob(jobId: number): Promise<JobDetailResponse> {
  return officeFetcher<JobDetailResponse>(`${BASE}/${jobId}`);
}

export function getJobSteps(jobId: number): Promise<JobStepsResponse> {
  return officeFetcher<JobStepsResponse>(`${BASE}/${jobId}/steps`);
}

export function createJob(body: JobCreateRequest): Promise<JobCreateResponse> {
  return officeFetcher<JobCreateResponse>(BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function updateJob(
  jobId: number,
  body: JobUpdateRequest
): Promise<JobContentUpdateResponse> {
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
  return officeFetcher<JobStatusUpdateResponse>(`${BASE}/${jobId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function resumeJob(
  jobId: number,
  body: JobResumeRequest
): Promise<JobStatusActionResponse> {
  return officeFetcher<JobStatusActionResponse>(`${BASE}/${jobId}/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function shipFromHoldJob(
  jobId: number,
  body: JobShipFromHoldRequest
): Promise<JobStatusActionResponse> {
  return officeFetcher<JobStatusActionResponse>(`${BASE}/${jobId}/ship-from-hold`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function remakeJob(
  jobId: number,
  body: JobRemakeRequest
): Promise<JobStatusActionResponse> {
  return officeFetcher<JobStatusActionResponse>(`${BASE}/${jobId}/remake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function approveJobsReviewBatch(
  body: JobReviewApproveBatchRequest
): Promise<JobReviewApproveBatchResponse> {
  return officeFetcher<JobReviewApproveBatchResponse>(`${BASE}/review/approve-batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function rejectJobReview(
  jobId: number,
  body: JobReviewRejectRequest
): Promise<JobReviewRejectResponse> {
  return officeFetcher<JobReviewRejectResponse>(`${BASE}/${jobId}/review/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function presignJobFileUpload(
  jobId: number,
  body: JobFileUploadPresignRequest
): Promise<JobFileUploadPresignResponse> {
  return officeFetcher<JobFileUploadPresignResponse>(`${BASE}/${jobId}/files/presign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function completeJobFileUpload(
  jobId: number,
  body: JobFileCompleteRequest
): Promise<JobFileAttachment> {
  return officeFetcher<JobFileAttachment>(`${BASE}/${jobId}/files/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function getJobFiles(jobId: number): Promise<JobFileAttachment[]> {
  return officeFetcher<JobFileAttachment[]>(`${BASE}/${jobId}/files`);
}

export function presignJobFileDownload(
  jobId: number,
  attachmentId: number
): Promise<JobFileDownloadPresignResponse> {
  return officeFetcher<JobFileDownloadPresignResponse>(
    `${BASE}/${jobId}/files/${attachmentId}/presign`,
    { method: 'POST' }
  );
}

export function deleteJobFile(jobId: number, attachmentId: number): Promise<null> {
  return officeFetcher<null>(`${BASE}/${jobId}/files/${attachmentId}`, {
    method: 'DELETE',
  });
}

export function createSectionStep(
  sectionId: number,
  body: CreateSectionStepRequest
): Promise<StepDetailDto> {
  return officeFetcher<StepDetailDto>(`/office/sections/${sectionId}/steps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function updateStepWorkstation(
  stepId: number,
  body: UpdateStepWorkstationRequest
): Promise<StepDetailDto> {
  return officeFetcher<StepDetailDto>(`/office/steps/${stepId}/workstation`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function deleteStep(stepId: number): Promise<string> {
  return officeFetcher<string>(`/office/steps/${stepId}`, {
    method: 'DELETE',
  });
}

// =============================================================================
// Section 단위 공정 스텝 — 오피스 보정 (POST /office/steps/{stepId}/…)
// =============================================================================

/** POST /office/steps/{stepId}/hold */
export function holdOfficeSectionStep(
  stepId: number,
  body: JobSectionStepOfficeHoldRequest
): Promise<StepDetailDto> {
  return officeFetcher<StepDetailDto>(`${OFFICE_STEPS_BASE}/${stepId}/hold`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: officeSectionStepJsonBody(body),
  });
}

/** POST /office/steps/{stepId}/resume — 바디 전부 선택; 빈 객체도 허용 */
export function resumeOfficeSectionStep(
  stepId: number,
  body?: JobSectionStepOfficeResumeRequest
): Promise<StepDetailDto> {
  return officeFetcher<StepDetailDto>(`${OFFICE_STEPS_BASE}/${stepId}/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: officeSectionStepJsonBody(body ?? {}),
  });
}

/** POST /office/steps/{stepId}/reset-start */
export function resetStartOfficeSectionStep(
  stepId: number,
  body?: JobSectionStepOfficeResetStartRequest
): Promise<StepDetailDto> {
  return officeFetcher<StepDetailDto>(`${OFFICE_STEPS_BASE}/${stepId}/reset-start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: officeSectionStepJsonBody(body ?? {}),
  });
}

/** POST /office/steps/{stepId}/rollback-complete (문서 rollback-completion 아님) */
export function rollbackCompleteOfficeSectionStep(
  stepId: number,
  body: JobSectionStepOfficeRollbackCompleteRequest
): Promise<StepDetailDto> {
  return officeFetcher<StepDetailDto>(
    `${OFFICE_STEPS_BASE}/${stepId}/rollback-complete`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: officeSectionStepJsonBody(body),
    }
  );
}
