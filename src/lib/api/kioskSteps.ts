// =============================================================================
// Kiosk assigned steps — GET /kiosk/steps, GET /kiosk/steps/{stepId}
// =============================================================================

import { KioskApiError, kioskFetcher } from "./kioskFetcher";
import type {
  KioskSignatureDownloadPresignResult,
  KioskSignaturePresignRequest,
  KioskSignaturePresignResult,
  KioskStepActionResult,
  KioskStepCompleteRequest,
  KioskQueueFilteredStepsResult,
  KioskQueueSearchResult,
  KioskStepDetail,
  KioskStepStartRequest,
  KioskStepsPageResult,
  KioskWorker,
} from "@/types/kioskSteps";

const BASE = "/kiosk/steps";
const KIOSK_WORKSTATIONS_BASE = "/kiosk/workstations";
const KIOSK_WORKERS_BASE = "/kiosk/workers";
const DEFAULT_SIGNATURE_CONTENT_TYPE = "image/png";

export type KioskStepActionPhase = "start" | "complete";

export interface RunKioskStepActionWithSignatureParams {
  stepId: number;
  phase: KioskStepActionPhase;
  workerUserId: number;
  signatureBlob: Blob;
  originalFilename?: string;
  contentType?: string;
  /** Same presigned URL retries for transient upload errors; default 2. */
  maxSameUrlRetries?: number;
  /** Presign re-issue cycles after unrecoverable or exhausted upload attempts; default 2. */
  maxPresignCycles?: number;
}

class KioskSignatureUploadError extends Error {
  readonly status: number;
  readonly retryableOnSameUrl: boolean;

  constructor(message: string, meta: { status: number; retryableOnSameUrl: boolean }) {
    super(message);
    this.name = "KioskSignatureUploadError";
    this.status = meta.status;
    this.retryableOnSameUrl = meta.retryableOnSameUrl;
  }
}

export interface GetKioskStepsParams {
  /** 0-based; default 0 */
  page?: number;
  /** default 20; server clamps to 1–100 */
  size?: number;
}

export interface SearchKioskQueueCandidatesParams {
  workstationId: number;
  q?: string;
  limit?: number;
}

export interface FilterKioskQueueJobsParams {
  workstationId: number;
  jobIds: number[];
}

function buildQuery(params: GetKioskStepsParams): string {
  const page = params.page ?? 0;
  const size = params.size ?? 20;
  const q = new URLSearchParams();
  q.set("page", String(page));
  q.set("size", String(size));
  return `?${q.toString()}`;
}

/** GET /kiosk/steps */
export function getKioskSteps(
  params: GetKioskStepsParams = {}
): Promise<KioskStepsPageResult> {
  return kioskFetcher<KioskStepsPageResult>(`${BASE}${buildQuery(params)}`, {
    method: "GET",
  });
}

/** GET /kiosk/steps/{stepId} */
export function getKioskStepDetail(stepId: number): Promise<KioskStepDetail> {
  return kioskFetcher<KioskStepDetail>(`${BASE}/${stepId}`, {
    method: "GET",
  });
}

/** GET /kiosk/workstations/{workstationId}/queue/search */
export function searchKioskQueueCandidates({
  workstationId,
  q,
  limit,
}: SearchKioskQueueCandidatesParams): Promise<KioskQueueSearchResult> {
  const query = new URLSearchParams();
  if (q != null) query.set("q", q);
  if (limit != null) query.set("limit", String(limit));
  const suffix = query.size > 0 ? `?${query.toString()}` : "";

  return kioskFetcher<KioskQueueSearchResult>(
    `${KIOSK_WORKSTATIONS_BASE}/${workstationId}/queue/search${suffix}`,
    {
      method: "GET",
    }
  );
}

/** POST /kiosk/workstations/{workstationId}/queue/jobs/filter */
export function filterKioskQueueJobs({
  workstationId,
  jobIds,
}: FilterKioskQueueJobsParams): Promise<KioskQueueFilteredStepsResult> {
  return kioskFetcher<KioskQueueFilteredStepsResult>(
    `${KIOSK_WORKSTATIONS_BASE}/${workstationId}/queue/jobs/filter`,
    {
      method: "POST",
      body: JSON.stringify({ jobIds }),
    }
  );
}

/** GET /kiosk/workers */
export function getKioskWorkers(): Promise<KioskWorker[]> {
  return kioskFetcher<KioskWorker[]>(KIOSK_WORKERS_BASE, {
    method: "GET",
  });
}

/** POST /kiosk/steps/{stepId}/start */
export function postKioskStepStart(
  stepId: number,
  body: KioskStepStartRequest
): Promise<KioskStepActionResult> {
  return kioskFetcher<KioskStepActionResult>(`${BASE}/${stepId}/start`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** POST /kiosk/steps/{stepId}/complete */
export function postKioskStepComplete(
  stepId: number,
  body: KioskStepCompleteRequest
): Promise<KioskStepActionResult> {
  return kioskFetcher<KioskStepActionResult>(`${BASE}/${stepId}/complete`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** POST /kiosk/steps/{stepId}/signatures/start/presign */
export function postKioskStepStartSignaturePresign(
  stepId: number,
  body: KioskSignaturePresignRequest
): Promise<KioskSignaturePresignResult> {
  return kioskFetcher<KioskSignaturePresignResult>(
    `${BASE}/${stepId}/signatures/start/presign`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
}

/** POST /kiosk/steps/{stepId}/signatures/complete/presign */
export function postKioskStepCompleteSignaturePresign(
  stepId: number,
  body: KioskSignaturePresignRequest
): Promise<KioskSignaturePresignResult> {
  return kioskFetcher<KioskSignaturePresignResult>(
    `${BASE}/${stepId}/signatures/complete/presign`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
}

/** POST /kiosk/steps/{stepId}/signatures/start/presign-download */
export function postKioskStepStartSignaturePresignDownload(
  stepId: number
): Promise<KioskSignatureDownloadPresignResult> {
  return kioskFetcher<KioskSignatureDownloadPresignResult>(
    `${BASE}/${stepId}/signatures/start/presign-download`,
    {
      method: "POST",
    }
  );
}

/** POST /kiosk/steps/{stepId}/signatures/complete/presign-download */
export function postKioskStepCompleteSignaturePresignDownload(
  stepId: number
): Promise<KioskSignatureDownloadPresignResult> {
  return kioskFetcher<KioskSignatureDownloadPresignResult>(
    `${BASE}/${stepId}/signatures/complete/presign-download`,
    {
      method: "POST",
    }
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

async function uploadSignatureToS3(
  uploadUrl: string,
  signatureBlob: Blob,
  contentType: string
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    body: signatureBlob,
  });

  if (response.ok) return;

  const status = response.status;
  const retryableOnSameUrl = !(status === 400 || status === 403);
  throw new KioskSignatureUploadError(
    `Failed to upload signature (HTTP ${response.status}).`,
    { status, retryableOnSameUrl }
  );
}

async function uploadSignatureWithRetry(
  uploadUrl: string,
  signatureBlob: Blob,
  contentType: string,
  maxSameUrlRetries: number
): Promise<void> {
  let attempt = 0;
  let backoffMs = 300;

  while (true) {
    try {
      await uploadSignatureToS3(uploadUrl, signatureBlob, contentType);
      return;
    } catch (error) {
      const shouldRetryOnSameUrl =
        error instanceof TypeError ||
        (error instanceof KioskSignatureUploadError && error.retryableOnSameUrl);

      if (!shouldRetryOnSameUrl || attempt >= maxSameUrlRetries) {
        throw error;
      }
      await sleep(backoffMs);
      backoffMs *= 3;
      attempt += 1;
    }
  }
}

/**
 * Orchestrates: presign -> S3 PUT -> step start/complete submit.
 * - Uses `objectKey` exactly as returned by presign response.
 * - Keeps `Content-Type` identical between presign request and S3 PUT.
 * - Retries `/start` or `/complete` once for JOB400_ATTACHMENT_NOT_UPLOADED.
 */
export async function runKioskStepActionWithSignature({
  stepId,
  phase,
  workerUserId,
  signatureBlob,
  originalFilename = "signature.png",
  contentType = DEFAULT_SIGNATURE_CONTENT_TYPE,
  maxSameUrlRetries = 2,
  maxPresignCycles = 2,
}: RunKioskStepActionWithSignatureParams): Promise<KioskStepActionResult> {
  const presignFn =
    phase === "start"
      ? postKioskStepStartSignaturePresign
      : postKioskStepCompleteSignaturePresign;
  const submitFn = phase === "start" ? postKioskStepStart : postKioskStepComplete;

  let lastError: unknown = null;

  for (let cycle = 0; cycle < maxPresignCycles; cycle += 1) {
    try {
      const presign = await presignFn(stepId, {
        originalFilename,
        contentType,
      });

      await uploadSignatureWithRetry(
        presign.uploadUrl,
        signatureBlob,
        contentType,
        maxSameUrlRetries
      );

      try {
        return await submitFn(stepId, {
          workerUserId,
          signatureObjectKey: presign.objectKey,
        });
      } catch (error) {
        if (
          error instanceof KioskApiError &&
          error.code === "JOB400_ATTACHMENT_NOT_UPLOADED"
        ) {
          await sleep(400);
          return await submitFn(stepId, {
            workerUserId,
            signatureObjectKey: presign.objectKey,
          });
        }
        throw error;
      }
    } catch (error) {
      lastError = error;
      const isFinalCycle = cycle >= maxPresignCycles - 1;
      if (isFinalCycle) throw error;
      await sleep(300);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to run kiosk step action with signature.");
}
