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

/** Opens a kiosk job file via presign. Throws on API failure; returns false if the popup was blocked. */
export async function openKioskJobFileInNewTab(
  jobId: number,
  fileId: number
): Promise<boolean> {
  const { downloadUrl } = await postKioskJobFilePresign(jobId, fileId);
  const w = window.open(downloadUrl, "_blank", "noopener,noreferrer");
  return w != null;
}

export async function loadKioskJobFiles(
  jobId: number
): Promise<KioskJobFileListItem[]> {
  return getKioskJobFiles(jobId);
}
