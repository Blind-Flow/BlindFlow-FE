"use client";

import { ChevronDown, Download, FileText, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
  getKioskJobFilePresignErrorMessage,
  getKioskJobFilesErrorMessage,
  loadKioskJobFiles,
  openKioskJobFileInNewTab,
} from "@/lib/kiosk/kioskJobFileActions";
import type { KioskJobFileListItem } from "@/types/kioskJobFiles";

export function KioskStepJobFilesSection({ jobId }: { jobId: number }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<KioskJobFileListItem[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setListError(null);
    try {
      const list = await loadKioskJobFiles(jobId);
      setFiles(list);
    } catch (e) {
      setListError(getKioskJobFilesErrorMessage(e));
    }
  }, [jobId]);

  useEffect(() => {
    if (!open || files !== null) return;
    void loadFiles();
  }, [open, files, loadFiles]);

  const handleDownload = async (file: KioskJobFileListItem) => {
    setDownloadError(null);
    setDownloadingId(file.fileId);
    try {
      const opened = await openKioskJobFileInNewTab(jobId, file.fileId);
      if (!opened) {
        setDownloadError(
          "The browser blocked the download window. Allow popups for this page or try again."
        );
      }
    } catch (e) {
      setDownloadError(getKioskJobFilePresignErrorMessage(e));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="mt-6 border-t border-slate-200 pt-4">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
        }}
        className="flex w-full min-h-12 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-left text-base font-medium text-slate-900 hover:bg-slate-100/90 md:min-h-14 md:px-4 md:text-lg"
        aria-expanded={open}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <FileText
            className="size-5 shrink-0 text-slate-600 md:size-6"
            aria-hidden
          />
          <span className="truncate">Job files (original)</span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-slate-600 transition-transform md:size-6 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {open ? (
        <div className="mt-3 space-y-3">
          {open && files === null && !listError ? (
            <p className="text-base text-slate-600 md:text-lg">Loading…</p>
          ) : null}

          {listError ? (
            <div className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-sm text-red-900 md:text-base">
              {listError}
            </div>
          ) : null}

          {files && files.length === 0 && !listError ? (
            <p className="text-base text-slate-600 md:text-lg">
              No job files for this order.
            </p>
          ) : null}

          {files && files.length > 0 ? (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {files.map((file) => (
                <li
                  key={file.fileId}
                  className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 md:px-4"
                >
                  <p className="min-w-0 break-words text-base text-slate-900 md:text-lg">
                    {file.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleDownload(file)}
                    disabled={downloadingId != null}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 self-start rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 sm:self-center md:min-h-12 md:px-4 md:text-base"
                  >
                    {downloadingId === file.fileId ? (
                      <RefreshCw className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Download className="size-4" aria-hidden />
                    )}
                    Download
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {downloadError ? (
            <p className="text-sm text-red-800 md:text-base">{downloadError}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
