// =============================================================================
// Client portal — GET/POST /client/jobs…
// =============================================================================

import { clientFetcher } from "@/lib/api/clientFetcher";
import type {
  ClientJobDetail,
  ClientJobInvoiceDocumentPresignResult,
  ClientJobInvoiceDocumentsResult,
  ClientJobPage,
  ClientJobProductionStepsResponse,
  ClientJobsListParams,
  ClientJobsSummaryResponse,
} from "@/types/clientJob";

const DEFAULT_PAGE = 0;
const DEFAULT_SIZE = 20;

/**
 * 쿼리 파라미터 빌드.
 * sort 생략 시 BE scope별 기본 정렬 (active: BE default, archive: updatedAt DESC).
 */
function buildClientJobsQuery(params: ClientJobsListParams = {}): string {
  const {
    scope,
    clientPhase,
    keyword,
    page = DEFAULT_PAGE,
    size = DEFAULT_SIZE,
    sort,
  } = params;
  const q = new URLSearchParams();
  q.set("page", String(page));
  q.set("size", String(size));

  if (scope != null) {
    q.set("scope", scope);
  }
  if (clientPhase != null) {
    q.set("clientPhase", clientPhase);
  }
  const keywordTrim = keyword?.trim();
  if (keywordTrim) {
    q.set("keyword", keywordTrim);
  }

  if (sort !== undefined) {
    if (Array.isArray(sort)) {
      for (const s of sort) {
        if (s) q.append("sort", s);
      }
    } else if (typeof sort === "string" && sort.length > 0) {
      q.append("sort", sort);
    }
  }

  const qs = q.toString();
  return qs ? `?${qs}` : "";
}

/** GET /client/jobs/summary — active phase badge count */
export function getClientJobsSummary(): Promise<ClientJobsSummaryResponse> {
  return clientFetcher<ClientJobsSummaryResponse>("/client/jobs/summary");
}

/** GET /client/jobs — 본인 거래처 Job 페이지 */
export function getClientJobs(
  params?: ClientJobsListParams
): Promise<ClientJobPage> {
  const query = buildClientJobsQuery(params);
  return clientFetcher<ClientJobPage>(`/client/jobs${query}`);
}

/** GET /client/jobs/{jobId} — 단건 상세 */
export function getClientJob(jobId: number): Promise<ClientJobDetail> {
  return clientFetcher<ClientJobDetail>(`/client/jobs/${encodeURIComponent(String(jobId))}`);
}

/** GET /client/jobs/{jobId}/production-steps — 제작 스텝(섹션·시작·완료 시각 등) */
export function getClientJobProductionSteps(
  jobId: number
): Promise<ClientJobProductionStepsResponse> {
  return clientFetcher<ClientJobProductionStepsResponse>(
    `/client/jobs/${encodeURIComponent(String(jobId))}/production-steps`
  );
}

/** GET /client/jobs/{jobId}/invoice/documents */
export function getClientJobInvoiceDocuments(
  jobId: number
): Promise<ClientJobInvoiceDocumentsResult> {
  return clientFetcher<ClientJobInvoiceDocumentsResult>(
    `/client/jobs/${encodeURIComponent(String(jobId))}/invoice/documents`
  );
}

/** POST …/presign — 요청 바디 없음 */
export function postClientJobInvoiceDocumentPresign(
  jobId: number,
  invoiceDocumentId: number
): Promise<ClientJobInvoiceDocumentPresignResult> {
  return clientFetcher<ClientJobInvoiceDocumentPresignResult>(
    `/client/jobs/${encodeURIComponent(String(jobId))}/invoice/documents/${encodeURIComponent(String(invoiceDocumentId))}/presign`,
    { method: "POST" }
  );
}
