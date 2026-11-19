import {
  getKioskJobFiles,
  postKioskJobFilePresign,
} from "@/lib/api/kioskJobFiles";
import {
  KIOSK_CLIENT_CODE_NO_CREDENTIALS,
  KioskApiError,
} from "@/lib/api/kioskFetcher";
import type { KioskJobFileListItem } from "@/types/kioskJobFiles";

function isKioskApiError(e: unknown): e is KioskApiError {
  return e instanceof KioskApiError;
}

export function getKioskJobFilesErrorMessage(e: unknown): string {
  if (isKioskApiError(e)) {
    if (
      e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
      e.httpStatus === 401
    ) {
      return "Sign-in failed. Open kiosk setup and enter your device code again.";
    }
    if (e.httpStatus === 403) {
      return "These files are not available from this station for this job. The job may be assigned elsewhere or the step may already be completed.";
    }
    const code = e.code.toUpperCase();
    if (
      code.includes("MISMATCH") ||
      code.includes("JOBSTEP") ||
      code.includes("403")
    ) {
      return "These files are not available from this station for this job. The job may be assigned elsewhere or the step may already be completed.";
    }
    return e.message || "Failed to load job files.";
  }
  return e instanceof Error ? e.message : "Failed to load job files.";
}

export function getKioskJobFilePresignErrorMessage(e: unknown): string {
  if (isKioskApiError(e)) {
    if (
      e.code === KIOSK_CLIENT_CODE_NO_CREDENTIALS ||
      e.httpStatus === 401
    ) {
      return "Sign-in failed. Open kiosk setup and try again.";
    }
    if (e.httpStatus === 403) {
      return "Download is not available from this station for this file.";
    }
    return e.message || "Failed to get download link.";
  }
  return e instanceof Error ? e.message : "Failed to get download link.";
}

/**
 * Kiosk에서 Job 파일 열기: presign 후 **지금 화면에서** 파일 주소로 이동한다(새 창 X).
 * - Kiosk 태블릿의 Fully Kiosk Browser는 새 창(팝업)이 유료(PLUS) 기능이라 window.open이 막힌다.
 *   같은 화면 이동이면 Fully 설정 "View/Open Other Files = Download and Pass Content to External App"에 따라
 *   xlsx를 내려받아 Google Sheets 등 외부 앱으로 넘긴다. PDF 열기는 PLUS 기능이라 지원하지 않음.
 * - 파일 응답은 웹페이지가 아니라서 Kiosk 화면은 그대로 남는다(일반 Chrome에서는 다운로드).
 * API 실패 시 throw.
 */
export async function openKioskJobFile(
  jobId: number,
  fileId: number
): Promise<void> {
  const { downloadUrl } = await postKioskJobFilePresign(jobId, fileId);
  window.location.assign(downloadUrl);
}

export async function loadKioskJobFiles(
  jobId: number
): Promise<KioskJobFileListItem[]> {
  return getKioskJobFiles(jobId);
}
