// =============================================================================
// Kiosk job files — GET /kiosk/jobs/{jobId}/files, POST .../presign
// =============================================================================

/**
 * `fileId` is the attachment primary key; same value as the presign path
 * param `{attachmentId}`.
 */
export interface KioskJobFileListItem {
  fileId: number;
  name: string;
  contentType: string | null;
  url: string | null;
}

export interface KioskJobFilePresignResult {
  downloadUrl: string;
  expiresAt: string;
}
