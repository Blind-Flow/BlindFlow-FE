// =============================================================================
// Office invoice email — subject/body draft (align with backend JobMailTemplate)
// =============================================================================

export const INVOICE_MAIL_SUBJECT_MAX = 255;

export function escapeHtmlForInvoiceMail(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 단건: `Invoice — Job {jobNo}` / 다건: `Invoice — Jobs …` + 255자 초과 시 앞쪽 jobNo만 나열 후 `, and N more` */
export function buildInvoiceMailSubject(jobNos: string[]): string {
  const trimmed = jobNos.map((n) => n.trim()).filter(Boolean);
  if (trimmed.length === 0) {
    return "Invoice — Jobs".slice(0, INVOICE_MAIL_SUBJECT_MAX);
  }
  if (trimmed.length === 1) {
    const raw = `Invoice — Job ${trimmed[0]}`;
    return raw.length <= INVOICE_MAIL_SUBJECT_MAX
      ? raw
      : raw.slice(0, INVOICE_MAIL_SUBJECT_MAX);
  }
  const prefix = "Invoice — Jobs ";
  for (let k = trimmed.length; k >= 1; k -= 1) {
    const head = trimmed.slice(0, k).join(", ");
    const hidden = trimmed.length - k;
    const suffix = hidden > 0 ? `, and ${hidden} more` : "";
    const candidate = prefix + head + suffix;
    if (candidate.length <= INVOICE_MAIL_SUBJECT_MAX) return candidate;
  }
  return (prefix + trimmed[0]).slice(0, INVOICE_MAIL_SUBJECT_MAX);
}

/** 영문 고정 문단 + jobNo HTML 리스트 (jobNo 이스케이프) */
export function buildInvoiceMailBodyHtml(jobNos: string[]): string {
  const trimmed = jobNos.map((n) => n.trim()).filter(Boolean);
  const items = trimmed
    .map((no) => `<li>${escapeHtmlForInvoiceMail(no)}</li>`)
    .join("");
  if (trimmed.length === 0) {
    return "<p></p>";
  }
  if (trimmed.length === 1) {
    return (
      "<p>Please find the attached invoice for the following job:</p>" +
      `<ul>${items}</ul>` +
      "<p>If you have any questions, please contact us.</p>"
    );
  }
  return (
    "<p>Please find the attached invoices for the following jobs:</p>" +
    `<ul>${items}</ul>` +
    "<p>If you have any questions, please contact us.</p>"
  );
}

/** 본문 필수·다건 시 각 jobNo가 평문에 포함되는지 검사용 */
export function invoiceMailBodyPlainText(sanitizedHtml: string): string {
  return sanitizedHtml
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateInvoiceMailSubject(subject: string): string | null {
  const t = subject.trim();
  if (!t) return "Subject is required.";
  if (t.length > INVOICE_MAIL_SUBJECT_MAX) {
    return `Subject must be at most ${INVOICE_MAIL_SUBJECT_MAX} characters.`;
  }
  return null;
}

/**
 * 다건(2개 이상)일 때: 본문 평문에 모든 jobNo가 그대로 포함되어야 함(사용자가 목록에서 job 줄을 지운 경우 차단).
 */
export function validateInvoiceMailBodyHtml(
  sanitizedBodyHtml: string,
  jobNos: string[]
): string | null {
  const plain = invoiceMailBodyPlainText(sanitizedBodyHtml);
  if (!plain) return "Email body is required.";
  const trimmed = jobNos.map((n) => n.trim()).filter(Boolean);
  if (trimmed.length <= 1) return null;
  const missing = trimmed.filter((no) => !plain.includes(no));
  if (missing.length > 0) {
    return `Email body must include every job number (missing: ${missing.join(", ")}).`;
  }
  return null;
}
