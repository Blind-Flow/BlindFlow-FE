// =============================================================================
// Kiosk job files — GET /kiosk/jobs/{jobId}/files
//   POST /kiosk/jobs/{jobId}/files/{attachmentId}/presign (empty body)
// =============================================================================

import { kioskFetcher } from "./kioskFetcher";
import type {
  KioskJobFileListItem,
  KioskJobFilePresignResult,
} from "@/types/kioskJobFiles";

const BASE = "/kiosk/jobs";

/** GET /kiosk/jobs/{jobId}/files */
export function getKioskJobFiles(
  jobId: number
): Promise<KioskJobFileListItem[]> {
  return kioskFetcher<KioskJobFileListItem[]>(`${BASE}/${jobId}/files`, {
    method: "GET",
  });
}

/**
 * POST /kiosk/jobs/{jobId}/files/{attachmentId}/presign
 * `attachmentId` must match the list item `fileId`.
 */
export function postKioskJobFilePresign(
  jobId: number,
  attachmentId: number
): Promise<KioskJobFilePresignResult> {
  return kioskFetcher<KioskJobFilePresignResult>(
    `${BASE}/${jobId}/files/${attachmentId}/presign`,
    { method: "POST" }
  );
}
