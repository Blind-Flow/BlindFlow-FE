// =============================================================================
// Office pickup signature — presigned PUT upload (S3 등)
// Content-Type은 프리사인 요청과 동일해야 함 (키오스크 단계 서명과 동일 규칙).
// =============================================================================

/** 프리사인 PUT 실패 시 HTTP 상태 및 같은 URL 재시도 가능 여부 */
export class PresignedPutUploadError extends Error {
  readonly httpStatus: number;

  /** false면 같은 presigned URL로 재PUT해도 의미 없음(400·403 등) */
  readonly retryableOnSameUrl: boolean;

  constructor(
    message: string,
    meta: { httpStatus: number; retryableOnSameUrl: boolean }
  ) {
    super(message);
    this.name = "PresignedPutUploadError";
    this.httpStatus = meta.httpStatus;
    this.retryableOnSameUrl = meta.retryableOnSameUrl;
  }
}

/**
 * 같은 presigned URL로 네트워크·5xx 재시도를 할지 여부.
 * 400·403은 보통 서명·정책 불일치로 재시도해도 동일 실패.
 */
export function presignedPutRetryableOnSameUrl(httpStatus: number): boolean {
  return !(httpStatus === 400 || httpStatus === 403);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

/**
 * presigned `uploadUrl`에 바디를 PUT. 성공 시 resolve, 실패 시 {@link PresignedPutUploadError}.
 */
export async function uploadBlobToPresignedPutUrl(
  uploadUrl: string,
  body: Blob,
  contentType: string
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    body,
  });

  if (response.ok) return;

  const status = response.status;
  throw new PresignedPutUploadError(
    `Upload failed (HTTP ${status}).`,
    {
      httpStatus: status,
      retryableOnSameUrl: presignedPutRetryableOnSameUrl(status),
    }
  );
}

export interface UploadBlobToPresignedPutUrlWithRetryOptions {
  /** 같은 URL로 PUT 재시도 횟수(기본 2). 첫 시도 실패 후 추가 시도 횟수. */
  maxSameUrlRetries?: number;
}

/**
 * 일시적 오류에 대해 같은 presigned URL로 지수 백오프 재시도 후 PUT.
 * 400·403 또는 재시도 소진 시 {@link PresignedPutUploadError} throw.
 */
export async function uploadBlobToPresignedPutUrlWithRetry(
  uploadUrl: string,
  body: Blob,
  contentType: string,
  options?: UploadBlobToPresignedPutUrlWithRetryOptions
): Promise<void> {
  const maxSameUrlRetries = options?.maxSameUrlRetries ?? 2;
  let attempt = 0;
  let backoffMs = 300;

  while (true) {
    try {
      await uploadBlobToPresignedPutUrl(uploadUrl, body, contentType);
      return;
    } catch (error) {
      const shouldRetryOnSameUrl =
        error instanceof TypeError ||
        (error instanceof PresignedPutUploadError &&
          error.retryableOnSameUrl);

      if (!shouldRetryOnSameUrl || attempt >= maxSameUrlRetries) {
        throw error;
      }
      await sleep(backoffMs);
      backoffMs *= 3;
      attempt += 1;
    }
  }
}
