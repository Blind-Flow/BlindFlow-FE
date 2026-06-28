// =============================================================================
// Office invoice email — subject/body draft (FE-owned; BE sends as-is)
// =============================================================================

import {
  clientPortalHomeUrl,
  clientPortalJobUrl,
  companyLogoAbsoluteUrl,
} from "@/lib/client/clientPortalUrl";

export const INVOICE_MAIL_SUBJECT_MAX = 255;

const SUBJECT_PREFIX = "[World Blinds] Invoice ready — ";

/** 이메일 클라이언트·WYSIWYG에서 문단 간격 유지 */
const MAIL_PARAGRAPH_STYLE = 'style="margin: 0 0 16px 0;"';
const MAIL_LIST_STYLE = 'style="margin: 0 0 16px 0; padding-left: 24px;"';
const MAIL_JOB_BLOCK_STYLE = 'style="margin: 0 0 16px 0;"';

function mailParagraph(html: string): string {
  return `<p ${MAIL_PARAGRAPH_STYLE}>${html}</p>`;
}

export type InvoiceMailJobDraft = {
  jobId: number;
  orderNo: string;
  documents: ReadonlyArray<{ fileName: string }>;
};

export function escapeHtmlForInvoiceMail(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 단건: `[World Blinds] Invoice ready — ORD-1001` / 다건: orderNo 나열 + 255자 초과 시 `, and N more` */
export function buildInvoiceMailSubject(orderNos: string[]): string {
  const trimmed = orderNos.map((n) => n.trim()).filter(Boolean);
  if (trimmed.length === 0) {
    return SUBJECT_PREFIX.trim().slice(0, INVOICE_MAIL_SUBJECT_MAX);
  }
  if (trimmed.length === 1) {
    const raw = SUBJECT_PREFIX + trimmed[0];
    return raw.length <= INVOICE_MAIL_SUBJECT_MAX
      ? raw
      : raw.slice(0, INVOICE_MAIL_SUBJECT_MAX);
  }
  for (let k = trimmed.length; k >= 1; k -= 1) {
    const head = trimmed.slice(0, k).join(", ");
    const hidden = trimmed.length - k;
    const suffix = hidden > 0 ? `, and ${hidden} more` : "";
    const candidate = SUBJECT_PREFIX + head + suffix;
    if (candidate.length <= INVOICE_MAIL_SUBJECT_MAX) return candidate;
  }
  return (SUBJECT_PREFIX + trimmed[0]).slice(0, INVOICE_MAIL_SUBJECT_MAX);
}

function buildJobSectionHtml(job: InvoiceMailJobDraft): string {
  const orderNo = job.orderNo.trim();
  const jobUrl = clientPortalJobUrl(job.jobId);
  const fileItems = job.documents
    .map(
      (doc) =>
        `<li>${escapeHtmlForInvoiceMail(doc.fileName.trim() || "Invoice")}</li>`
    )
    .join("");
  return (
    `<div ${MAIL_JOB_BLOCK_STYLE}>` +
    `<p ${MAIL_PARAGRAPH_STYLE}><a href="${escapeHtmlForInvoiceMail(jobUrl)}">${escapeHtmlForInvoiceMail(orderNo)}</a></p>` +
    (fileItems ? `<ul ${MAIL_LIST_STYLE}>${fileItems}</ul>` : "") +
    "</div>"
  );
}

function buildInvoiceMailFooterHtml(): string {
  return (
    mailParagraph("REGARDS<br>FROM WORLD BLINDS AUSTRALIA") +
    mailParagraph(
      "MOBILE : 0493 053 386<br>" +
        "EMAIL : JAMES@WORLDBLINDS.COM.AU<br>" +
        "ADDRESS : 95 ROOKWOOD RD YAGOONA NSW 2199"
    )
  );
}

function buildInvoiceMailLogoHtml(): string {
  const logoUrl = companyLogoAbsoluteUrl();
  return (
    '<p style="margin-top: 24px; text-align: left;">' +
    `<img src="${escapeHtmlForInvoiceMail(logoUrl)}" alt="World Blinds" width="160" ` +
    'style="display: block;" />' +
    "</p>"
  );
}

function buildInvoiceMailCtaHtml(portalHome: string): string {
  return (
    '<p style="margin: 24px 0 0; text-align: left;">' +
    `<a href="${escapeHtmlForInvoiceMail(portalHome)}" ` +
    'style="display: inline-block; background-color: #0070ba; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600;">' +
    "View client portal</a></p>"
  );
}

export function buildInvoiceMailBodyHtml(jobs: InvoiceMailJobDraft[]): string {
  if (jobs.length === 0) {
    return "<p></p>";
  }

  const portalHome = clientPortalHomeUrl();
  const jobSections = jobs.map((job) => buildJobSectionHtml(job)).join("");

  return (
    mailParagraph("Hi,") +
    mailParagraph("Your invoice(s) for the following order(s) are ready:") +
    jobSections +
    mailParagraph(
      "Log in to your client portal to view and download the invoice(s) listed above."
    ) +
    buildInvoiceMailFooterHtml() +
    buildInvoiceMailLogoHtml() +
    buildInvoiceMailCtaHtml(portalHome)
  );
}

/** 본문 필수·다건 시 각 orderNo가 평문에 포함되는지 검사용 */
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
 * 다건(2개 이상)일 때: 본문 평문에 모든 orderNo가 그대로 포함되어야 함(사용자가 목록에서 order 줄을 지운 경우 차단).
 */
export function validateInvoiceMailBodyHtml(
  sanitizedBodyHtml: string,
  orderNos: string[]
): string | null {
  const plain = invoiceMailBodyPlainText(sanitizedBodyHtml);
  if (!plain) return "Email body is required.";
  const trimmed = orderNos.map((n) => n.trim()).filter(Boolean);
  if (trimmed.length <= 1) return null;
  const missing = trimmed.filter((no) => !plain.includes(no));
  if (missing.length > 0) {
    return `Email body must include every order number (missing: ${missing.join(", ")}).`;
  }
  return null;
}
