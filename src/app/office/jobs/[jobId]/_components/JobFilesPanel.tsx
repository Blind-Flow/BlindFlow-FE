"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { ChevronDown } from "lucide-react";
import { INVOICE_UPLOAD_LIMITS_HINT } from "@/lib/office/invoiceDocumentLimits";
import {
  ORDER_INFO_EDIT_CONTROL_CLASS,
  ORDER_INFO_READONLY_BOX_CLASS,
} from "@/app/office/_components/orderInfoAppearance";
import type { JobFileAttachment, JobInvoiceDocumentItem } from "@/types/job";

type Align = "left" | "right";

interface JobFilesPanelCommonProps {
  align: Align;
  attachments: JobFileAttachment[];
  invoiceDocuments: JobInvoiceDocumentItem[];
  loadingAttachments: boolean;
  loadingInvoiceDocuments: boolean;
  downloadingAttachmentId: number | null;
  downloadingInvoiceDocumentId: number | null;
  onDownloadAttachment: (attachment: JobFileAttachment) => void | Promise<void>;
  onDownloadInvoiceDocument: (doc: JobInvoiceDocumentItem) => void | Promise<void>;
}

export type JobFilesPanelProps =
  | (JobFilesPanelCommonProps & { variant: "detail" })
  | (JobFilesPanelCommonProps & {
      variant: "edit";
      originalFileInputRef: RefObject<HTMLInputElement | null>;
      onOriginalFileSelected: (file: File | null) => void;
      onOriginalPrimaryButtonClick: () => void;
      originalFile: File | null;
      uploadingOriginalFile: boolean;
      onDeleteAttachment: (attachment: JobFileAttachment) => void | Promise<void>;
      deletingAttachmentId: number | null;
      invoiceFilesInputRef: RefObject<HTMLInputElement | null>;
      onInvoiceFilesSelected: (files: FileList | null) => void;
      onInvoiceUploadButtonClick: () => void;
      uploadingInvoiceDocuments: boolean;
      onDeleteInvoiceDocument: (invoiceDocumentId: number) => void | Promise<void>;
      deletingInvoiceDocumentId: number | null;
    });

const PANEL_MIN_WIDTH = "min-w-[18rem] w-80";

export function JobFilesPanel(props: JobFilesPanelProps) {
  const {
    align,
    attachments,
    invoiceDocuments,
    loadingAttachments,
    loadingInvoiceDocuments,
    downloadingAttachmentId,
    downloadingInvoiceDocumentId,
    onDownloadAttachment,
    onDownloadInvoiceDocument,
  } = props;

  const isEdit = props.variant === "edit";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const triggerId = `${panelId}-trigger`;

  const totalCount = attachments.length + invoiceDocuments.length;

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const alignClass = align === "right" ? "right-0" : "left-0";
  const triggerClass = isEdit
    ? `${ORDER_INFO_EDIT_CONTROL_CLASS} flex items-center justify-between gap-1.5 text-left font-medium hover:bg-slate-100`
    : `${ORDER_INFO_READONLY_BOX_CLASS} flex w-full items-center justify-between gap-1.5 text-left font-medium hover:bg-slate-100`;

  return (
    <div className="relative w-full min-w-0" ref={rootRef}>
      <button
        type="button"
        id={triggerId}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClass}
      >
        <span>Files ({totalCount})</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={triggerId}
          className={`absolute top-full z-20 mt-1 ${alignClass} ${PANEL_MIN_WIDTH} overflow-hidden rounded-lg border-2 border-slate-200 bg-white shadow-lg`}
        >
          <div className="max-h-[min(22rem,70vh)] overflow-y-auto p-2">
            <p className="mb-1.5 text-xs font-medium text-slate-600">Original (PDF)</p>
            {isEdit ? (
              <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2">
                <input
                  ref={props.originalFileInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    props.onOriginalFileSelected(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => props.onOriginalPrimaryButtonClick()}
                  disabled={props.uploadingOriginalFile}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {props.uploadingOriginalFile
                    ? "Uploading..."
                    : props.originalFile
                      ? "Apply upload"
                      : "Upload file"}
                </button>
                <p
                  className="min-w-0 flex-1 truncate text-xs text-slate-500"
                  title={props.originalFile?.name}
                >
                  {props.originalFile?.name ?? "No file selected"}
                </p>
              </div>
            ) : null}
            <div className="space-y-1">
              {loadingAttachments ? (
                <p className="px-1 py-1 text-xs text-slate-500">Loading files...</p>
              ) : attachments.length === 0 ? (
                <p className="px-1 py-1 text-xs text-slate-500">No job files</p>
              ) : (
                attachments.map((attachment) => (
                  <div
                    key={attachment.attachmentId}
                    className="flex min-w-0 items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1.5"
                  >
                    <p
                      className="min-w-0 flex-1 truncate text-xs text-slate-700"
                      title={attachment.fileName}
                    >
                      {attachment.fileName}
                    </p>
                    <button
                      type="button"
                      onClick={() => void onDownloadAttachment(attachment)}
                      disabled={downloadingAttachmentId === attachment.attachmentId}
                      className="inline-flex shrink-0 items-center rounded border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {downloadingAttachmentId === attachment.attachmentId
                        ? "Opening..."
                        : "View"}
                    </button>
                    {isEdit ? (
                      <button
                        type="button"
                        onClick={() => void props.onDeleteAttachment(attachment)}
                        disabled={props.deletingAttachmentId === attachment.attachmentId}
                        className="inline-flex shrink-0 items-center rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {props.deletingAttachmentId === attachment.attachmentId
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3">
              <p className="mb-1.5 text-xs font-medium text-slate-600">Invoice</p>
              {isEdit ? (
                <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2">
                  <input
                    ref={props.invoiceFilesInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.xlsx"
                    className="hidden"
                    onChange={(e) => props.onInvoiceFilesSelected(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => props.onInvoiceUploadButtonClick()}
                    disabled={props.uploadingInvoiceDocuments}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {props.uploadingInvoiceDocuments ? "Uploading..." : "Upload invoice files"}
                  </button>
                </div>
              ) : null}
              <div className="space-y-1">
                {loadingInvoiceDocuments ? (
                  <p className="px-1 py-1 text-xs text-slate-500">Loading invoice files...</p>
                ) : invoiceDocuments.length === 0 ? (
                  <p className="px-1 py-1 text-xs text-slate-500">No invoice files</p>
                ) : (
                  invoiceDocuments.map((doc) => (
                    <div
                      key={doc.invoiceDocumentId}
                      className="flex min-w-0 items-center gap-2 rounded border border-slate-200 bg-white px-2 py-1.5"
                    >
                      <p
                        className="min-w-0 flex-1 truncate text-xs text-slate-700"
                        title={doc.fileName}
                      >
                        {doc.fileName}
                      </p>
                      <button
                        type="button"
                        onClick={() => void onDownloadInvoiceDocument(doc)}
                        disabled={downloadingInvoiceDocumentId === doc.invoiceDocumentId}
                        className="inline-flex shrink-0 items-center rounded border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {downloadingInvoiceDocumentId === doc.invoiceDocumentId
                          ? "Opening..."
                          : "View"}
                      </button>
                      {isEdit ? (
                        <button
                          type="button"
                          onClick={() => void props.onDeleteInvoiceDocument(doc.invoiceDocumentId)}
                          disabled={
                            props.deletingInvoiceDocumentId === doc.invoiceDocumentId
                          }
                          className="inline-flex shrink-0 items-center rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {props.deletingInvoiceDocumentId === doc.invoiceDocumentId
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {isEdit ? (
            <div className="border-t border-slate-200 bg-slate-50 px-2 py-2 text-[11px] leading-snug text-slate-600">
              <p>
                Upload/delete is available here. Mark invoiced and send actions are handled in
                Invoice Queue.
              </p>
              <p className="mt-1">{INVOICE_UPLOAD_LIMITS_HINT} per upload.</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
