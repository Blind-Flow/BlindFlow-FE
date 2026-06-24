// =============================================================================
// Invoice document upload limits — align with BE JobService:
//   MAX_INVOICE_FILE_BYTES / MAX_INVOICE_TOTAL_BYTES / INVOICE_ALLOWED_EXTENSIONS
// Applied on multipart upload (POST …/invoice/documents), not on send-mail JSON.
// =============================================================================

/** BE JobService.MAX_INVOICE_FILE_BYTES */
export const INVOICE_MAX_FILE_SIZE = 10 * 1024 * 1024;

/** BE JobService.MAX_INVOICE_TOTAL_BYTES — per upload request batch, not cumulative job total */
export const INVOICE_MAX_TOTAL_FILE_SIZE = 40 * 1024 * 1024;

/** BE JobService.INVOICE_ALLOWED_EXTENSIONS */
export const INVOICE_ALLOWED_EXTENSIONS = [".pdf", ".xlsx"] as const;

export const INVOICE_UPLOAD_LIMITS_HINT =
  "Allowed: .pdf, .xlsx / Max 10MB each / Max 40MB total per upload";

export function validateInvoiceUploadFiles(files: File[]): string | null {
  if (files.length === 0) return "Select at least one file.";
  for (const file of files) {
    if (!file || file.size <= 0) return "Empty files are not allowed.";
    if (file.size > INVOICE_MAX_FILE_SIZE) {
      return `Each file must be at most ${INVOICE_MAX_FILE_SIZE / (1024 * 1024)}MB.`;
    }
    const lowerName = file.name.toLowerCase();
    const isAllowed = INVOICE_ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isAllowed) return "Only .pdf and .xlsx files are allowed.";
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > INVOICE_MAX_TOTAL_FILE_SIZE) {
    return `Total upload size must be at most ${INVOICE_MAX_TOTAL_FILE_SIZE / (1024 * 1024)}MB.`;
  }
  return null;
}
