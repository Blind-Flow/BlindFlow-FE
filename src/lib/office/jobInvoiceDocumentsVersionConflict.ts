import { OfficeApiError } from "@/lib/api/office";
import type {
  JobInvoiceDocumentItem,
  JobInvoiceDocumentsMutationResponse,
} from "@/types/job";

/** 인보이스 문서 업로드·삭제·발송 낙관적 락 충돌 시 서버 `failureResult` → BaseResponse.code */
export const JOB409_INVOICE_VERSION = "JOB409_VERSION";

export const JOB409_INVOICE_DOCUMENTS_SYNC_MESSAGE =
  "다른 탭이나 사용자가 먼저 변경했을 수 있습니다. 인보이스 문서 목록을 최신으로 맞췄으니 다시 시도해 주세요.";

/** `documents`가 없으면 send-mail 409 등 — 호출부에서 기존 목록을 유지 */
export type JobInvoiceVersionConflictPayload = {
  jobId: number;
  updatedAt: string;
  version: number;
  documents: JobInvoiceDocumentItem[] | null;
};

function parseInvoiceDocumentItems(docs: unknown): JobInvoiceDocumentItem[] | null {
  if (!Array.isArray(docs)) return null;
  const documents: JobInvoiceDocumentItem[] = [];
  for (const item of docs) {
    if (item == null || typeof item !== "object" || Array.isArray(item)) return null;
    const d = item as Record<string, unknown>;
    if (
      typeof d.invoiceDocumentId !== "number" ||
      typeof d.fileName !== "string" ||
      typeof d.uploadedAt !== "string"
    ) {
      return null;
    }
    documents.push({
      invoiceDocumentId: d.invoiceDocumentId,
      fileName: d.fileName,
      uploadedAt: d.uploadedAt,
    });
  }
  return documents;
}

export function parseJobInvoiceVersionConflictResult(
  value: unknown
): JobInvoiceVersionConflictPayload | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const o = value as Record<string, unknown>;
  if (
    typeof o.jobId !== "number" ||
    typeof o.updatedAt !== "string" ||
    typeof o.version !== "number"
  ) {
    return null;
  }
  return {
    jobId: o.jobId,
    updatedAt: o.updatedAt,
    version: o.version,
    documents: parseInvoiceDocumentItems(o.documents),
  };
}

export function parseJobInvoiceDocumentsMutationResult(
  value: unknown
): JobInvoiceDocumentsMutationResponse | null {
  const payload = parseJobInvoiceVersionConflictResult(value);
  if (!payload || payload.documents == null) return null;
  return {
    jobId: payload.jobId,
    updatedAt: payload.updatedAt,
    version: payload.version,
    documents: payload.documents,
  };
}

export function tryApplyInvoiceVersionConflict(
  err: unknown,
  jobId: number,
  apply: (payload: JobInvoiceVersionConflictPayload) => void
): boolean {
  if (!(err instanceof OfficeApiError) || err.code !== JOB409_INVOICE_VERSION) {
    return false;
  }
  const payload = parseJobInvoiceVersionConflictResult(err.result);
  if (!payload || payload.jobId !== jobId) return false;
  apply(payload);
  return true;
}
